export type TargetPreference = 'all' | 'defense' | 'resource' | 'wall' | 'ally_heal';
export type UnitArchetype = 'humanoid' | 'biped_mech' | 'vehicle' | 'air_mech';

export interface RegularUnitSpec {
  id: string;
  name: string;
  unlockHqLevel: number;
  researchCrystal: number;
  population: number;
  plasticCostLv1: number;
  movement: {
    isAir: boolean;
    speed: number;
  };
  combat: {
    targetPreference: TargetPreference;
    reachCells: number;
    attackIntervalSec: number;
    splashRadiusCells?: number;
    isSuicide?: boolean;
    isHealer?: boolean;
  };
  baseStatsLv1: {
    hp: number;
    attack: number;
    defense: number;
    healing?: number;
  };
  art: {
    archetype: UnitArchetype;
    primaryColorHex: string;
    frameSizePx: 64 | 96 | 128;
    anchor: [number, number];
    atlasKey: string;
    cardPortraitKey: string;
  };
}

/**
 * 常规 13 士兵基础配置（不含特种兵/石油兵）
 * 攻击/治疗倾向对齐百度百科《玩具战争》词条，Lv.1 面板参考原版 Wiki 考据基准。
 */
export const REGULAR_UNITS: readonly RegularUnitSpec[] = [
  {
    id: 'kuangre',
    name: '狂热',
    unlockHqLevel: 1,
    researchCrystal: 0,
    population: 10,
    plasticCostLv1: 15,
    movement: { isAir: false, speed: 1150 },
    combat: { targetPreference: 'all', reachCells: 0.52, attackIntervalSec: 0.68 },
    baseStatsLv1: { hp: 1900, attack: 600, defense: 100 },
    art: {
      archetype: 'humanoid',
      primaryColorHex: '#D92B2B',
      frameSizePx: 64,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_kuangre',
      cardPortraitKey: '01_kuangre.png',
    },
  },
  {
    id: 'judun',
    name: '巨盾',
    unlockHqLevel: 1,
    researchCrystal: 10000,
    population: 10,
    plasticCostLv1: 24,
    movement: { isAir: false, speed: 1300 },
    combat: { targetPreference: 'defense', reachCells: 0.52, attackIntervalSec: 0.68 },
    baseStatsLv1: { hp: 8500, attack: 150, defense: 1500 },
    art: {
      archetype: 'biped_mech',
      primaryColorHex: '#6F913A',
      frameSizePx: 96,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_judun',
      cardPortraitKey: '02_judun.png',
    },
  },
  {
    id: 'jiake',
    name: '甲壳虫',
    unlockHqLevel: 2,
    researchCrystal: 20000,
    population: 15,
    plasticCostLv1: 19,
    movement: { isAir: false, speed: 2200 },
    combat: { targetPreference: 'resource', reachCells: 0.52, attackIntervalSec: 0.68 },
    baseStatsLv1: { hp: 1425, attack: 150, defense: 75 },
    art: {
      archetype: 'vehicle',
      primaryColorHex: '#8D59C4',
      frameSizePx: 64,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_jiake',
      cardPortraitKey: '03_jiake.png',
    },
  },
  {
    id: 'duyan',
    name: '独眼巨人',
    unlockHqLevel: 3,
    researchCrystal: 40000,
    population: 20,
    plasticCostLv1: 30,
    movement: { isAir: false, speed: 1250 },
    combat: { targetPreference: 'all', reachCells: 2.5, attackIntervalSec: 0.85 },
    baseStatsLv1: { hp: 1900, attack: 3000, defense: 100 },
    art: {
      archetype: 'biped_mech',
      primaryColorHex: '#E85D22',
      frameSizePx: 96,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_duyan',
      cardPortraitKey: '04_duyan.png',
    },
  },
  {
    id: 'baolie',
    name: '爆裂',
    unlockHqLevel: 3,
    researchCrystal: 80000,
    population: 60,
    plasticCostLv1: 45,
    movement: { isAir: false, speed: 2000 },
    combat: {
      targetPreference: 'wall',
      reachCells: 0.52,
      attackIntervalSec: 0.5,
      splashRadiusCells: 1.2,
      isSuicide: true,
    },
    baseStatsLv1: { hp: 5820, attack: 40000, defense: 180 },
    art: {
      archetype: 'vehicle',
      primaryColorHex: '#8E97A0',
      frameSizePx: 96,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_baolie',
      cardPortraitKey: '05_baolie.png',
    },
  },
  {
    id: 'zhonghuoli',
    name: '重火力',
    unlockHqLevel: 4,
    researchCrystal: 200000,
    population: 20,
    plasticCostLv1: 36,
    movement: { isAir: false, speed: 1150 },
    combat: { targetPreference: 'defense', reachCells: 0.6, attackIntervalSec: 0.75 },
    baseStatsLv1: { hp: 17600, attack: 500, defense: 2400 },
    art: {
      archetype: 'biped_mech',
      primaryColorHex: '#F2B81B',
      frameSizePx: 128,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_zhonghuoli',
      cardPortraitKey: '06_zhonghuoli.png',
    },
  },
  {
    id: 'gangtiexia',
    name: '钢铁侠',
    unlockHqLevel: 5,
    researchCrystal: 400000,
    population: 20,
    plasticCostLv1: 40,
    movement: { isAir: false, speed: 1000 },
    combat: { targetPreference: 'all', reachCells: 0.6, attackIntervalSec: 0.75 },
    baseStatsLv1: { hp: 4750, attack: 2000, defense: 250 },
    art: {
      archetype: 'biped_mech',
      primaryColorHex: '#2A76C7',
      frameSizePx: 96,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_gangtiexia',
      cardPortraitKey: '07_gangtiexia.png',
    },
  },
  {
    id: 'lvjuren',
    name: '绿巨人',
    unlockHqLevel: 6,
    researchCrystal: 800000,
    population: 30,
    plasticCostLv1: 45,
    movement: { isAir: false, speed: 1100 },
    combat: { targetPreference: 'all', reachCells: 3.5, attackIntervalSec: 1.0 },
    baseStatsLv1: { hp: 3760, attack: 6000, defense: 240 },
    art: {
      archetype: 'vehicle',
      primaryColorHex: '#2D8B6F',
      frameSizePx: 128,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_lvjuren',
      cardPortraitKey: '08_lvjuren.png',
    },
  },
  {
    id: 'zhizhu',
    name: '蜘蛛',
    unlockHqLevel: 7,
    researchCrystal: 1500000,
    population: 30,
    plasticCostLv1: 35,
    movement: { isAir: false, speed: 2000 },
    combat: { targetPreference: 'resource', reachCells: 0.52, attackIntervalSec: 0.68 },
    baseStatsLv1: { hp: 5700, attack: 1500, defense: 300 },
    art: {
      archetype: 'vehicle',
      primaryColorHex: '#C9DDF2',
      frameSizePx: 96,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_zhizhu',
      cardPortraitKey: '09_zhizhu.png',
    },
  },
  {
    id: 'emo',
    name: '恶魔',
    unlockHqLevel: 9,
    researchCrystal: 3000000,
    population: 40,
    plasticCostLv1: 60,
    movement: { isAir: false, speed: 1000 },
    combat: { targetPreference: 'defense', reachCells: 0.6, attackIntervalSec: 0.8 },
    baseStatsLv1: { hp: 34000, attack: 1000, defense: 6000 },
    art: {
      archetype: 'humanoid',
      primaryColorHex: '#23272E',
      frameSizePx: 128,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_emo',
      cardPortraitKey: '10_emo.png',
    },
  },
  {
    id: 'lieren',
    name: '猎人',
    unlockHqLevel: 10,
    researchCrystal: 5000000,
    population: 60,
    plasticCostLv1: 70,
    movement: { isAir: false, speed: 900 },
    combat: { targetPreference: 'defense', reachCells: 0.6, attackIntervalSec: 0.9 },
    baseStatsLv1: { hp: 6800, attack: 10000, defense: 1200 },
    art: {
      archetype: 'humanoid',
      primaryColorHex: '#7A2B68',
      frameSizePx: 128,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_lieren',
      cardPortraitKey: '11_lieren.png',
    },
  },
  {
    id: 'qingwu',
    name: '轻舞飞扬',
    unlockHqLevel: 12,
    researchCrystal: 7500000,
    population: 200,
    plasticCostLv1: 90,
    movement: { isAir: true, speed: 745 },
    combat: {
      targetPreference: 'ally_heal',
      reachCells: 4.5,
      attackIntervalSec: 1.0,
      isHealer: true,
    },
    baseStatsLv1: { hp: 4731, attack: 0, defense: 244, healing: 1450 },
    art: {
      archetype: 'air_mech',
      primaryColorHex: '#F8FAFC',
      frameSizePx: 128,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_qingwu',
      cardPortraitKey: '12_qingwu.png',
    },
  },
  {
    id: 'kongjun',
    name: '空军一号',
    unlockHqLevel: 12,
    researchCrystal: 10000000,
    population: 70,
    plasticCostLv1: 55,
    movement: { isAir: true, speed: 1800 },
    combat: { targetPreference: 'all', reachCells: 4.5, attackIntervalSec: 0.85 },
    baseStatsLv1: { hp: 5000, attack: 1000, defense: 500 },
    art: {
      archetype: 'air_mech',
      primaryColorHex: '#F5C81D',
      frameSizePx: 128,
      anchor: [0.5, 0.78],
      atlasKey: 'unit_kongjun',
      cardPortraitKey: '13_kongjun.png',
    },
  },
];
