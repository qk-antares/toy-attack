import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { WebSocket } from 'ws';
import { createGameServer } from '../app';

async function run() {
  console.log('Starting multiplayer E2E server + WebSocket integration test...');
  const tmpFile = path.join(os.tmpdir(), `toy-attack-e2e-${Date.now()}.json`);
  const { server } = createGameServer(tmpFile);

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

  const post = async (p: string, body: unknown, token?: string) => {
    const res = await fetch(`${baseUrl}${p}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    });
    return res.json() as Promise<any>;
  };

  const get = async (p: string, token?: string) => {
    const res = await fetch(`${baseUrl}${p}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    return res.json() as Promise<any>;
  };

  // 1. Register two real players: Alice and Bob
  const aliceReg = await post('/api/auth/register', { username: 'Alice_Cmd', password: 'secret123' });
  const bobReg = await post('/api/auth/register', { username: 'Bob_Defense', password: 'secret123' });
  assert(aliceReg.ok && aliceReg.token, 'Alice register failed');
  assert(bobReg.ok && bobReg.token, 'Bob register failed');

  // 2. Connect both players to WebSocket & verify live chat + raid alert
  const bobEvents: any[] = [];
  const wsAlice = new WebSocket(`${wsUrl}?token=${aliceReg.token}`);
  const wsBob = new WebSocket(`${wsUrl}?token=${bobReg.token}`);

  await Promise.all([
    new Promise<void>((r) => wsAlice.once('open', () => r())),
    new Promise<void>((r) => wsBob.once('open', () => r())),
  ]);
  wsBob.on('message', (d) => bobEvents.push(JSON.parse(d.toString())));

  wsAlice.send(JSON.stringify({ type: 'chat', text: '准备突袭 Bob 的基地！' }));
  await new Promise((r) => setTimeout(r, 120));
  assert(
    bobEvents.some((e) => e.type === 'chat' && e.message?.text === '准备突袭 Bob 的基地！'),
    'Bob must receive Alice world chat in real time over WebSocket',
  );

  // 3. Alice builds a Gun Tower & trains troops
  const buildRes = await post('/api/base/build', { kind: 'gun', x: 8, y: 8 }, aliceReg.token);
  assert(buildRes.ok, `Alice build failed: ${buildRes.reason}`);
  const trainRes = await post('/api/barracks/train', { unitId: 'kuangre', count: 10 }, aliceReg.token);
  assert(trainRes.ok, `Alice train failed: ${trainRes.reason}`);

  // 4. Alice queries Battlefield targets and sees Bob (online=true) + 3 NPCs
  const bf = await get('/api/battlefield/targets', aliceReg.token);
  assert(bf.ok && bf.targets.length >= 4, 'Should list Bob + 3 NPCs');
  const bobTarget = bf.targets.find((t: any) => t.commanderName === 'Bob_Defense');
  assert(bobTarget && bobTarget.online === true, 'Bob must appear online on Battlefield');

  // 5. Alice scouts Bob and executes an authoritative PVP raid
  const scout = await get(`/api/battlefield/scout/${bobTarget.playerId}`, aliceReg.token);
  assert(scout.ok && scout.seed > 0, 'Scout failed');

  const commands = [
    ...Array.from({ length: 18 }, (_, i) => ({
      tick: 2 + i * 2,
      kind: 'unit',
      entityId: 'kuangre',
      x: 15 + (i % 6),
      y: 36,
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      tick: 10 + i * 3,
      kind: 'unit',
      entityId: 'judun',
      x: 16 + (i % 4),
      y: 36,
    })),
    ...Array.from({ length: 8 }, (_, i) => ({
      tick: 25 + i * 2,
      kind: 'unit',
      entityId: 'duyan',
      x: 16 + (i % 5),
      y: 37,
    })),
  ];

  const raid = await post(
    '/api/battle/resolve',
    { targetId: bobTarget.playerId, seed: scout.seed, commands },
    aliceReg.token,
  );
  assert(raid.ok && raid.result.destructionPct > 0, `PVP raid failed or 0% destruction: ${JSON.stringify(raid)}`);

  await new Promise((r) => setTimeout(r, 120));
  assert(
    bobEvents.some((e) => e.type === 'raid_alert' && e.log?.attackerName === 'Alice_Cmd'),
    'Bob must receive real-time WebSocket raid_alert push',
  );

  wsAlice.close();
  wsBob.close();
  await new Promise<void>((r) => server.close(() => r()));
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);

  console.log(
    `ALL MULTIPLAYER E2E TESTS PASSED! (Alice raided Bob: ${raid.result.destructionPct}% destruction, HQ destroyed=${raid.result.hqDestroyed}, loot=${JSON.stringify(raid.result.loot)})`,
  );
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
