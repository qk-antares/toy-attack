export type TargetLayer = 'ground' | 'air' | 'both';

export interface DefenseTowerSpec {
  kind:
    | 'gun'
    | 'cannon'
    | 'laser'
    | 'scatter'
    | 'radiation'
    | 'tesla'
    | 'beam'
    | 'antiAir'
    | 'mortar';
  name: string;
  footprint: [number, number];
  maxLevel: number;
  countUnlockHqLevels: readonly number[];
  targetLayer: TargetLayer;
  fireIntervalSec: number;
  splashRadiusCells?: number;
  /** 原版迫击塔固定内圈盲区（300 射程单位） */
  minRangeUnits?: number;
  lv1: {
    hp: number;
    defense: number;
    attack: number;
    range: number;
  };
}

export interface BunkerSpec {
  maxLevel: number;
  footprint: [number, number];
  countUnlockHqLevels: readonly number[];
  hpByLevel: readonly number[];
  /** 血量比例低于该阈值时触发「封碉堡」，不再放出剩余驻军 */
  sealHpRatio: number;
}

export interface TrapSpec {
  kind: 'mine' | 'air_mine';
  name: string;
  footprint: [number, number];
  maxLevel: number;
  targetLayer: 'ground' | 'air';
  hq20MaxCount: number;
}

export interface WallTierSpec {
  level: number;
  name: string;
  hp: number;
  colorHex: string;
  provisional?: boolean;
}

export const DEFENSE_TOWERS: readonly DefenseTowerSpec[] = [
  {
    kind: 'gun',
    name: '炮塔',
    footprint: [3, 3],
    maxLevel: 13,
    countUnlockHqLevels: [1, 1, 2, 3, 10],
    targetLayer: 'both',
    fireIntervalSec: 1.9,
    lv1: { hp: 47500, defense: 2500, attack: 1000, range: 300 },
  },
  {
    kind: 'cannon',
    name: '加农塔',
    footprint: [3, 3],
    maxLevel: 14,
    countUnlockHqLevels: [1, 1, 2, 3, 10],
    targetLayer: 'ground',
    fireIntervalSec: 1.03,
    splashRadiusCells: 0.75,
    lv1: { hp: 36000, defense: 4000, attack: 200, range: 160 },
  },
  {
    kind: 'laser',
    name: '雷射塔',
    footprint: [3, 3],
    maxLevel: 12,
    countUnlockHqLevels: [4, 12],
    targetLayer: 'ground',
    fireIntervalSec: 1.2,
    lv1: { hp: 95500, defense: 4500, attack: 1200, range: 160 },
  },
  {
    kind: 'scatter',
    name: '散弹塔',
    footprint: [3, 3],
    maxLevel: 13,
    countUnlockHqLevels: [5, 9, 14],
    targetLayer: 'both',
    fireIntervalSec: 2.0,
    lv1: { hp: 108000, defense: 12000, attack: 1500, range: 280 },
  },
  {
    kind: 'radiation',
    name: '辐射塔',
    footprint: [3, 3],
    maxLevel: 10,
    countUnlockHqLevels: [6, 11],
    targetLayer: 'ground',
    fireIntervalSec: 1.02,
    splashRadiusCells: 0.75,
    lv1: { hp: 106700, defense: 3300, attack: 500, range: 180 },
  },
  {
    kind: 'tesla',
    name: '电磁塔',
    footprint: [3, 3],
    maxLevel: 14,
    countUnlockHqLevels: [7, 15],
    targetLayer: 'both',
    fireIntervalSec: 1.65,
    lv1: { hp: 144000, defense: 6000, attack: 1000, range: 250 },
  },
  {
    kind: 'beam',
    name: '光速塔',
    footprint: [3, 3],
    maxLevel: 11,
    countUnlockHqLevels: [8, 16],
    targetLayer: 'ground',
    fireIntervalSec: 1.5,
    lv1: { hp: 153600, defense: 6400, attack: 4000, range: 300 },
  },
  {
    kind: 'antiAir',
    name: '防空塔',
    footprint: [3, 3],
    maxLevel: 9,
    countUnlockHqLevels: [13, 18],
    targetLayer: 'air',
    fireIntervalSec: 2.4,
    splashRadiusCells: 1.1,
    lv1: { hp: 60000, defense: 20000, attack: 1200, range: 360 },
  },
  {
    kind: 'mortar',
    name: '迫击塔',
    footprint: [3, 3],
    maxLevel: 7,
    countUnlockHqLevels: [16],
    targetLayer: 'ground',
    fireIntervalSec: 5.5,
    splashRadiusCells: 1.3,
    minRangeUnits: 300,
    lv1: { hp: 80000, defense: 20000, attack: 9000, range: 500 },
  },
];

export const BUNKER_SPEC: BunkerSpec = {
  maxLevel: 6,
  footprint: [3, 3],
  countUnlockHqLevels: [3, 5, 12, 20],
  hpByLevel: [120000, 200000, 300000, 450000, 650000, 900000],
  sealHpRatio: 0.5,
};

export function bunkerPopulationCap(level: number): number {
  return 250 + (Math.max(1, Math.min(6, level)) - 1) * 30;
}

export const TRAPS: readonly TrapSpec[] = [
  { kind: 'mine', name: '地雷', footprint: [1, 1], maxLevel: 4, targetLayer: 'ground', hq20MaxCount: 38 },
  { kind: 'air_mine', name: '空中机雷', footprint: [1, 1], maxLevel: 3, targetLayer: 'air', hq20MaxCount: 7 },
];

export const WALL_TIERS: readonly WallTierSpec[] = [
  { level: 1, name: '沙包墙', hp: 10000, colorHex: '#C2A858' },
  { level: 2, name: '红砖墙', hp: 25000, colorHex: '#C44235' },
  { level: 3, name: '银铁墙', hp: 80000, colorHex: '#9EA7B0' },
  { level: 4, name: '金墙', hp: 200000, colorHex: '#EAB308' },
  { level: 5, name: '蓝晶墙', hp: 350000, colorHex: '#2563EB' },
  { level: 6, name: '黑砖墙', hp: 600000, colorHex: '#262930', provisional: true },
  { level: 7, name: '黑尖刺墙', hp: 650000, colorHex: '#181A1F', provisional: true },
  { level: 8, name: '火焰黑墙', hp: 900000, colorHex: '#991B1B', provisional: true },
];

/** 电网 Lv.0–4 宝石属性增幅与承伤减免 */
export const FENCE_GEM_AMPLIFICATION = [0, 0.4, 0.6, 0.8, 1.0] as const;
export const FENCE_DAMAGE_REDUCTION = [0, 0.1, 0.15, 0.2, 0.25] as const;

/** 原版防御塔残血降伤系数：随失血比例线性衰减，最低保留 50% 火力 */
export function towerDamagedFirepowerFactor(currentHp: number, maxHp: number): number {
  if (maxHp <= 0) return 0;
  const ratio = Math.max(0, Math.min(1, currentHp / maxHp));
  return 0.5 + 0.5 * ratio;
}
