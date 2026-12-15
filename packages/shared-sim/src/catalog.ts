import { REGULAR_UNITS, type RegularUnitSpec } from './config/units';
import {
  ECONOMY_BUILDINGS,
  FACTORY_LEVEL_MILESTONES,
  WAREHOUSE_MILESTONES,
  HQ_MILESTONES,
  type BasicResourceType,
  type ResourceCost,
} from './config/resources';
import { DEFENSE_TOWERS, BUNKER_SPEC, TRAPS, WALL_TIERS } from './config/defenses';
import { HERO_HALL_CONFIG } from './config/heroes';
import { RANGE_UNITS_PER_CELL, type BuildingCategory, type BuildingKind } from './types';

export interface BuildingCatalogEntry {
  kind: BuildingKind;
  name: string;
  category: BuildingCategory;
  footprint: [number, number];
  maxLevel: number;
  countUnlockHqLevels: readonly number[];
  lv1Cost: ResourceCost;
  baseHp: number;
  baseDefense: number;
  baseAttack: number;
  rangeCells: number;
  minRangeCells: number;
  fireIntervalSec: number;
  splashCells: number;
  targetLayer: 'ground' | 'air' | 'both' | 'none';
  spriteKey: string;
  description: string;
}

const zeroCost = (): ResourceCost => ({ brick: 0, screw: 0, crystal: 0, plastic: 0 });

export const BUILDING_CATALOG: Record<BuildingKind, BuildingCatalogEntry> = {
  hq: {
    kind: 'hq',
    name: '主基地',
    category: 'resource',
    footprint: [4, 4],
    maxLevel: 20,
    countUnlockHqLevels: [1],
    lv1Cost: zeroCost(),
    baseHp: 180_000,
    baseDefense: 8_000,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'hq_lv1',
    description: '基地核心司令部，决定全部建筑解锁门槛与数量上限。',
  },
  brick_factory: {
    kind: 'brick_factory',
    name: '积木工厂',
    category: 'resource',
    footprint: [3, 3],
    maxLevel: 20,
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    lv1Cost: { brick: 0, screw: 720, crystal: 0, plastic: 0 },
    baseHp: 35_000,
    baseDefense: 1_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'brick_factory',
    description: '持续生产积木，建造与升级仅消耗螺丝。',
  },
  screw_factory: {
    kind: 'screw_factory',
    name: '螺丝工厂',
    category: 'resource',
    footprint: [3, 3],
    maxLevel: 20,
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    lv1Cost: { brick: 720, screw: 0, crystal: 0, plastic: 0 },
    baseHp: 35_000,
    baseDefense: 1_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'screw_factory',
    description: '持续生产螺丝，建造与升级仅消耗积木。',
  },
  crystal_factory: {
    kind: 'crystal_factory',
    name: '水晶工厂',
    category: 'resource',
    footprint: [3, 3],
    maxLevel: 20,
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    lv1Cost: { brick: 468, screw: 324, crystal: 0, plastic: 0 },
    baseHp: 35_000,
    baseDefense: 1_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'crystal_factory',
    description: '持续生产水晶，用于主基地与科技研发。',
  },
  plastic_factory: {
    kind: 'plastic_factory',
    name: '塑料工厂',
    category: 'resource',
    footprint: [3, 3],
    maxLevel: 20,
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    lv1Cost: { brick: 251, screw: 540, crystal: 0, plastic: 0 },
    baseHp: 35_000,
    baseDefense: 1_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'plastic_factory',
    description: '持续生产塑料，专供士兵工厂造兵。',
  },
  warehouse: {
    kind: 'warehouse',
    name: '仓库',
    category: 'resource',
    footprint: [3, 3],
    maxLevel: 20,
    countUnlockHqLevels: [1, 3, 10, 12, 14],
    lv1Cost: { brick: 2_890, screw: 2_601, crystal: 0, plastic: 0 },
    baseHp: 65_000,
    baseDefense: 3_000,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'warehouse',
    description: '提升积木、螺丝、水晶、塑料四项全局储存上限。',
  },
  barracks: {
    kind: 'barracks',
    name: '士兵工厂',
    category: 'basic',
    footprint: [3, 3],
    maxLevel: 4,
    countUnlockHqLevels: [1],
    lv1Cost: { brick: 2_100, screw: 2_100, crystal: 2_100, plastic: 0 },
    baseHp: 55_000,
    baseDefense: 2_000,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'barracks',
    description: '将塑料转化为 13 类常规士兵进行批量生产。',
  },
  house_small: {
    kind: 'house_small',
    name: '小型房屋',
    category: 'basic',
    footprint: [3, 3],
    maxLevel: 10,
    countUnlockHqLevels: [1, 2, 5, 8],
    lv1Cost: { brick: 2_000, screw: 2_000, crystal: 2_400, plastic: 0 },
    baseHp: 45_000,
    baseDefense: 1_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'house_small',
    description: '驻扎生产出来的士兵，升级提升基地总人口上限。',
  },
  house_medium: {
    kind: 'house_medium',
    name: '中型房屋',
    category: 'basic',
    footprint: [3, 3],
    maxLevel: 8,
    countUnlockHqLevels: [2, 6, 10],
    lv1Cost: { brick: 4_000, screw: 4_000, crystal: 6_000, plastic: 0 },
    baseHp: 65_000,
    baseDefense: 2_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'house_medium',
    description: '大容量兵营房屋，大幅扩充出战部队总人口。',
  },
  training: {
    kind: 'training',
    name: '训练中心',
    category: 'basic',
    footprint: [3, 3],
    maxLevel: 11,
    countUnlockHqLevels: [1],
    lv1Cost: { brick: 1_500, screw: 1_500, crystal: 0, plastic: 0 },
    baseHp: 50_000,
    baseDefense: 2_000,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'training',
    description: '士兵解锁与经验训练中心。',
  },
  blacksmith: {
    kind: 'blacksmith',
    name: '铁匠铺',
    category: 'basic',
    footprint: [3, 3],
    maxLevel: 10,
    countUnlockHqLevels: [1],
    lv1Cost: { brick: 15_000, screw: 15_000, crystal: 0, plastic: 0 },
    baseHp: 55_000,
    baseDefense: 2_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'blacksmith',
    description: '合成五色防御塔宝石并强化士兵装备。',
  },
  battlefield: {
    kind: 'battlefield',
    name: '战场',
    category: 'basic',
    footprint: [3, 3],
    maxLevel: 2,
    countUnlockHqLevels: [1],
    lv1Cost: { brick: 2_000, screw: 2_000, crystal: 1_500, plastic: 0 },
    baseHp: 55_000,
    baseDefense: 2_500,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'battlefield',
    description: '打开世界战场列表，侦查并进攻其他在线玩家或 NPC 基地。',
  },
  transport: {
    kind: 'transport',
    name: '运输中心',
    category: 'basic',
    footprint: [3, 3],
    maxLevel: 5,
    countUnlockHqLevels: [1],
    lv1Cost: { brick: 2_500, screw: 2_500, crystal: 3_000, plastic: 0 },
    baseHp: 50_000,
    baseDefense: 2_000,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'transport',
    description: '将己方部队运输投送至敌方基地战场。',
  },
  hero_hall: {
    kind: 'hero_hall',
    name: HERO_HALL_CONFIG.name,
    category: 'basic',
    footprint: [4, 4],
    maxLevel: HERO_HALL_CONFIG.maxLevel,
    countUnlockHqLevels: [HERO_HALL_CONFIG.unlockHqLevel],
    lv1Cost: {
      brick: HERO_HALL_CONFIG.lv1Cost.bricks,
      screw: HERO_HALL_CONFIG.lv1Cost.screws,
      crystal: HERO_HALL_CONFIG.lv1Cost.crystals,
      plastic: 0,
    },
    baseHp: 90_000,
    baseDefense: 5_000,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'hero_hall',
    description: '领养、喂养 6 位经典英雄并管理出战/指挥/通用技能。',
  },
  gun: {
    kind: 'gun',
    name: '炮塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 13,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'gun')!.countUnlockHqLevels,
    lv1Cost: { brick: 1_800, screw: 2_100, crystal: 1_500, plastic: 0 },
    baseHp: 47_500,
    baseDefense: 2_500,
    baseAttack: 1_000,
    rangeCells: 300 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 1.9,
    splashCells: 0,
    targetLayer: 'both',
    spriteKey: 'gun',
    description: '地空两用远程单体主力塔，前期核心防御。',
  },
  cannon: {
    kind: 'cannon',
    name: '加农塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 14,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'cannon')!.countUnlockHqLevels,
    lv1Cost: { brick: 2_100, screw: 1_800, crystal: 1_500, plastic: 0 },
    baseHp: 36_000,
    baseDefense: 4_000,
    baseAttack: 200,
    rangeCells: 160 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 1.03,
    splashCells: 0.75,
    targetLayer: 'ground',
    spriteKey: 'cannon',
    description: '高频对地范围溅射炮，专克狂热与甲壳虫人海。',
  },
  laser: {
    kind: 'laser',
    name: '激光塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 12,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'laser')!.countUnlockHqLevels,
    lv1Cost: { brick: 54_000, screw: 54_000, crystal: 60_000, plastic: 0 },
    baseHp: 95_500,
    baseDefense: 4_500,
    baseAttack: 1_200,
    rangeCells: 160 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 1.0,
    splashCells: 0.6,
    targetLayer: 'ground',
    spriteKey: 'laser',
    description: '近距高能激光扫射，压制贴脸前排。',
  },
  scatter: {
    kind: 'scatter',
    name: '散弹塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 13,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'scatter')!.countUnlockHqLevels,
    lv1Cost: { brick: 108_000, screw: 135_000, crystal: 90_000, plastic: 0 },
    baseHp: 108_000,
    baseDefense: 12_000,
    baseAttack: 3_000, // 2 shells * 1500
    rangeCells: 280 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 2.0,
    splashCells: 0.8,
    targetLayer: 'both',
    spriteKey: 'scatter',
    description: '地空两用多发散弹，兼顾防空与清群。',
  },
  radiation: {
    kind: 'radiation',
    name: '辐射塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 10,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'radiation')!.countUnlockHqLevels,
    lv1Cost: { brick: 160_000, screw: 180_000, crystal: 200_000, plastic: 0 },
    baseHp: 106_700,
    baseDefense: 3_300,
    baseAttack: 500,
    rangeCells: 180 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 1.02,
    splashCells: 0.75,
    targetLayer: 'ground',
    spriteKey: 'radiation',
    description: '持续近中程高毒范围压血塔。',
  },
  tesla: {
    kind: 'tesla',
    name: '电磁塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 14,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'tesla')!.countUnlockHqLevels,
    lv1Cost: { brick: 330_000, screw: 270_000, crystal: 300_000, plastic: 0 },
    baseHp: 144_000,
    baseDefense: 6_000,
    baseAttack: 1_000,
    rangeCells: 250 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 1.65,
    splashCells: 0,
    targetLayer: 'both',
    spriteKey: 'tesla',
    description: '高血高防高压电弧主力塔，地空通吃。',
  },
  beam: {
    kind: 'beam',
    name: '光速塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 11,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'beam')!.countUnlockHqLevels,
    lv1Cost: { brick: 1_000_000, screw: 1_000_000, crystal: 800_000, plastic: 0 },
    baseHp: 153_600,
    baseDefense: 6_400,
    baseAttack: 4_000,
    rangeCells: 300 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 1.5,
    splashCells: 0,
    targetLayer: 'ground',
    spriteKey: 'beam',
    description: '重坦与英雄杀手，超高单发高能光束。',
  },
  antiAir: {
    kind: 'antiAir',
    name: '防空塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 9,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'antiAir')!.countUnlockHqLevels,
    lv1Cost: { brick: 5_000_000, screw: 5_000_000, crystal: 5_000_000, plastic: 0 },
    baseHp: 60_000,
    baseDefense: 20_000,
    baseAttack: 1_200,
    rangeCells: 360 / RANGE_UNITS_PER_CELL,
    minRangeCells: 0,
    fireIntervalSec: 2.4,
    splashCells: 1.1,
    targetLayer: 'air',
    spriteKey: 'antiAir',
    description: '超远射程纯对空溅射炮，专克空军一号与轻舞飞扬。',
  },
  mortar: {
    kind: 'mortar',
    name: '迫击塔',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: 7,
    countUnlockHqLevels: DEFENSE_TOWERS.find((t) => t.kind === 'mortar')!.countUnlockHqLevels,
    lv1Cost: { brick: 34_000_000, screw: 34_000_000, crystal: 28_000_000, plastic: 0 },
    baseHp: 80_000,
    baseDefense: 20_000,
    baseAttack: 9_000,
    rangeCells: 500 / RANGE_UNITS_PER_CELL,
    minRangeCells: 300 / RANGE_UNITS_PER_CELL, // 7.5 cells constant blind spot
    fireIntervalSec: 5.5,
    splashCells: 1.3,
    targetLayer: 'ground',
    spriteKey: 'mortar',
    description: '全图级超远曲射重炮，带有 300 单位恒定内圈盲区。',
  },
  bunker: {
    kind: 'bunker',
    name: '碉堡',
    category: 'defense',
    footprint: [3, 3],
    maxLevel: BUNKER_SPEC.maxLevel,
    countUnlockHqLevels: BUNKER_SPEC.countUnlockHqLevels,
    lv1Cost: { brick: 18_000, screw: 18_000, crystal: 12_000, plastic: 0 },
    baseHp: BUNKER_SPEC.hpByLevel[0],
    baseDefense: 8_000,
    baseAttack: 0,
    rangeCells: 8,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'bunker',
    description: '驻防士兵迎击来犯敌军；血量低于 50% 将触发「封碉堡」。',
  },
  wall: {
    kind: 'wall',
    name: '城墙',
    category: 'defense',
    footprint: [1, 1],
    maxLevel: WALL_TIERS.length,
    countUnlockHqLevels: Array.from({ length: 310 }, (_, i) =>
      i < 20 ? 1 : i < 30 ? 2 : Math.min(20, 3 + Math.floor((i - 30) / 20)),
    ),
    lv1Cost: { brick: 1_000, screw: 1_000, crystal: 0, plastic: 0 },
    baseHp: WALL_TIERS[0].hp,
    baseDefense: 1_000,
    baseAttack: 0,
    rangeCells: 0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 0,
    targetLayer: 'none',
    spriteKey: 'wall',
    description: '8 阶演进防线（沙包→红砖→铁→金→水晶→黑砖→尖刺→火焰）。',
  },
  mine: {
    kind: 'mine',
    name: '地雷',
    category: 'defense',
    footprint: [1, 1],
    maxLevel: TRAPS[0].maxLevel,
    countUnlockHqLevels: Array.from({ length: 38 }, (_, i) => Math.min(20, 1 + Math.floor(i / 2))),
    lv1Cost: { brick: 1_500, screw: 1_500, crystal: 500, plastic: 0 },
    baseHp: 1_000,
    baseDefense: 0,
    baseAttack: 10_000,
    rangeCells: 1.5,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 1.6,
    targetLayer: 'ground',
    spriteKey: 'mine',
    description: '对进攻方隐形，地面部队踩中触发高额范围爆炸。',
  },
  air_mine: {
    kind: 'air_mine',
    name: '空中机雷',
    category: 'defense',
    footprint: [1, 1],
    maxLevel: TRAPS[1].maxLevel,
    countUnlockHqLevels: [8, 10, 12, 14, 16, 18, 20],
    lv1Cost: { brick: 8_000, screw: 8_000, crystal: 6_000, plastic: 0 },
    baseHp: 1_000,
    baseDefense: 0,
    baseAttack: 15_000,
    rangeCells: 2.0,
    minRangeCells: 0,
    fireIntervalSec: 0,
    splashCells: 1.8,
    targetLayer: 'air',
    spriteKey: 'mine',
    description: '对进攻方隐形，专克飞行单位集群。',
  },
};

export function getMaxBuildingCount(kind: BuildingKind, hqLevel: number): number {
  const entry = BUILDING_CATALOG[kind];
  let count = 0;
  for (const req of entry.countUnlockHqLevels) {
    if (hqLevel >= req) count++;
  }
  return count;
}

export function getBuildingStats(kind: BuildingKind, level: number) {
  const entry = BUILDING_CATALOG[kind];
  const lv = Math.max(1, Math.min(entry.maxLevel, level));
  if (kind === 'wall') {
    const tier = WALL_TIERS[lv - 1] ?? WALL_TIERS[0];
    return { hp: tier.hp, defense: 1_000 * lv, attack: 0, rangeCells: 0 };
  }
  if (kind === 'bunker') {
    const hp = BUNKER_SPEC.hpByLevel[lv - 1] ?? BUNKER_SPEC.hpByLevel[0];
    return { hp, defense: 8_000 + (lv - 1) * 4_000, attack: 0, rangeCells: 8 };
  }
  if (kind === 'mine') {
    const dmgs = [10_000, 15_000, 25_000, 40_000];
    return { hp: 1_000, defense: 0, attack: dmgs[lv - 1] ?? 10_000, rangeCells: 1.5 };
  }
  const scale = 1 + (lv - 1) * 0.45;
  const rangeBoost = entry.rangeCells > 0 ? (lv - 1) * 0.15 : 0;
  return {
    hp: Math.round(entry.baseHp * scale),
    defense: Math.round(entry.baseDefense * scale),
    attack: Math.round(entry.baseAttack * (1 + (lv - 1) * 0.55)),
    rangeCells: entry.rangeCells + rangeBoost,
  };
}

export function getFactoryProduction(level: number): { perHour: number; capacity: number } {
  const row = FACTORY_LEVEL_MILESTONES.find((r) => r.level === level);
  if (row) return { perHour: row.perHour, capacity: row.capacity };
  // Smooth interpolation between milestone levels
  const sorted = [...FACTORY_LEVEL_MILESTONES].sort((a, b) => a.level - b.level);
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (level >= a.level && level <= b.level) {
      const t = (level - a.level) / (b.level - a.level);
      return {
        perHour: Math.round(a.perHour + (b.perHour - a.perHour) * t),
        capacity: Math.round(a.capacity + (b.capacity - a.capacity) * t),
      };
    }
  }
  const last = sorted[sorted.length - 1];
  return { perHour: last.perHour, capacity: last.capacity };
}

export function getWarehouseCapacity(level: number): number {
  const sorted = [...WAREHOUSE_MILESTONES].sort((a, b) => a.level - b.level);
  const exact = sorted.find((r) => r.level === level);
  if (exact) return exact.capacityPerResource;
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (level >= a.level && level <= b.level) {
      const t = (level - a.level) / (b.level - a.level);
      return Math.round(a.capacityPerResource + (b.capacityPerResource - a.capacityPerResource) * t);
    }
  }
  return sorted[sorted.length - 1].capacityPerResource;
}

export function getBuildingUpgradeCost(kind: BuildingKind, targetLevel: number): ResourceCost {
  if (kind === 'hq') {
    const exact = HQ_MILESTONES.find((m) => m.level === targetLevel);
    if (exact) return { ...exact.cost };
    const mult = Math.pow(1.65, targetLevel - 1);
    return {
      brick: Math.round(2_500 * mult),
      screw: Math.round(2_500 * mult),
      crystal: Math.round(1_500 * mult),
      plastic: 0,
    };
  }
  const base = BUILDING_CATALOG[kind].lv1Cost;
  const mult = Math.pow(1.55, targetLevel - 1);
  return {
    brick: Math.round(base.brick * mult),
    screw: Math.round(base.screw * mult),
    crystal: Math.round(base.crystal * mult),
    plastic: Math.round(base.plastic * mult),
  };
}

export function getUnitById(id: string): RegularUnitSpec | undefined {
  return REGULAR_UNITS.find((u) => u.id === id);
}

export const UNIT_PORTRAIT_FILES: Record<string, string> = {
  kuangre: '01_kuangre.png',
  judun: '02_judun.png',
  jiake: '03_jiake.png',
  duyan: '04_duyan.png',
  baolie: '05_baolie.png',
  zhonghuoli: '06_zhonghuoli.png',
  gangtiexia: '07_gangtiexia.png',
  lvjuren: '08_lvjuren.png',
  zhizhu: '09_zhizhu.png',
  emo: '10_emo.png',
  lieren: '11_lieren.png',
  qingwu: '12_qingwu.png',
  kongjun: '13_kongjun.png',
};

export const RESOURCE_KEYS: readonly BasicResourceType[] = ['brick', 'screw', 'crystal', 'plastic'];
export { ECONOMY_BUILDINGS };
