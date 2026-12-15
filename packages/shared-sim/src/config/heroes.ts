/**
 * 《玩具战争》(Toy Attack) — 英雄系统共享仿真配置
 * 数据源：百度百科《玩具战争》词条 + wikiwiki.jp/robowars + 巴哈姆特考据表
 * 范围：英雄大厅 (Lv.1–6)、6 位经典英雄 (Lv.1–9)、三大喂养配方、指挥四维、法力值与通用技能
 */

export type HeroId = 'kong' | 'dark' | 'hawk' | 'iron' | 'sky' | 'detector';
export type HeroMode = 'sortie' | 'command' | 'rest';
export type HeroSkillQuality = 'normal' | 'good' | 'excellent';
export type HeroSkillStat = 'attack' | 'hp' | 'defense' | 'speed';

export interface HeroLevelStats {
  level: number;
  hp: number;
  defense: number;
  attack: number;
  speed: number;
}

export interface HeroFeedStep {
  fromLevel: number;
  toLevel: number;
  feedsRequired: number;
  /** [soldierId, count] per single feed */
  troopsPerFeed: Array<[string, number]>;
}

export interface HeroCommandProfile {
  /** Base Lv.1 [attack(丈夫), evasion(强韧), crit(幸运), hp(耐久)] */
  base: [number, number, number, number];
  /** Per-level linear step [attack, evasion, crit, hp] */
  step: [number, number, number, number];
  /** Affinity Lv.1 row (+50 per hero level to Lv.9) */
  affinityLv1: [number, number, number, number];
}

export interface HeroDefinition {
  id: HeroId;
  name: string;
  title: string;
  layer: 'ground' | 'air';
  rangeCells: number;
  attackIntervalSec: number;
  targetPreference: 'any' | 'defense' | 'resource' | 'troop_chain';
  resourceDamageMult?: number;
  mineDamageReduction?: number;
  stealthWhileMoving?: boolean;
  maxChainTargets?: number;
  supportAuraPercent?: number;
  feedingLineage: 'tank' | 'striker' | 'flier';
  levels: HeroLevelStats[];
  command: HeroCommandProfile;
}

export const HERO_HALL_CONFIG = {
  id: 'heroHall',
  name: '英雄大厅',
  unlockHqLevel: 6,
  maxLevel: 6,
  lv1Cost: { bricks: 500_000, screws: 500_000, crystals: 500_000, plastics: 0 },
  lv1BuildTimeSec: 86_400, // 1 day
  maxAdoptedByLevel: [0, 1, 2, 3, 4, 5, 6] as const,
  maxSortieHeroes: 1,
  maxCommandHeroes: 5, // JP max 5; CN 2014 opened 3
  commandSlotsByHq: [
    { hq: 6, slots: 1 },
    { hq: 12, slots: 2 },
    { hq: 18, slots: 3 },
  ] as const,
} as const;

export const HERO_RECOVERY_AND_MANA = {
  fullHealSeconds: 4_000, // ~66.7 min full heal
  instantHealGoldPerPercent: 1,
  manaCostAttack: 80,
  manaCostDefense: 15,
  normalFeedCooldownMs: 24 * 3_600_000,
  goldFeedDailyLimitPerHero: 1,
  skillSlotsPerHero: 3,
  thirdSkillSlotUnlockHeroLevel: 6,
} as const;

const lv = (
  level: number,
  attack: number,
  hp: number,
  defense: number,
  speed: number,
): HeroLevelStats => ({ level, hp, defense, attack, speed });

export const HERO_DEFINITIONS: Record<HeroId, HeroDefinition> = {
  kong: {
    id: 'kong',
    name: '金刚',
    title: 'RM-154D 重装勇士',
    layer: 'ground',
    rangeCells: 0.52,
    attackIntervalSec: 0.68,
    targetPreference: 'any',
    feedingLineage: 'tank',
    levels: [
      lv(1, 6_000, 300_000, 120_600, 1_000),
      lv(2, 7_000, 350_000, 140_700, 1_100),
      lv(3, 8_000, 400_000, 160_800, 1_200),
      lv(4, 10_000, 500_000, 201_000, 1_300),
      lv(5, 12_000, 600_000, 241_200, 1_400),
      lv(6, 14_000, 700_000, 281_400, 1_500),
      lv(7, 16_000, 800_000, 321_600, 1_600),
      lv(8, 18_000, 900_000, 361_800, 1_700),
      lv(9, 20_000, 1_000_000, 402_000, 1_800),
    ],
    command: { base: [62, 105, 41, 105], step: [2, 5, 1.5, 5], affinityLv1: [200, 500, 400, 350] },
  },
  dark: {
    id: 'dark',
    name: '黑骑士',
    title: '毁灭之光',
    layer: 'ground',
    rangeCells: 0.52,
    attackIntervalSec: 0.34,
    targetPreference: 'any',
    resourceDamageMult: 1.2,
    feedingLineage: 'striker',
    levels: [
      lv(1, 15_000, 105_000, 15_000, 1_600),
      lv(2, 17_500, 122_500, 17_500, 1_700),
      lv(3, 20_000, 140_000, 20_000, 1_800),
      lv(4, 25_000, 175_000, 25_000, 1_900),
      lv(5, 30_000, 210_000, 30_000, 2_000),
      lv(6, 35_000, 245_000, 35_000, 2_100),
      lv(7, 40_000, 280_000, 40_000, 2_200),
      lv(8, 45_000, 315_000, 45_000, 2_300),
      lv(9, 50_000, 350_000, 50_000, 2_400),
    ],
    command: { base: [105, 73, 62, 73], step: [5, 3, 2.5, 3], affinityLv1: [500, 200, 400, 350] },
  },
  hawk: {
    id: 'hawk',
    name: '小飞侠',
    title: '太空神话守卫者',
    layer: 'air',
    rangeCells: 4.5,
    attackIntervalSec: 1 / 3,
    targetPreference: 'any',
    supportAuraPercent: 0.1, // 10% of (150 + 50 * lv) added to nearby allies' defense & speed
    feedingLineage: 'flier',
    levels: [
      lv(1, 280, 64_800, 7_320, 1_200),
      lv(2, 320, 75_600, 8_540, 1_300),
      lv(3, 360, 86_400, 9_760, 1_400),
      lv(4, 400, 108_000, 12_200, 1_500),
      lv(5, 440, 129_600, 14_640, 1_600),
      lv(6, 500, 151_200, 17_080, 1_700),
      lv(7, 570, 172_800, 19_520, 1_800),
      lv(8, 640, 194_400, 21_960, 1_900),
      lv(9, 720, 216_000, 24_400, 2_000),
    ],
    command: { base: [41, 105, 105, 62], step: [1, 5, 5, 2], affinityLv1: [300, 300, 550, 300] },
  },
  iron: {
    id: 'iron',
    name: '铁皮',
    title: '钢合金冲锋军',
    layer: 'ground',
    rangeCells: 0.52,
    attackIntervalSec: 0.68,
    targetPreference: 'defense',
    mineDamageReduction: 0.5, // provisional tuning baseline
    feedingLineage: 'tank',
    levels: [
      lv(1, 3_000, 240_000, 90_000, 800),
      lv(2, 3_500, 280_000, 105_000, 900),
      lv(3, 4_000, 320_000, 120_000, 1_000),
      lv(4, 5_000, 400_000, 150_000, 1_100),
      lv(5, 6_000, 480_000, 180_000, 1_200),
      lv(6, 7_000, 560_000, 210_000, 1_300),
      lv(7, 8_000, 640_000, 240_000, 1_400),
      lv(8, 9_000, 720_000, 270_000, 1_500),
      lv(9, 10_000, 800_000, 300_000, 1_600),
    ],
    command: { base: [72, 105, 51, 105], step: [2, 5, 1.5, 5], affinityLv1: [200, 550, 400, 400] },
  },
  sky: {
    id: 'sky',
    name: '天行号',
    title: '生化光波战舰',
    layer: 'air',
    rangeCells: 4.5,
    attackIntervalSec: 1.2,
    targetPreference: 'troop_chain',
    maxChainTargets: 3,
    feedingLineage: 'striker',
    levels: [
      lv(1, 7_500, 75_000, 15_000, 1_200),
      lv(2, 8_750, 87_500, 17_500, 1_300),
      lv(3, 10_000, 100_000, 20_000, 1_400),
      lv(4, 12_500, 125_000, 25_000, 1_500),
      lv(5, 15_000, 150_000, 30_000, 1_600),
      lv(6, 17_500, 175_000, 35_000, 1_700),
      lv(7, 20_000, 200_000, 40_000, 1_800),
      lv(8, 22_500, 225_000, 45_000, 1_900),
      lv(9, 25_000, 250_000, 50_000, 2_000),
    ],
    command: { base: [105, 83, 83, 62], step: [5, 3, 3, 2], affinityLv1: [550, 200, 400, 400] },
  },
  detector: {
    id: 'detector',
    name: '探测器',
    title: '隐形资源掠夺者',
    layer: 'ground',
    rangeCells: 0.52,
    attackIntervalSec: 0.68,
    targetPreference: 'resource',
    resourceDamageMult: 3.0,
    stealthWhileMoving: true,
    feedingLineage: 'flier',
    levels: [
      lv(1, 12_000, 60_000, 10_000, 1_700),
      lv(2, 14_000, 70_000, 17_500, 1_800),
      lv(3, 16_000, 80_000, 20_000, 1_900),
      lv(4, 20_000, 100_000, 25_000, 2_000),
      lv(5, 24_000, 120_000, 30_000, 2_100),
      lv(6, 28_000, 140_000, 35_000, 2_200),
      lv(7, 32_000, 160_000, 40_000, 2_300),
      lv(8, 36_000, 180_000, 45_000, 2_400), // interpolated
      lv(9, 40_000, 200_000, 50_000, 2_500),
    ],
    command: { base: [41, 105, 105, 62], step: [1, 5, 5, 2], affinityLv1: [300, 300, 550, 300] },
  },
};

export const HERO_FEEDING_TABLES: Record<'tank' | 'striker' | 'flier', HeroFeedStep[]> = {
  tank: [
    { fromLevel: 1, toLevel: 2, feedsRequired: 3, troopsPerFeed: [['giantShield', 15]] },
    { fromLevel: 2, toLevel: 3, feedsRequired: 6, troopsPerFeed: [['giantShield', 10], ['heavyFire', 5]] },
    { fromLevel: 3, toLevel: 4, feedsRequired: 9, troopsPerFeed: [['heavyFire', 20]] },
    { fromLevel: 4, toLevel: 5, feedsRequired: 12, troopsPerFeed: [['heavyFire', 10], ['demon', 10]] },
    { fromLevel: 5, toLevel: 6, feedsRequired: 15, troopsPerFeed: [['demon', 20]] },
    { fromLevel: 6, toLevel: 7, feedsRequired: 1, troopsPerFeed: [['demon', 20]] },
    { fromLevel: 7, toLevel: 8, feedsRequired: 1, troopsPerFeed: [['demon', 20]] },
    { fromLevel: 8, toLevel: 9, feedsRequired: 1, troopsPerFeed: [['demon', 20]] },
  ],
  striker: [
    { fromLevel: 1, toLevel: 2, feedsRequired: 3, troopsPerFeed: [['zealot', 30]] },
    { fromLevel: 2, toLevel: 3, feedsRequired: 6, troopsPerFeed: [['zealot', 20], ['cyclops', 15]] },
    { fromLevel: 3, toLevel: 4, feedsRequired: 9, troopsPerFeed: [['ironMan', 50]] },
    { fromLevel: 4, toLevel: 5, feedsRequired: 12, troopsPerFeed: [['hulk', 10], ['ironMan', 10]] },
    { fromLevel: 5, toLevel: 6, feedsRequired: 15, troopsPerFeed: [['hulk', 30]] },
    { fromLevel: 6, toLevel: 7, feedsRequired: 1, troopsPerFeed: [['hulk', 30]] },
    { fromLevel: 7, toLevel: 8, feedsRequired: 1, troopsPerFeed: [['hulk', 30]] },
    { fromLevel: 8, toLevel: 9, feedsRequired: 1, troopsPerFeed: [['hulk', 30]] },
  ],
  flier: [
    { fromLevel: 1, toLevel: 2, feedsRequired: 3, troopsPerFeed: [['beetle', 20]] },
    { fromLevel: 2, toLevel: 3, feedsRequired: 6, troopsPerFeed: [['beetle', 20], ['spider', 2]] },
    { fromLevel: 3, toLevel: 4, feedsRequired: 9, troopsPerFeed: [['beetle', 40], ['spider', 5]] },
    { fromLevel: 4, toLevel: 5, feedsRequired: 12, troopsPerFeed: [['beetle', 30], ['spider', 10]] },
    { fromLevel: 5, toLevel: 6, feedsRequired: 15, troopsPerFeed: [['spider', 20]] },
    { fromLevel: 6, toLevel: 7, feedsRequired: 1, troopsPerFeed: [['spider', 20]] },
    { fromLevel: 7, toLevel: 8, feedsRequired: 1, troopsPerFeed: [['spider', 20]] },
    { fromLevel: 8, toLevel: 9, feedsRequired: 1, troopsPerFeed: [['spider', 20]] },
  ],
};

export const HERO_SKILL_SYSTEM = {
  maxLevel: { normal: 6, good: 7, excellent: 8 } as Record<HeroSkillQuality, number>,
  absorbExp: { normal: 10, good: 20, excellent: 30 } as Record<HeroSkillQuality, number>,
  qualityMultiplier: { normal: 2 / 3, good: 1, excellent: 1.5 } as Record<HeroSkillQuality, number>,
  lv1GoodPercent: { attack: 5, hp: 9, defense: 9, speed: 3.5 } as Record<HeroSkillStat, number>,
  expToNextLevel: {
    normal: [100, 250, 450, 700, 1_000],
    good: [200, 300, 450, 650, 900, 1_200],
    excellent: [400, 550, 750, 1_000, 1_300, 1_650, 2_000],
  } as Record<HeroSkillQuality, number[]>,
  explore: {
    common: { bricks: 500_000, screws: 500_000, gold: 0, freeCooldownMs: 24 * 3_600_000 },
    elite: { bricks: 0, screws: 0, gold: 200, freeCooldownMs: 72 * 3_600_000 },
  },
} as const;

export function getHawkSupportAttribute(level: number): number {
  const clamped = Math.max(1, Math.min(9, Math.floor(level)));
  return 150 + 50 * clamped;
}
