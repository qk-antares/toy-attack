import type { BasicResourceType, ResourceCost } from './config/resources';
import type { HeroId, HeroMode } from './config/heroes';

export const MAP_SIZE = 40;
export const SIM_TICK_HZ = 20;
export const SIM_DT = 1 / SIM_TICK_HZ;
/** Original range units per grid cell (e.g. 300 units = 7.5 cells) */
export const RANGE_UNITS_PER_CELL = 40;

export type BuildingCategory = 'resource' | 'basic' | 'defense';

export type BuildingKind =
  | 'hq'
  | 'brick_factory'
  | 'screw_factory'
  | 'crystal_factory'
  | 'plastic_factory'
  | 'warehouse'
  | 'barracks'
  | 'house_small'
  | 'house_medium'
  | 'training'
  | 'blacksmith'
  | 'battlefield'
  | 'transport'
  | 'hero_hall'
  | 'gun'
  | 'cannon'
  | 'laser'
  | 'scatter'
  | 'radiation'
  | 'tesla'
  | 'beam'
  | 'antiAir'
  | 'mortar'
  | 'bunker'
  | 'wall'
  | 'mine'
  | 'air_mine';

export type ResourceWallet = Record<BasicResourceType, number>;

export interface BaseBuilding {
  id: string;
  kind: BuildingKind;
  x: number;
  y: number;
  level: number;
  /** Uncollected resource stored inside a resource factory */
  stored?: number;
  /** Garrison troop ids inside a bunker */
  garrison?: Record<string, number>;
}

export interface HeroInstance {
  id: HeroId;
  level: number;
  feeds: number;
  hp: number;
  mana: number;
  mode: HeroMode;
  lastFeedAtMs: number;
}

export interface BattleLogEntry {
  id: string;
  timestampMs: number;
  attackerId: string;
  attackerName: string;
  defenderId: string;
  defenderName: string;
  destructionPct: number;
  hqDestroyed: boolean;
  loot: ResourceWallet;
}

export interface PlayerBaseState {
  playerId: string;
  commanderName: string;
  isNpc?: boolean;
  trophies: number;
  gold: number;
  resources: ResourceWallet;
  buildings: BaseBuilding[];
  troops: Record<string, number>;
  heroes: Record<string, HeroInstance>;
  lastTickMs: number;
  shieldUntilMs: number;
  battleLogs: BattleLogEntry[];
}

export interface BattleDeployCommand {
  tick: number;
  kind: 'unit' | 'hero';
  entityId: string; // unitId or heroId
  x: number;
  y: number;
}

export interface BattleReplayInput {
  seed: number;
  defenderBase: PlayerBaseState;
  attackerId: string;
  attackerName: string;
  attackerTroops: Record<string, number>;
  attackerHero?: { id: HeroId; level: number; hp: number } | null;
  commands: BattleDeployCommand[];
  maxTicks?: number;
}

export interface SimBuildingState {
  id: string;
  kind: BuildingKind;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  level: number;
  hp: number;
  maxHp: number;
  defense: number;
  attack: number;
  rangeCells: number;
  minRangeCells: number;
  fireIntervalSec: number;
  splashCells: number;
  targetLayer: 'ground' | 'air' | 'both' | 'none';
  cooldown: number;
  destroyed: boolean;
  triggered?: boolean; // for mines
  sealed?: boolean; // for bunker < 50% HP
  garrisonQueue?: string[];
  garrisonSpawnCd?: number;
  stored?: number;
}

export interface SimUnitState {
  uid: number;
  team: 'attacker' | 'defender';
  isHero: boolean;
  entityId: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  defense: number;
  attack: number;
  speedCellsPerSec: number;
  isAir: boolean;
  reachCells: number;
  attackIntervalSec: number;
  splashCells: number;
  targetPreference: 'all' | 'defense' | 'resource' | 'wall' | 'ally_heal' | 'troop_chain';
  cooldown: number;
  dead: boolean;
  isSuicide?: boolean;
  isHealer?: boolean;
  healing?: number;
  resourceDamageMult?: number;
  mineDamageReduction?: number;
  stealthWhileMoving?: boolean;
  isAttacking?: boolean;
  maxChainTargets?: number;
  auraDefenseBonus?: number;
  auraSpeedBonus?: number;
}

export interface SimVisualEffect {
  type: 'projectile' | 'beam' | 'tesla' | 'explosion' | 'heal';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  ttl: number;
}

export interface BattleResult {
  seed: number;
  ticksElapsed: number;
  durationSec: number;
  destructionPct: number;
  hqDestroyed: boolean;
  victory: boolean;
  loot: ResourceWallet;
  troopsDeployed: Record<string, number>;
  troopsLost: Record<string, number>;
  heroHpRemaining: number | null;
}
