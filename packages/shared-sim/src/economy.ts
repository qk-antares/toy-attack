import { HERO_DEFINITIONS, HERO_FEEDING_TABLES, HERO_HALL_CONFIG, HERO_RECOVERY_AND_MANA, type HeroId, type HeroMode } from './config/heroes';
import type { BasicResourceType, ResourceCost } from './config/resources';
import {
  BUILDING_CATALOG,
  RESOURCE_KEYS,
  getBuildingUpgradeCost,
  getFactoryProduction,
  getMaxBuildingCount,
  getUnitById,
  getWarehouseCapacity,
} from './catalog';
import { MAP_SIZE, type BaseBuilding, type BuildingKind, type PlayerBaseState, type ResourceWallet } from './types';

export function getHqLevel(base: PlayerBaseState): number {
  const hq = base.buildings.find((b) => b.kind === 'hq');
  return hq ? hq.level : 1;
}

export function getStorageCapacity(base: PlayerBaseState): number {
  // HQ Lv.1 base storage = 6,000 (verified from Gamezebo Toy Attack HUD) + scaling
  let cap = 6_000 + (getHqLevel(base) - 1) * 4_000;
  for (const b of base.buildings) {
    if (b.kind === 'warehouse') {
      cap += getWarehouseCapacity(b.level);
    }
  }
  return cap;
}

export function getHousingCapacity(base: PlayerBaseState): number {
  let cap = 400; // starter HQ garrison capacity (original unit pop scale: kuangre=10)
  for (const b of base.buildings) {
    if (b.kind === 'house_small') cap += 500 + (b.level - 1) * 300;
    if (b.kind === 'house_medium') cap += 1_200 + (b.level - 1) * 600;
  }
  return cap;
}

export function getUsedPopulation(base: PlayerBaseState): number {
  let pop = 0;
  for (const [unitId, count] of Object.entries(base.troops)) {
    const spec = getUnitById(unitId);
    if (spec && count > 0) pop += spec.population * count;
  }
  return pop;
}

export function canAfford(wallet: ResourceWallet, cost: ResourceCost): boolean {
  return (
    wallet.brick >= cost.brick &&
    wallet.screw >= cost.screw &&
    wallet.crystal >= cost.crystal &&
    wallet.plastic >= cost.plastic
  );
}

export function deductCost(wallet: ResourceWallet, cost: ResourceCost): void {
  wallet.brick -= cost.brick;
  wallet.screw -= cost.screw;
  wallet.crystal -= cost.crystal;
  wallet.plastic -= cost.plastic;
}

export function addResourcesClamped(base: PlayerBaseState, delta: Partial<ResourceWallet>): ResourceWallet {
  const cap = getStorageCapacity(base);
  const added: ResourceWallet = { brick: 0, screw: 0, crystal: 0, plastic: 0 };
  for (const k of RESOURCE_KEYS) {
    const amt = Math.max(0, Math.floor(delta[k] ?? 0));
    const next = Math.min(cap, base.resources[k] + amt);
    added[k] = next - base.resources[k];
    base.resources[k] = next;
  }
  return added;
}

export function tickBaseEconomy(base: PlayerBaseState, nowMs: number): void {
  const elapsedSec = Math.max(0, (nowMs - base.lastTickMs) / 1000);
  if (elapsedSec <= 0) return;

  for (const b of base.buildings) {
    if (
      b.kind === 'brick_factory' ||
      b.kind === 'screw_factory' ||
      b.kind === 'crystal_factory' ||
      b.kind === 'plastic_factory'
    ) {
      const { perHour, capacity } = getFactoryProduction(b.level);
      const gained = (perHour / 3600) * elapsedSec;
      b.stored = Math.min(capacity, (b.stored ?? 0) + gained);
    }
  }

  // Heal heroes & regenerate mana
  for (const hero of Object.values(base.heroes)) {
    const def = HERO_DEFINITIONS[hero.id];
    const lvStats = def.levels[Math.max(0, Math.min(8, hero.level - 1))];
    if (hero.hp < lvStats.hp) {
      const healPerSec = lvStats.hp / HERO_RECOVERY_AND_MANA.fullHealSeconds;
      hero.hp = Math.min(lvStats.hp, Math.round(hero.hp + healPerSec * elapsedSec));
    }
    if (hero.mana < 200) {
      hero.mana = Math.min(200, Math.round(hero.mana + (elapsedSec / 60) * 2));
    }
  }

  base.lastTickMs = nowMs;
}

export function collectAllResources(base: PlayerBaseState, nowMs: number): ResourceWallet {
  tickBaseEconomy(base, nowMs);
  const cap = getStorageCapacity(base);
  const collected: ResourceWallet = { brick: 0, screw: 0, crystal: 0, plastic: 0 };

  const factoryToRes: Partial<Record<BuildingKind, BasicResourceType>> = {
    brick_factory: 'brick',
    screw_factory: 'screw',
    crystal_factory: 'crystal',
    plastic_factory: 'plastic',
  };

  for (const b of base.buildings) {
    const resKey = factoryToRes[b.kind];
    if (!resKey || !b.stored) continue;
    const avail = Math.floor(b.stored);
    if (avail <= 0) continue;
    const room = Math.max(0, cap - base.resources[resKey]);
    const take = Math.min(avail, room);
    if (take > 0) {
      base.resources[resKey] += take;
      b.stored -= take;
      collected[resKey] += take;
    }
  }
  return collected;
}

export function canPlaceBuilding(
  base: PlayerBaseState,
  kind: BuildingKind,
  x: number,
  y: number,
  ignoreBuildingId?: string,
): { ok: boolean; reason?: string } {
  const entry = BUILDING_CATALOG[kind];
  if (!entry) return { ok: false, reason: '未知建筑类型' };
  const [w, h] = entry.footprint;
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 2 || y < 2 || x + w > MAP_SIZE - 2 || y + h > MAP_SIZE - 2) {
    return { ok: false, reason: '超出可建造区域（边缘 2 格保留给进攻投兵）' };
  }

  if (!ignoreBuildingId) {
    const hqLv = getHqLevel(base);
    const maxCount = getMaxBuildingCount(kind, hqLv);
    const curCount = base.buildings.filter((b) => b.kind === kind).length;
    if (curCount >= maxCount) {
      return { ok: false, reason: `当前主基地 Lv.${hqLv} 最多建造 ${maxCount} 座${entry.name}` };
    }
  }

  for (const b of base.buildings) {
    if (b.id === ignoreBuildingId) continue;
    const [bw, bh] = BUILDING_CATALOG[b.kind].footprint;
    const overlap = x < b.x + bw && x + w > b.x && y < b.y + bh && y + h > b.y;
    if (overlap) return { ok: false, reason: `与已有建筑「${BUILDING_CATALOG[b.kind].name}」重叠` };
  }
  return { ok: true };
}

export function placeBuilding(
  base: PlayerBaseState,
  kind: BuildingKind,
  x: number,
  y: number,
  nowMs: number,
): { ok: boolean; building?: BaseBuilding; reason?: string } {
  tickBaseEconomy(base, nowMs);
  const check = canPlaceBuilding(base, kind, x, y);
  if (!check.ok) return check;

  const cost = BUILDING_CATALOG[kind].lv1Cost;
  if (!canAfford(base.resources, cost)) {
    return { ok: false, reason: '资源不足' };
  }
  deductCost(base.resources, cost);

  const b: BaseBuilding = {
    id: `${kind}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    kind,
    x,
    y,
    level: 1,
    stored: kind.endsWith('_factory') ? 0 : undefined,
    garrison: kind === 'bunker' ? { kuangre: 10, duyan: 4 } : undefined,
  };
  base.buildings.push(b);
  return { ok: true, building: b };
}

export function moveBuilding(
  base: PlayerBaseState,
  buildingId: string,
  x: number,
  y: number,
): { ok: boolean; reason?: string } {
  const b = base.buildings.find((item) => item.id === buildingId);
  if (!b) return { ok: false, reason: '建筑不存在' };
  const check = canPlaceBuilding(base, b.kind, x, y, buildingId);
  if (!check.ok) return check;
  b.x = x;
  b.y = y;
  return { ok: true };
}

export function upgradeBuilding(
  base: PlayerBaseState,
  buildingId: string,
  nowMs: number,
): { ok: boolean; building?: BaseBuilding; reason?: string } {
  tickBaseEconomy(base, nowMs);
  const b = base.buildings.find((item) => item.id === buildingId);
  if (!b) return { ok: false, reason: '建筑不存在' };
  const entry = BUILDING_CATALOG[b.kind];
  if (b.level >= entry.maxLevel) return { ok: false, reason: '已达最高等级' };
  const hqLv = getHqLevel(base);
  if (b.kind !== 'hq' && b.level >= hqLv + 2) {
    return { ok: false, reason: `需先升级主基地（当前 HQ Lv.${hqLv}）` };
  }
  const cost = getBuildingUpgradeCost(b.kind, b.level + 1);
  if (!canAfford(base.resources, cost)) return { ok: false, reason: '升级资源不足' };
  deductCost(base.resources, cost);
  b.level += 1;
  return { ok: true, building: b };
}

export function trainUnits(
  base: PlayerBaseState,
  unitId: string,
  count: number,
  nowMs: number,
): { ok: boolean; reason?: string } {
  tickBaseEconomy(base, nowMs);
  if (!Number.isInteger(count) || count <= 0 || count > 200) return { ok: false, reason: '无效数量' };
  const spec = getUnitById(unitId);
  if (!spec) return { ok: false, reason: '未知兵种' };
  const hqLv = getHqLevel(base);
  if (hqLv < spec.unlockHqLevel) {
    return { ok: false, reason: `需要主基地 Lv.${spec.unlockHqLevel} 解锁${spec.name}` };
  }
  const popCap = getHousingCapacity(base);
  const usedPop = getUsedPopulation(base);
  if (usedPop + spec.population * count > popCap) {
    return { ok: false, reason: `房屋人口不足（剩余 ${popCap - usedPop}，需要 ${spec.population * count}）` };
  }
  const plasticCost = spec.plasticCostLv1 * count;
  if (base.resources.plastic < plasticCost) {
    return { ok: false, reason: `塑料不足（需要 ${plasticCost}）` };
  }
  base.resources.plastic -= plasticCost;
  base.troops[unitId] = (base.troops[unitId] ?? 0) + count;
  return { ok: true };
}

export function adoptHero(base: PlayerBaseState, heroId: HeroId, nowMs: number): { ok: boolean; reason?: string } {
  tickBaseEconomy(base, nowMs);
  const def = HERO_DEFINITIONS[heroId];
  if (!def) return { ok: false, reason: '未知英雄' };
  if (base.heroes[heroId]) return { ok: false, reason: '已领养该英雄' };
  const hall = base.buildings.find((b) => b.kind === 'hero_hall');
  const maxAdopted = hall ? HERO_HALL_CONFIG.maxAdoptedByLevel[hall.level] ?? 1 : 0;
  if (Object.keys(base.heroes).length >= maxAdopted) {
    return { ok: false, reason: hall ? `当前英雄大厅 Lv.${hall.level} 最多领养 ${maxAdopted} 位英雄` : '请先建造英雄大厅' };
  }
  const hasSortie = Object.values(base.heroes).some((h) => h.mode === 'sortie');
  base.heroes[heroId] = {
    id: heroId,
    level: 1,
    feeds: 0,
    hp: def.levels[0].hp,
    mana: 200,
    mode: hasSortie ? 'command' : 'sortie',
    lastFeedAtMs: 0,
  };
  return { ok: true };
}

export function setHeroMode(base: PlayerBaseState, heroId: HeroId, mode: HeroMode): { ok: boolean; reason?: string } {
  const hero = base.heroes[heroId];
  if (!hero) return { ok: false, reason: '未领养该英雄' };
  if (mode === 'sortie') {
    for (const h of Object.values(base.heroes)) {
      if (h.mode === 'sortie') h.mode = 'rest';
    }
  }
  hero.mode = mode;
  return { ok: true };
}

export function feedHero(base: PlayerBaseState, heroId: HeroId, nowMs: number): { ok: boolean; reason?: string } {
  tickBaseEconomy(base, nowMs);
  const hero = base.heroes[heroId];
  if (!hero) return { ok: false, reason: '未领养该英雄' };
  if (hero.mode === 'rest') return { ok: false, reason: '休息中的英雄无法喂养，请切换为出战或指挥状态' };
  if (hero.level >= 9) return { ok: false, reason: '英雄已达最高 Lv.9' };
  const def = HERO_DEFINITIONS[heroId];
  const step = HERO_FEEDING_TABLES[def.feedingLineage].find((s) => s.fromLevel === hero.level);
  if (!step) return { ok: false, reason: '无可用喂养阶梯' };
  // Simplified check: consume matching troops or equivalent plastic if player lacks specific troop? Strict check!
  for (const [troopId, req] of step.troopsPerFeed) {
    // Map legacy alias from heroes.ts to units.ts ids
    const mapped = mapHeroFeedTroopId(troopId);
    if ((base.troops[mapped] ?? 0) < req) {
      const u = getUnitById(mapped);
      return { ok: false, reason: `喂养所需士兵不足：需要 ${u?.name ?? mapped} ×${req}` };
    }
  }
  for (const [troopId, req] of step.troopsPerFeed) {
    const mapped = mapHeroFeedTroopId(troopId);
    base.troops[mapped] -= req;
  }
  hero.feeds += 1;
  hero.lastFeedAtMs = nowMs;
  if (hero.feeds >= step.feedsRequired) {
    hero.level += 1;
    hero.feeds = 0;
    hero.hp = def.levels[hero.level - 1].hp;
  }
  return { ok: true };
}

function mapHeroFeedTroopId(id: string): string {
  const m: Record<string, string> = {
    zealot: 'kuangre',
    giantShield: 'judun',
    beetle: 'jiake',
    cyclops: 'duyan',
    heavyFire: 'zhonghuoli',
    ironMan: 'gangtiexia',
    hulk: 'lvjuren',
    spider: 'zhizhu',
    demon: 'emo',
  };
  return m[id] ?? id;
}

export function createStarterBase(playerId: string, commanderName: string, nowMs = Date.now()): PlayerBaseState {
  const buildings: BaseBuilding[] = [
    { id: 'hq_1', kind: 'hq', x: 18, y: 18, level: 2 },
    { id: 'brick_1', kind: 'brick_factory', x: 13, y: 14, level: 2, stored: 800 },
    { id: 'screw_1', kind: 'screw_factory', x: 24, y: 14, level: 2, stored: 800 },
    { id: 'crystal_1', kind: 'crystal_factory', x: 13, y: 24, level: 2, stored: 600 },
    { id: 'plastic_1', kind: 'plastic_factory', x: 24, y: 24, level: 2, stored: 900 },
    { id: 'wh_1', kind: 'warehouse', x: 18, y: 13, level: 2 },
    { id: 'barracks_1', kind: 'barracks', x: 11, y: 19, level: 1 },
    { id: 'house_1', kind: 'house_small', x: 25, y: 19, level: 2 },
    { id: 'battle_1', kind: 'battlefield', x: 18, y: 25, level: 1 },
    { id: 'gun_1', kind: 'gun', x: 14, y: 18, level: 2 },
    { id: 'cannon_1', kind: 'cannon', x: 22, y: 18, level: 2 },
    { id: 'mine_1', kind: 'mine', x: 16, y: 23, level: 1 },
    { id: 'mine_2', kind: 'mine', x: 22, y: 23, level: 1 },
  ];

  // Classic front sandbag barricade
  for (let wx = 15; wx <= 23; wx++) {
    buildings.push({ id: `wall_n_${wx}`, kind: 'wall', x: wx, y: 12, level: 1 });
    buildings.push({ id: `wall_s_${wx}`, kind: 'wall', x: wx, y: 23, level: 1 });
  }

  return {
    playerId,
    commanderName,
    trophies: 100,
    gold: 500,
    resources: { brick: 14_000, screw: 14_000, crystal: 10_000, plastic: 12_000 },
    buildings,
    troops: { kuangre: 18, judun: 6, duyan: 8, jiake: 8 },
    heroes: {},
    lastTickMs: nowMs,
    shieldUntilMs: 0,
    battleLogs: [],
  };
}

export function createNpcBase(tier: 1 | 2 | 3, nowMs = Date.now()): PlayerBaseState {
  if (tier === 1) {
    const b = createStarterBase('npc_outpost_lv2', '【NPC】积木前哨 (Lv.2)', nowMs);
    b.isNpc = true;
    b.trophies = 80;
    b.resources = { brick: 18_000, screw: 18_000, crystal: 12_000, plastic: 15_000 };
    return b;
  }
  if (tier === 2) {
    const b = createStarterBase('npc_fortress_lv6', '【NPC】钢铁要塞 (Lv.6)', nowMs);
    b.isNpc = true;
    b.trophies = 320;
    b.buildings.find((x) => x.kind === 'hq')!.level = 6;
    b.buildings.push(
      { id: 'laser_1', kind: 'laser', x: 18, y: 10, level: 3 },
      { id: 'scatter_1', kind: 'scatter', x: 10, y: 16, level: 3 },
      { id: 'bunker_1', kind: 'bunker', x: 24, y: 16, level: 2, garrison: { kuangre: 12, duyan: 6 } },
      { id: 'wh_2', kind: 'warehouse', x: 22, y: 13, level: 5 },
    );
    for (const w of b.buildings) {
      if (w.kind === 'wall') w.level = 3;
    }
    b.resources = { brick: 120_000, screw: 120_000, crystal: 90_000, plastic: 100_000 };
    return b;
  }
  const b = createStarterBase('npc_citadel_lv10', '【NPC】雷霆阵地 (Lv.10)', nowMs);
  b.isNpc = true;
  b.trophies = 850;
  b.buildings.find((x) => x.kind === 'hq')!.level = 10;
  b.buildings.push(
    { id: 'tesla_1', kind: 'tesla', x: 15, y: 15, level: 5 },
    { id: 'beam_1', kind: 'beam', x: 22, y: 15, level: 4 },
    { id: 'radiation_1', kind: 'radiation', x: 15, y: 22, level: 4 },
    { id: 'bunker_1', kind: 'bunker', x: 22, y: 22, level: 4, garrison: { judun: 6, zhonghuoli: 4 } },
  );
  for (const w of b.buildings) {
    if (w.kind === 'wall') w.level = 5;
  }
  b.resources = { brick: 450_000, screw: 450_000, crystal: 360_000, plastic: 380_000 };
  return b;
}
