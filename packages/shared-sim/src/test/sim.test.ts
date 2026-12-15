import assert from 'assert';
import {
  BattleSimulation,
  verifyBattleReplay,
  createStarterBase,
  createNpcBase,
  collectAllResources,
  placeBuilding,
  upgradeBuilding,
  trainUnits,
  adoptHero,
  setHeroMode,
  towerDamagedFirepowerFactor,
  getMaxBuildingCount,
} from '../index';

console.log('Running @toy-attack/shared-sim unit tests...');

// 1. Economy & production
const now = 1_700_000_000_000;
const base = createStarterBase('p1', '测试指挥官', now);
const beforeBrick = base.resources.brick;
const collected = collectAllResources(base, now + 3_600_000); // +1 hour
assert(collected.brick > 0, 'Should collect produced bricks');
assert(base.resources.brick > beforeBrick, 'Wallet should increase after collection');

// 2. Placement & HQ build limits
const buildOk = placeBuilding(base, 'gun', 10, 10, now + 3_600_000);
assert(buildOk.ok, `Expected gun tower placement to succeed, got: ${buildOk.reason}`);
const overlapFail = placeBuilding(base, 'cannon', 10, 10, now + 3_600_000);
assert(!overlapFail.ok, 'Overlapping placement must be rejected');
assert.strictEqual(getMaxBuildingCount('mortar', 15), 0, 'Mortar unlocks at HQ 16');
assert.strictEqual(getMaxBuildingCount('mortar', 16), 1, 'Mortar unlocks at HQ 16');

// 3. Upgrade & Troop training
const upRes = upgradeBuilding(base, 'hq_1', now + 3_600_000);
assert(upRes.ok && upRes.building?.level === 3, 'HQ upgrade to Lv.3 should succeed');
const trainRes = trainUnits(base, 'kuangre', 5, now + 3_600_000);
assert(trainRes.ok, `Expected training to succeed, got: ${trainRes.reason}`);

// 4. Hero adoption (HQ 6 + Hero Hall)
base.buildings.find((b) => b.kind === 'hq')!.level = 6;
base.resources = { brick: 900_000, screw: 900_000, crystal: 900_000, plastic: 900_000 };
const hallRes = placeBuilding(base, 'hero_hall', 6, 6, now + 3_600_000);
assert(hallRes.ok, `Hero hall build failed: ${hallRes.reason}`);
const adoptRes = adoptHero(base, 'iron', now + 3_600_000);
assert(adoptRes.ok && base.heroes.iron?.mode === 'sortie', 'First adopted hero should default to sortie');
assert(setHeroMode(base, 'iron', 'command').ok);

// 5. Damaged tower firepower decay formula
assert.strictEqual(towerDamagedFirepowerFactor(100, 100), 1);
assert.strictEqual(towerDamagedFirepowerFactor(50, 100), 0.75);
assert.strictEqual(towerDamagedFirepowerFactor(0, 100), 0.5);

// 6. Deterministic battle replay parity + bunker 50% sealing
const npc = createNpcBase(1, now);
const replayInput = {
  seed: 20261214,
  defenderBase: npc,
  attackerId: 'p1',
  attackerName: '测试指挥官',
  attackerTroops: { kuangre: 20, judun: 6, duyan: 10 },
  attackerHero: { id: 'iron' as const, level: 3, hp: 320_000 },
  commands: [
    { tick: 1, kind: 'hero' as const, entityId: 'iron', x: 18, y: 36 },
    ...Array.from({ length: 12 }, (_, i) => ({
      tick: 5 + i * 2,
      kind: 'unit' as const,
      entityId: i % 3 === 0 ? 'judun' : 'kuangre',
      x: 15 + (i % 6),
      y: 36,
    })),
    ...Array.from({ length: 8 }, (_, i) => ({
      tick: 30 + i * 2,
      kind: 'unit' as const,
      entityId: 'duyan',
      x: 16 + (i % 5),
      y: 37,
    })),
  ],
  maxTicks: 2_400,
};

const run1 = verifyBattleReplay(replayInput);
const run2 = verifyBattleReplay(replayInput);
assert.deepStrictEqual(run1, run2, 'Deterministic replay must be byte-identical across runs!');
assert(run1.destructionPct > 0, `Expected battle destruction > 0%, got ${run1.destructionPct}%`);

// Verify bunker 50% sealing directly
const npc2 = createNpcBase(2, now);
const simBunker = new BattleSimulation({
  seed: 42,
  defenderBase: npc2,
  attackerId: 'p1',
  attackerName: '测试指挥官',
  attackerTroops: {},
  commands: [],
});
const bunker = simBunker.buildings.find((b) => b.kind === 'bunker')!;
bunker.hp = Math.floor(bunker.maxHp * 0.4);
simBunker.step();
assert.strictEqual(bunker.sealed, true, 'Bunker below 50% HP must seal garrison!');

console.log(`ALL shared-sim TESTS PASSED! (Sample raid: ${run1.destructionPct}% destruction, HQ destroyed=${run1.hqDestroyed}, loot=${JSON.stringify(run1.loot)})`);
