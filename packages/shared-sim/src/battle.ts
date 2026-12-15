import { HERO_DEFINITIONS, getHawkSupportAttribute, type HeroId } from './config/heroes';
import { BUNKER_SPEC, towerDamagedFirepowerFactor } from './config/defenses';
import { BUILDING_CATALOG, RESOURCE_KEYS, getBuildingStats, getUnitById } from './catalog';
import {
  MAP_SIZE,
  SIM_DT,
  type BattleDeployCommand,
  type BattleReplayInput,
  type BattleResult,
  type ResourceWallet,
  type SimBuildingState,
  type SimUnitState,
  type SimVisualEffect,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

function applyArmor(rawDamage: number, defense: number): number {
  return Math.max(1, Math.round(rawDamage * (100_000 / (100_000 + Math.max(0, defense)))));
}

export class BattleSimulation {
  readonly seed: number;
  readonly rng: () => number;
  tick = 0;
  buildings: SimBuildingState[] = [];
  units: SimUnitState[] = [];
  effects: SimVisualEffect[] = [];
  remainingTroops: Record<string, number>;
  availableHero: { id: HeroId; level: number; hp: number } | null;
  heroDeployed = false;
  troopsDeployed: Record<string, number> = {};
  troopsLost: Record<string, number> = {};
  loot: ResourceWallet = { brick: 0, screw: 0, crystal: 0, plastic: 0 };

  private nextUid = 1;
  private queuedCommands: BattleDeployCommand[];
  private defenderWallet: ResourceWallet;
  private warehouseCount: number;
  private totalDestructibleCount: number;

  constructor(input: BattleReplayInput) {
    this.seed = input.seed;
    this.rng = mulberry32(input.seed);
    this.remainingTroops = { ...input.attackerTroops };
    this.availableHero = input.attackerHero ? { ...input.attackerHero } : null;
    this.queuedCommands = [...input.commands].sort((a, b) => a.tick - b.tick);
    this.defenderWallet = { ...input.defenderBase.resources };

    for (const b of input.defenderBase.buildings) {
      const cat = BUILDING_CATALOG[b.kind];
      const stats = getBuildingStats(b.kind, b.level);
      const [w, h] = cat.footprint;
      const garrisonQueue: string[] = [];
      if (b.kind === 'bunker' && b.garrison) {
        for (const [uid, cnt] of Object.entries(b.garrison)) {
          for (let i = 0; i < cnt; i++) garrisonQueue.push(uid);
        }
      }
      this.buildings.push({
        id: b.id,
        kind: b.kind,
        x: b.x,
        y: b.y,
        w,
        h,
        cx: b.x + w / 2,
        cy: b.y + h / 2,
        level: b.level,
        hp: stats.hp,
        maxHp: stats.hp,
        defense: stats.defense,
        attack: stats.attack,
        rangeCells: stats.rangeCells,
        minRangeCells: cat.minRangeCells,
        fireIntervalSec: cat.fireIntervalSec,
        splashCells: cat.splashCells,
        targetLayer: cat.targetLayer,
        cooldown: 0,
        destroyed: false,
        triggered: false,
        sealed: false,
        garrisonQueue,
        garrisonSpawnCd: 0,
        stored: b.stored ?? 0,
      });
    }

    this.warehouseCount = Math.max(1, this.buildings.filter((b) => b.kind === 'warehouse').length);
    this.totalDestructibleCount = Math.max(
      1,
      this.buildings.filter((b) => b.kind !== 'wall' && b.kind !== 'mine' && b.kind !== 'air_mine').length,
    );
  }

  enqueueCommand(cmd: BattleDeployCommand): void {
    this.queuedCommands.push(cmd);
    this.queuedCommands.sort((a, b) => a.tick - b.tick);
  }

  deployNow(kind: 'unit' | 'hero', entityId: string, x: number, y: number): boolean {
    const cx = Math.max(0.5, Math.min(MAP_SIZE - 0.5, x));
    const cy = Math.max(0.5, Math.min(MAP_SIZE - 0.5, y));

    if (kind === 'hero') {
      if (this.heroDeployed || !this.availableHero || this.availableHero.id !== entityId || this.availableHero.hp <= 0) {
        return false;
      }
      const def = HERO_DEFINITIONS[entityId as HeroId];
      if (!def) return false;
      const lv = def.levels[Math.max(0, Math.min(8, this.availableHero.level - 1))];
      const auraAttr = def.id === 'hawk' ? getHawkSupportAttribute(this.availableHero.level) : 0;
      this.units.push({
        uid: this.nextUid++,
        team: 'attacker',
        isHero: true,
        entityId: def.id,
        name: def.name,
        x: cx,
        y: cy,
        hp: Math.min(this.availableHero.hp, lv.hp),
        maxHp: lv.hp,
        defense: lv.defense,
        attack: lv.attack,
        speedCellsPerSec: Math.max(1.2, lv.speed / 450),
        isAir: def.layer === 'air',
        reachCells: def.rangeCells,
        attackIntervalSec: def.attackIntervalSec,
        splashCells: 0,
        targetPreference: def.targetPreference === 'any' ? 'all' : def.targetPreference,
        cooldown: 0,
        dead: false,
        resourceDamageMult: def.resourceDamageMult,
        mineDamageReduction: def.mineDamageReduction,
        stealthWhileMoving: def.stealthWhileMoving,
        maxChainTargets: def.maxChainTargets,
        auraDefenseBonus: auraAttr > 0 ? Math.round(auraAttr * 0.1) : 0,
        auraSpeedBonus: auraAttr > 0 ? auraAttr * 0.0005 : 0,
      });
      this.heroDeployed = true;
      return true;
    }

    const avail = this.remainingTroops[entityId] ?? 0;
    if (avail <= 0) return false;
    const spec = getUnitById(entityId);
    if (!spec) return false;

    this.remainingTroops[entityId] = avail - 1;
    this.troopsDeployed[entityId] = (this.troopsDeployed[entityId] ?? 0) + 1;

    this.units.push({
      uid: this.nextUid++,
      team: 'attacker',
      isHero: false,
      entityId: spec.id,
      name: spec.name,
      x: cx + (this.rng() - 0.5) * 0.25,
      y: cy + (this.rng() - 0.5) * 0.25,
      hp: spec.baseStatsLv1.hp,
      maxHp: spec.baseStatsLv1.hp,
      defense: spec.baseStatsLv1.defense,
      attack: spec.baseStatsLv1.attack,
      speedCellsPerSec: Math.max(1.0, spec.movement.speed / 450),
      isAir: spec.movement.isAir,
      reachCells: Math.max(0.65, spec.combat.reachCells),
      attackIntervalSec: Math.max(0.25, spec.combat.attackIntervalSec),
      splashCells: spec.combat.splashRadiusCells ?? 0,
      targetPreference: spec.combat.targetPreference,
      cooldown: 0,
      dead: false,
      isSuicide: spec.combat.isSuicide,
      isHealer: spec.combat.isHealer,
      healing: spec.baseStatsLv1.healing,
    });
    return true;
  }

  private spawnBunkerDefender(b: SimBuildingState, unitId: string): void {
    const spec = getUnitById(unitId);
    if (!spec) return;
    this.units.push({
      uid: this.nextUid++,
      team: 'defender',
      isHero: false,
      entityId: spec.id,
      name: `驻军·${spec.name}`,
      x: b.cx + (this.rng() - 0.5) * 1.2,
      y: b.cy + (this.rng() - 0.5) * 1.2,
      hp: spec.baseStatsLv1.hp,
      maxHp: spec.baseStatsLv1.hp,
      defense: spec.baseStatsLv1.defense,
      attack: spec.baseStatsLv1.attack,
      speedCellsPerSec: Math.max(1.0, spec.movement.speed / 450),
      isAir: spec.movement.isAir,
      reachCells: Math.max(0.8, spec.combat.reachCells),
      attackIntervalSec: Math.max(0.3, spec.combat.attackIntervalSec),
      splashCells: spec.combat.splashRadiusCells ?? 0,
      targetPreference: 'all',
      cooldown: 0,
      dead: false,
    });
  }

  step(): void {
    // 1. Process commands scheduled for this tick
    while (this.queuedCommands.length > 0 && this.queuedCommands[0].tick <= this.tick) {
      const cmd = this.queuedCommands.shift()!;
      this.deployNow(cmd.kind, cmd.entityId, cmd.x, cmd.y);
    }

    // 2. Decay visual effects
    this.effects = this.effects.filter((e) => {
      e.ttl -= SIM_DT;
      return e.ttl > 0;
    });

    // 3. Hawk aura check
    const hawk = this.units.find((u) => !u.dead && u.team === 'attacker' && u.isHero && u.entityId === 'hawk');

    // 4. Units act (attackers & bunker defenders)
    for (const u of this.units) {
      if (u.dead) continue;
      u.cooldown = Math.max(0, u.cooldown - SIM_DT);
      u.isAttacking = false;

      const auraSpeed = hawk && u.team === 'attacker' && dist(u.x, u.y, hawk.x, hawk.y) <= 6 ? hawk.auraSpeedBonus ?? 0 : 0;

      if (u.team === 'defender') {
        // Bunker garrison targets nearest live attacker
        const enemy = this.findNearestUnit(u.x, u.y, 'attacker', true);
        if (!enemy) continue;
        const d = dist(u.x, u.y, enemy.x, enemy.y);
        if (d <= u.reachCells) {
          u.isAttacking = true;
          if (u.cooldown <= 0) {
            this.damageUnit(enemy, u.attack, false);
            this.effects.push({ type: 'projectile', x1: u.x, y1: u.y, x2: enemy.x, y2: enemy.y, color: '#F59E0B', ttl: 0.14 });
            u.cooldown = u.attackIntervalSec;
          }
        } else {
          const stepDist = (u.speedCellsPerSec) * SIM_DT;
          u.x += ((enemy.x - u.x) / d) * stepDist;
          u.y += ((enemy.y - u.y) / d) * stepDist;
        }
        continue;
      }

      // Attacker healer (轻舞飞扬)
      if (u.isHealer) {
        const injured = this.units
          .filter((a) => !a.dead && a.team === 'attacker' && a.uid !== u.uid && a.hp < a.maxHp)
          .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
        if (injured) {
          const d = dist(u.x, u.y, injured.x, injured.y);
          if (d <= u.reachCells) {
            if (u.cooldown <= 0) {
              injured.hp = Math.min(injured.maxHp, injured.hp + (u.healing ?? 350));
              this.effects.push({ type: 'heal', x1: u.x, y1: u.y, x2: injured.x, y2: injured.y, color: '#34D399', ttl: 0.25 });
              u.cooldown = u.attackIntervalSec;
            }
          } else {
            const stepDist = (u.speedCellsPerSec + auraSpeed) * SIM_DT;
            u.x += ((injured.x - u.x) / d) * stepDist;
            u.y += ((injured.y - u.y) / d) * stepDist;
          }
        }
        continue;
      }

      // Sky hero (天行号) prioritizes defender troops with 3-target chain
      if (u.targetPreference === 'troop_chain') {
        const enemies = this.units
          .filter((e) => !e.dead && e.team === 'defender')
          .sort((a, b) => dist(u.x, u.y, a.x, a.y) - dist(u.x, u.y, b.x, b.y));
        if (enemies.length > 0 && dist(u.x, u.y, enemies[0].x, enemies[0].y) <= u.reachCells) {
          u.isAttacking = true;
          if (u.cooldown <= 0) {
            const hits = enemies.slice(0, u.maxChainTargets ?? 3);
            for (const target of hits) {
              this.damageUnit(target, Math.round(u.attack * 0.7), false); // innate troop resistance
              this.effects.push({ type: 'beam', x1: u.x, y1: u.y, x2: target.x, y2: target.y, color: '#38BDF8', ttl: 0.18 });
            }
            u.cooldown = u.attackIntervalSec;
          }
          continue;
        }
      }

      // Otherwise select target building according to preference
      const targetBld = this.selectTargetBuilding(u);
      if (!targetBld) continue;
      const d = Math.max(0, dist(u.x, u.y, targetBld.cx, targetBld.cy) - Math.max(targetBld.w, targetBld.h) * 0.45);
      if (d <= u.reachCells) {
        u.isAttacking = true;
        if (u.cooldown <= 0) {
          let dmg = u.attack;
          if (
            u.resourceDamageMult &&
            (targetBld.kind.endsWith('_factory') || targetBld.kind === 'warehouse')
          ) {
            dmg = Math.round(dmg * u.resourceDamageMult);
          }
          if (u.isSuicide) {
            this.damageBuilding(targetBld, dmg * 2);
            this.effects.push({ type: 'explosion', x1: u.x, y1: u.y, x2: targetBld.cx, y2: targetBld.cy, color: '#EF4444', ttl: 0.3 });
            this.killUnit(u);
          } else {
            this.damageBuilding(targetBld, dmg);
            this.effects.push({
              type: u.isAir ? 'beam' : 'projectile',
              x1: u.x,
              y1: u.y,
              x2: targetBld.cx,
              y2: targetBld.cy,
              color: u.isHero ? '#818CF8' : '#FDE047',
              ttl: 0.14,
            });
            u.cooldown = u.attackIntervalSec;
          }
        }
      } else {
        const dx = targetBld.cx - u.x;
        const dy = targetBld.cy - u.y;
        const fullD = Math.hypot(dx, dy) || 1;
        const stepDist = (u.speedCellsPerSec + auraSpeed) * SIM_DT;
        u.x += (dx / fullD) * stepDist;
        u.y += (dy / fullD) * stepDist;
      }
    }

    // 5. Defense buildings, traps & bunkers act
    for (const b of this.buildings) {
      if (b.destroyed) continue;

      // Mines & Air Mines
      if (b.kind === 'mine' || b.kind === 'air_mine') {
        if (b.triggered) continue;
        const wantAir = b.kind === 'air_mine';
        const triggerUnit = this.units.find(
          (u) => !u.dead && u.team === 'attacker' && u.isAir === wantAir && dist(u.x, u.y, b.cx, b.cy) <= b.rangeCells,
        );
        if (triggerUnit) {
          b.triggered = true;
          b.destroyed = true;
          this.effects.push({ type: 'explosion', x1: b.cx, y1: b.cy, x2: b.cx, y2: b.cy, color: '#F97316', ttl: 0.35 });
          for (const u of this.units) {
            if (!u.dead && u.team === 'attacker' && u.isAir === wantAir && dist(u.x, u.y, b.cx, b.cy) <= b.splashCells) {
              this.damageUnit(u, b.attack, true);
            }
          }
        }
        continue;
      }

      // Bunker garrison spawning + 50% HP 封碉堡 rule
      if (b.kind === 'bunker') {
        if (b.hp / b.maxHp < BUNKER_SPEC.sealHpRatio) {
          b.sealed = true;
          continue;
        }
        b.garrisonSpawnCd = Math.max(0, (b.garrisonSpawnCd ?? 0) - SIM_DT);
        if (b.garrisonQueue && b.garrisonQueue.length > 0 && b.garrisonSpawnCd <= 0) {
          const intruder = this.findNearestUnit(b.cx, b.cy, 'attacker', false);
          if (intruder && dist(b.cx, b.cy, intruder.x, intruder.y) <= b.rangeCells) {
            const nextUnit = b.garrisonQueue.shift()!;
            this.spawnBunkerDefender(b, nextUnit);
            b.garrisonSpawnCd = 0.7;
          }
        }
        continue;
      }

      // Defense towers
      if (b.attack <= 0 || b.targetLayer === 'none') continue;
      b.cooldown = Math.max(0, b.cooldown - SIM_DT);
      if (b.cooldown > 0) continue;

      const target = this.findTowerTarget(b);
      if (!target) continue;

      // Damaged-tower firepower decay: 0.5 + 0.5 * (hp / maxHp)
      const decayMult = towerDamagedFirepowerFactor(b.hp, b.maxHp);
      const effectiveAtk = Math.round(b.attack * decayMult);

      if (b.splashCells > 0) {
        for (const u of this.units) {
          if (u.dead || u.team !== 'attacker') continue;
          if (b.targetLayer === 'ground' && u.isAir) continue;
          if (b.targetLayer === 'air' && !u.isAir) continue;
          if (dist(u.x, u.y, target.x, target.y) <= b.splashCells) {
            this.damageUnit(u, effectiveAtk, false);
          }
        }
        this.effects.push({ type: 'explosion', x1: b.cx, y1: b.cy, x2: target.x, y2: target.y, color: '#EF4444', ttl: 0.22 });
      } else {
        this.damageUnit(target, effectiveAtk, false);
        const effType = b.kind === 'tesla' ? 'tesla' : b.kind === 'laser' || b.kind === 'beam' ? 'beam' : 'projectile';
        const color = b.kind === 'tesla' ? '#38BDF8' : b.kind === 'beam' ? '#22D3EE' : b.kind === 'laser' ? '#F43F5E' : '#FBBF24';
        this.effects.push({ type: effType, x1: b.cx, y1: b.cy, x2: target.x, y2: target.y, color, ttl: 0.18 });
      }
      b.cooldown = b.fireIntervalSec;
    }

    this.tick += 1;
  }

  private findNearestUnit(x: number, y: number, team: 'attacker' | 'defender', includeStealth: boolean): SimUnitState | null {
    let best: SimUnitState | null = null;
    let bestD = Infinity;
    for (const u of this.units) {
      if (u.dead || u.team !== team) continue;
      if (!includeStealth && u.stealthWhileMoving && !u.isAttacking) continue;
      const d = dist(x, y, u.x, u.y);
      if (d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  private findTowerTarget(b: SimBuildingState): SimUnitState | null {
    let best: SimUnitState | null = null;
    let bestD = Infinity;
    for (const u of this.units) {
      if (u.dead || u.team !== 'attacker') continue;
      if (u.stealthWhileMoving && !u.isAttacking) continue;
      if (b.targetLayer === 'ground' && u.isAir) continue;
      if (b.targetLayer === 'air' && !u.isAir) continue;
      const d = dist(b.cx, b.cy, u.x, u.y);
      if (d < b.minRangeCells || d > b.rangeCells) continue;
      if (d < bestD) {
        bestD = d;
        best = u;
      }
    }
    return best;
  }

  private selectTargetBuilding(u: SimUnitState): SimBuildingState | null {
    const alive = this.buildings.filter((b) => !b.destroyed && b.kind !== 'mine' && b.kind !== 'air_mine');
    if (alive.length === 0) return null;

    const filterByPref = (): SimBuildingState[] => {
      if (u.targetPreference === 'defense') {
        const defs = alive.filter((b) => BUILDING_CATALOG[b.kind].category === 'defense' && b.kind !== 'wall');
        if (defs.length > 0) return defs;
      }
      if (u.targetPreference === 'resource') {
        const res = alive.filter((b) => b.kind.endsWith('_factory') || b.kind === 'warehouse');
        if (res.length > 0) return res;
      }
      if (u.targetPreference === 'wall') {
        const walls = alive.filter((b) => b.kind === 'wall');
        if (walls.length > 0) return walls;
      }
      const nonWalls = alive.filter((b) => b.kind !== 'wall');
      return nonWalls.length > 0 ? nonWalls : alive;
    };

    const pool = filterByPref();
    let best: SimBuildingState | null = null;
    let bestD = Infinity;
    for (const b of pool) {
      const d = dist(u.x, u.y, b.cx, b.cy);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  private damageUnit(u: SimUnitState, rawDamage: number, isMine: boolean): void {
    let dmg = rawDamage;
    if (isMine && u.mineDamageReduction) {
      dmg = Math.round(dmg * (1 - u.mineDamageReduction));
    }
    const hawk = this.units.find((a) => !a.dead && a.team === u.team && a.isHero && a.entityId === 'hawk');
    const bonusDef = hawk && dist(u.x, u.y, hawk.x, hawk.y) <= 6 ? hawk.auraDefenseBonus ?? 0 : 0;
    const finalDmg = applyArmor(dmg, u.defense + bonusDef);
    u.hp -= finalDmg;
    if (u.hp <= 0) {
      this.killUnit(u);
    }
  }

  private killUnit(u: SimUnitState): void {
    if (u.dead) return;
    u.hp = 0;
    u.dead = true;
    if (u.team === 'attacker' && !u.isHero) {
      this.troopsLost[u.entityId] = (this.troopsLost[u.entityId] ?? 0) + 1;
    }
  }

  private damageBuilding(b: SimBuildingState, rawDamage: number): void {
    if (b.destroyed) return;
    const finalDmg = applyArmor(rawDamage, b.defense);
    b.hp -= finalDmg;
    if (b.hp <= 0) {
      b.hp = 0;
      b.destroyed = true;
      this.awardPlunderOnDestroy(b);
    }
  }

  private awardPlunderOnDestroy(b: SimBuildingState): void {
    // 20% cap of defender's stored resources split across HQ (50% of cap) & Warehouses (50% of cap)
    if (b.kind === 'hq') {
      for (const k of RESOURCE_KEYS) {
        this.loot[k] += Math.floor(this.defenderWallet[k] * 0.10);
      }
    } else if (b.kind === 'warehouse') {
      for (const k of RESOURCE_KEYS) {
        this.loot[k] += Math.floor((this.defenderWallet[k] * 0.10) / this.warehouseCount);
      }
    } else if (b.stored && b.stored > 0) {
      const amt = Math.floor(b.stored * 0.5);
      if (b.kind === 'brick_factory') this.loot.brick += amt;
      if (b.kind === 'screw_factory') this.loot.screw += amt;
      if (b.kind === 'crystal_factory') this.loot.crystal += amt;
      if (b.kind === 'plastic_factory') this.loot.plastic += amt;
    }
  }

  getDestructionPct(): number {
    const destroyed = this.buildings.filter(
      (b) => b.destroyed && b.kind !== 'wall' && b.kind !== 'mine' && b.kind !== 'air_mine',
    ).length;
    return Math.min(100, Math.round((destroyed / this.totalDestructibleCount) * 100));
  }

  isFinished(maxTicks = 3_600): boolean {
    if (this.tick >= maxTicks) return true;
    if (this.getDestructionPct() >= 100) return true;
    const anyQueued = this.queuedCommands.length > 0;
    const anyAliveAttacker = this.units.some((u) => !u.dead && u.team === 'attacker');
    const anyLeftToDeploy =
      Object.values(this.remainingTroops).some((c) => c > 0) ||
      (this.availableHero !== null && !this.heroDeployed && this.availableHero.hp > 0);
    return !anyQueued && !anyAliveAttacker && !anyLeftToDeploy;
  }

  getResult(): BattleResult {
    const hq = this.buildings.find((b) => b.kind === 'hq');
    const hqDestroyed = Boolean(hq?.destroyed);
    const destructionPct = this.getDestructionPct();
    const heroUnit = this.units.find((u) => u.team === 'attacker' && u.isHero);
    return {
      seed: this.seed,
      ticksElapsed: this.tick,
      durationSec: Number((this.tick * SIM_DT).toFixed(2)),
      destructionPct,
      hqDestroyed,
      victory: hqDestroyed || destructionPct >= 50,
      loot: { ...this.loot },
      troopsDeployed: { ...this.troopsDeployed },
      troopsLost: { ...this.troopsLost },
      heroHpRemaining: heroUnit ? heroUnit.hp : this.availableHero ? this.availableHero.hp : null,
    };
  }

  runToCompletion(maxTicks = 3_600): BattleResult {
    while (!this.isFinished(maxTicks)) {
      this.step();
    }
    return this.getResult();
  }
}

export function verifyBattleReplay(input: BattleReplayInput): BattleResult {
  const sim = new BattleSimulation(input);
  return sim.runToCompletion(input.maxTicks ?? 3_600);
}
