export type BasicResourceType = 'brick' | 'screw' | 'crystal' | 'plastic';
export type ResourceCost = Record<BasicResourceType, number>;

export interface EconomyBuildingMeta {
  kind:
    | 'brick_factory'
    | 'screw_factory'
    | 'crystal_factory'
    | 'plastic_factory'
    | 'warehouse'
    | 'hq';
  name: string;
  enName: string;
  footprint: [number, number];
  /** 每新增 1 座所需的主基地等级数组；数组长度即该建筑最大建造数量 */
  countUnlockHqLevels: readonly number[];
  produces?: BasicResourceType;
  participatesInPlunder: 'own_resource' | 'all_four_resources';
  assetKey: string;
}

export interface ResourceFactoryLevelRow {
  level: number;
  requiredHq: number;
  perHour: number;
  capacity: number;
  buildTimeSec: number;
  /** 积木厂消耗螺丝；螺丝厂消耗积木；水晶/塑料厂按比例消耗积木+螺丝 */
  baseMirrorCost: number;
}

export interface WarehouseMilestoneRow {
  level: number;
  requiredHq: number;
  capacityPerResource: number;
  costBrick: number;
  costScrew: number;
}

export interface HqMilestoneRow {
  level: number;
  cost: ResourceCost;
}

export const ECONOMY_BUILDINGS: readonly EconomyBuildingMeta[] = [
  {
    kind: 'brick_factory',
    name: '积木工厂',
    enName: 'Brick Factory',
    footprint: [3, 3],
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    produces: 'brick',
    participatesInPlunder: 'own_resource',
    assetKey: 'res_blocks.png',
  },
  {
    kind: 'screw_factory',
    name: '螺丝工厂',
    enName: 'Screw Factory',
    footprint: [3, 3],
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    produces: 'screw',
    participatesInPlunder: 'own_resource',
    assetKey: 'res_screws.png',
  },
  {
    kind: 'crystal_factory',
    name: '水晶工厂',
    enName: 'Crystal Factory',
    footprint: [3, 3],
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    produces: 'crystal',
    participatesInPlunder: 'own_resource',
    assetKey: 'res_crystal.png',
  },
  {
    kind: 'plastic_factory',
    name: '塑料工厂',
    enName: 'Plastic Factory',
    footprint: [3, 3],
    countUnlockHqLevels: [1, 2, 4, 9, 12, 15],
    produces: 'plastic',
    participatesInPlunder: 'own_resource',
    assetKey: 'res_plastic.png',
  },
  {
    kind: 'warehouse',
    name: '资源仓库',
    enName: 'Warehouse / Silo',
    footprint: [3, 3],
    countUnlockHqLevels: [1, 3, 10, 12, 14],
    participatesInPlunder: 'all_four_resources',
    assetKey: 'def_silo.png',
  },
  {
    kind: 'hq',
    name: '主基地',
    enName: 'Headquarters',
    footprint: [4, 4],
    countUnlockHqLevels: [1],
    participatesInPlunder: 'all_four_resources',
    assetKey: 'def_hq.png',
  },
];

/** 四类基础资源工厂 Lv.1–20 关键节点基准（原版对称产能表） */
export const FACTORY_LEVEL_MILESTONES: readonly ResourceFactoryLevelRow[] = [
  { level: 1, requiredHq: 1, perHour: 720, capacity: 720, buildTimeSec: 5, baseMirrorCost: 720 },
  { level: 2, requiredHq: 1, perHour: 1188, capacity: 1848, buildTimeSec: 60, baseMirrorCost: 2520 },
  { level: 3, requiredHq: 2, perHour: 1836, capacity: 4358, buildTimeSec: 300, baseMirrorCost: 6544 },
  { level: 5, requiredHq: 3, perHour: 3708, capacity: 16796, buildTimeSec: 2400, baseMirrorCost: 27555 },
  { level: 8, requiredHq: 4, perHour: 7488, capacity: 66244, buildTimeSec: 28800, baseMirrorCost: 118522 },
  { level: 10, requiredHq: 5, perHour: 10440, capacity: 126219, buildTimeSec: 54000, baseMirrorCost: 247628 },
  { level: 12, requiredHq: 7, perHour: 13572, capacity: 208104, buildTimeSec: 75600, baseMirrorCost: 445259 },
  { level: 15, requiredHq: 10, perHour: 18216, capacity: 359686, buildTimeSec: 172800, baseMirrorCost: 852078 },
  { level: 18, requiredHq: 13, perHour: 22320, capacity: 511599, buildTimeSec: 259200, baseMirrorCost: 1368382 },
  { level: 20, requiredHq: 15, perHour: 24480, capacity: 586998, buildTimeSec: 345600, baseMirrorCost: 1763198 },
];

/** 资源仓库 Lv.1–20 关键节点基准（每项基础资源独立共享此容量） */
export const WAREHOUSE_MILESTONES: readonly WarehouseMilestoneRow[] = [
  { level: 1, requiredHq: 1, capacityPerResource: 8000, costBrick: 2890, costScrew: 2601 },
  { level: 2, requiredHq: 1, capacityPerResource: 12656, costBrick: 4724, costScrew: 4252 },
  { level: 3, requiredHq: 2, capacityPerResource: 19796, costBrick: 7722, costScrew: 6950 },
  { level: 5, requiredHq: 3, capacityPerResource: 46790, costBrick: 21428, costScrew: 19285 },
  { level: 10, requiredHq: 6, capacityPerResource: 326999, costBrick: 198933, costScrew: 179040 },
  { level: 15, requiredHq: 11, capacityPerResource: 1684349, costBrick: 1452000, costScrew: 1306800 },
  { level: 20, requiredHq: 16, capacityPerResource: 6303976, costBrick: 6456361, costScrew: 5810725 },
];

/** 主基地 Lv.2–20 经典升级造价（不含石油） */
export const HQ_MILESTONES: readonly HqMilestoneRow[] = [
  { level: 2, cost: { brick: 5000, screw: 5000, crystal: 3000, plastic: 0 } },
  { level: 3, cost: { brick: 7500, screw: 7500, crystal: 4500, plastic: 0 } },
  { level: 5, cost: { brick: 60000, screw: 60000, crystal: 36000, plastic: 0 } },
  { level: 10, cost: { brick: 2800000, screw: 2800000, crystal: 1680000, plastic: 0 } },
  { level: 12, cost: { brick: 6000000, screw: 6000000, crystal: 3600000, plastic: 0 } },
  { level: 15, cost: { brick: 18000000, screw: 18000000, crystal: 10000000, plastic: 0 } },
  { level: 20, cost: { brick: 30800000, screw: 30800000, crystal: 26400000, plastic: 0 } },
];

export function maxEconomyBuildingCount(
  kind: EconomyBuildingMeta['kind'],
  hqLevel: number,
): number {
  const meta = ECONOMY_BUILDINGS.find((b) => b.kind === kind);
  if (!meta) return 0;
  return meta.countUnlockHqLevels.filter((req) => hqLevel >= req).length;
}
