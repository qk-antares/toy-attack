import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import cors from 'cors';
import express, { type Request, type Response, type NextFunction } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  RESOURCE_KEYS,
  addResourcesClamped,
  adoptHero,
  collectAllResources,
  feedHero,
  getHousingCapacity,
  getHqLevel,
  getStorageCapacity,
  getUsedPopulation,
  moveBuilding,
  placeBuilding,
  setHeroMode,
  trainUnits,
  upgradeBuilding,
  verifyBattleReplay,
  type BattleDeployCommand,
  type BattleLogEntry,
  type BuildingKind,
  type HeroId,
  type HeroMode,
  type PlayerBaseState,
} from '@toy-attack/shared-sim';
import { WorldStore, type ChatMessage } from './store';

interface AuthedRequest extends Request {
  playerId?: string;
}

interface WsClientMeta {
  ws: WebSocket;
  playerId: string;
  commanderName: string;
}

export function createGameServer(dataFile: string) {
  const store = new WorldStore(dataFile);
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });
  const onlineClients = new Map<WebSocket, WsClientMeta>();

  const broadcast = (payload: unknown) => {
    const raw = JSON.stringify(payload);
    for (const ws of onlineClients.keys()) {
      if (ws.readyState === WebSocket.OPEN) ws.send(raw);
    }
  };

  const sendToPlayer = (playerId: string, payload: unknown) => {
    const raw = JSON.stringify(payload);
    for (const meta of onlineClients.values()) {
      if (meta.playerId === playerId && meta.ws.readyState === WebSocket.OPEN) {
        meta.ws.send(raw);
      }
    }
  };

  const getOnlinePlayerIds = (): Set<string> => {
    const set = new Set<string>();
    for (const meta of onlineClients.values()) set.add(meta.playerId);
    return set;
  };

  const broadcastPresence = () => {
    const ids = getOnlinePlayerIds();
    broadcast({ type: 'presence', onlineCount: ids.size, onlinePlayerIds: Array.from(ids) });
  };

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const token = url.searchParams.get('token') || '';
    const playerId = store.verifyToken(token);
    if (!playerId) {
      ws.close(4001, 'Unauthorized');
      return;
    }
    const base = store.getBase(playerId);
    if (!base) {
      ws.close(4004, 'Base not found');
      return;
    }
    onlineClients.set(ws, { ws, playerId, commanderName: base.commanderName });
    ws.send(JSON.stringify({ type: 'chat_history', messages: store.getChatHistory() }));
    broadcastPresence();

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as { type?: string; text?: string };
        if (msg.type === 'chat' && typeof msg.text === 'string') {
          const clean = msg.text.trim().slice(0, 200);
          if (!clean) return;
          const chat: ChatMessage = {
            id: `c_${crypto.randomBytes(4).toString('hex')}`,
            timestampMs: Date.now(),
            senderId: playerId,
            senderName: base.commanderName,
            text: clean,
          };
          store.addChatMessage(chat);
          broadcast({ type: 'chat', message: chat });
        }
      } catch {
        // ignore malformed frames
      }
    });

    ws.on('close', () => {
      onlineClients.delete(ws);
      broadcastPresence();
    });
  });

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    const pid = store.verifyToken(token);
    if (!pid) {
      res.status(401).json({ ok: false, reason: '请先登录指挥官账号' });
      return;
    }
    req.playerId = pid;
    next();
  };

  const formatBasePayload = (base: PlayerBaseState) => ({
    base,
    meta: {
      hqLevel: getHqLevel(base),
      storageCapacity: getStorageCapacity(base),
      housingCapacity: getHousingCapacity(base),
      usedPopulation: getUsedPopulation(base),
    },
  });

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, onlinePlayers: getOnlinePlayerIds().size, totalBases: store.getAllBases().length });
  });

  // Auth
  app.post('/api/auth/register', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const result = store.register(String(username ?? ''), String(password ?? ''));
    if (!result.ok || !result.base) {
      res.status(400).json(result);
      return;
    }
    res.json({ ok: true, token: result.token, ...formatBasePayload(result.base) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body as { username?: string; password?: string };
    const result = store.login(String(username ?? ''), String(password ?? ''));
    if (!result.ok || !result.base) {
      res.status(401).json(result);
      return;
    }
    res.json({ ok: true, token: result.token, ...formatBasePayload(result.base) });
  });

  // Current base state
  app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    store.save();
    res.json({ ok: true, ...formatBasePayload(base) });
  });

  // Collect resources
  app.post('/api/base/collect', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const collected = collectAllResources(base, Date.now());
    store.save();
    res.json({ ok: true, collected, ...formatBasePayload(base) });
  });

  // Build
  app.post('/api/base/build', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const { kind, x, y } = req.body as { kind: BuildingKind; x: number; y: number };
    const r = placeBuilding(base, kind, x, y, Date.now());
    if (!r.ok) {
      res.status(400).json(r);
      return;
    }
    store.save();
    res.json({ ok: true, building: r.building, ...formatBasePayload(base) });
  });

  // Upgrade
  app.post('/api/base/upgrade', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const { buildingId } = req.body as { buildingId: string };
    const r = upgradeBuilding(base, buildingId, Date.now());
    if (!r.ok) {
      res.status(400).json(r);
      return;
    }
    store.save();
    res.json({ ok: true, building: r.building, ...formatBasePayload(base) });
  });

  // Move
  app.post('/api/base/move', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const { buildingId, x, y } = req.body as { buildingId: string; x: number; y: number };
    const r = moveBuilding(base, buildingId, x, y);
    if (!r.ok) {
      res.status(400).json(r);
      return;
    }
    store.save();
    res.json({ ok: true, ...formatBasePayload(base) });
  });

  // Train units
  app.post('/api/barracks/train', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const { unitId, count } = req.body as { unitId: string; count: number };
    const r = trainUnits(base, unitId, count, Date.now());
    if (!r.ok) {
      res.status(400).json(r);
      return;
    }
    store.save();
    res.json({ ok: true, ...formatBasePayload(base) });
  });

  // Hero actions
  app.post('/api/heroes/adopt', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const { heroId } = req.body as { heroId: HeroId };
    const r = adoptHero(base, heroId, Date.now());
    if (!r.ok) {
      res.status(400).json(r);
      return;
    }
    store.save();
    res.json({ ok: true, ...formatBasePayload(base) });
  });

  app.post('/api/heroes/mode', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const { heroId, mode } = req.body as { heroId: HeroId; mode: HeroMode };
    const r = setHeroMode(base, heroId, mode);
    if (!r.ok) {
      res.status(400).json(r);
      return;
    }
    store.save();
    res.json({ ok: true, ...formatBasePayload(base) });
  });

  app.post('/api/heroes/feed', requireAuth, (req: AuthedRequest, res) => {
    const base = store.getBase(req.playerId!)!;
    const { heroId } = req.body as { heroId: HeroId };
    const r = feedHero(base, heroId, Date.now());
    if (!r.ok) {
      res.status(400).json(r);
      return;
    }
    store.save();
    res.json({ ok: true, ...formatBasePayload(base) });
  });

  // World Battlefield targets (real players + NPCs)
  app.get('/api/battlefield/targets', requireAuth, (req: AuthedRequest, res) => {
    const online = getOnlinePlayerIds();
    const targets = store
      .getAllBases()
      .filter((b) => b.playerId !== req.playerId)
      .map((b) => ({
        playerId: b.playerId,
        commanderName: b.commanderName,
        isNpc: Boolean(b.isNpc),
        online: online.has(b.playerId),
        hqLevel: getHqLevel(b),
        trophies: b.trophies,
        buildingCount: b.buildings.length,
        estimatedLoot: {
          brick: Math.floor(b.resources.brick * 0.2),
          screw: Math.floor(b.resources.screw * 0.2),
          crystal: Math.floor(b.resources.crystal * 0.2),
          plastic: Math.floor(b.resources.plastic * 0.2),
        },
      }))
      .sort((a, b) => Number(a.isNpc) - Number(b.isNpc) || b.trophies - a.trophies);
    res.json({ ok: true, targets });
  });

  // Scout defender base
  app.get('/api/battlefield/scout/:targetId', requireAuth, (req: AuthedRequest, res) => {
    const target = store.getBase(req.params.targetId);
    if (!target) {
      res.status(404).json({ ok: false, reason: '目标基地不存在' });
      return;
    }
    const seed = crypto.randomInt(1, 2_147_483_647);
    // Strip invisible mines from client scout view only? Keep full base for local deterministic preview (mines hidden visually in canvas!)
    res.json({ ok: true, seed, defenderBase: target });
  });

  // Authoritative server-side battle replay verification & settlement
  app.post('/api/battle/resolve', requireAuth, (req: AuthedRequest, res) => {
    const attacker = store.getBase(req.playerId!)!;
    const { targetId, seed, commands } = req.body as {
      targetId: string;
      seed: number;
      commands: BattleDeployCommand[];
    };
    const defender = store.getBase(targetId);
    if (!defender || defender.playerId === attacker.playerId) {
      res.status(400).json({ ok: false, reason: '无效进攻目标' });
      return;
    }
    if (!Array.isArray(commands) || commands.length === 0) {
      res.status(400).json({ ok: false, reason: '未投放任何部队' });
      return;
    }

    const sortieHero = Object.values(attacker.heroes).find((h) => h.mode === 'sortie' && h.hp > 0);
    const result = verifyBattleReplay({
      seed: Number(seed) || 1,
      defenderBase: JSON.parse(JSON.stringify(defender)) as PlayerBaseState,
      attackerId: attacker.playerId,
      attackerName: attacker.commanderName,
      attackerTroops: { ...attacker.troops },
      attackerHero: sortieHero ? { id: sortieHero.id, level: sortieHero.level, hp: sortieHero.hp } : null,
      commands,
      maxTicks: 3_600,
    });

    // Deduct deployed/lost troops from attacker (in Toy Wars, deployed troops are consumed)
    for (const [uid, deployed] of Object.entries(result.troopsDeployed)) {
      attacker.troops[uid] = Math.max(0, (attacker.troops[uid] ?? 0) - deployed);
    }
    if (sortieHero && result.heroHpRemaining !== null) {
      sortieHero.hp = result.heroHpRemaining;
      sortieHero.mana = Math.max(0, sortieHero.mana - 80);
    }

    // Transfer loot
    const actualLoot = addResourcesClamped(attacker, result.loot);
    if (!defender.isNpc) {
      for (const k of RESOURCE_KEYS) {
        defender.resources[k] = Math.max(0, defender.resources[k] - result.loot[k]);
      }
      if (result.victory) {
        attacker.trophies += 15;
        defender.trophies = Math.max(0, defender.trophies - 10);
      }
    } else if (result.victory) {
      attacker.trophies += 10;
    }

    const log: BattleLogEntry = {
      id: `b_${crypto.randomBytes(4).toString('hex')}`,
      timestampMs: Date.now(),
      attackerId: attacker.playerId,
      attackerName: attacker.commanderName,
      defenderId: defender.playerId,
      defenderName: defender.commanderName,
      destructionPct: result.destructionPct,
      hqDestroyed: result.hqDestroyed,
      loot: actualLoot,
    };
    attacker.battleLogs.unshift(log);
    attacker.battleLogs = attacker.battleLogs.slice(0, 20);
    if (!defender.isNpc) {
      defender.battleLogs.unshift(log);
      defender.battleLogs = defender.battleLogs.slice(0, 20);
      sendToPlayer(defender.playerId, { type: 'raid_alert', log });
    }

    // Broadcast system war report to World Chat
    const sysMsg: ChatMessage = {
      id: `sys_${crypto.randomBytes(4).toString('hex')}`,
      timestampMs: Date.now(),
      senderId: 'system',
      senderName: '战报播报',
      system: true,
      text: `${attacker.commanderName} 突袭了 ${defender.commanderName}，摧毁率 ${result.destructionPct}%（掠夺积木 ${actualLoot.brick} / 螺丝 ${actualLoot.screw}）`,
    };
    store.addChatMessage(sysMsg);
    broadcast({ type: 'chat', message: sysMsg });
    store.save();

    res.json({ ok: true, result, log, ...formatBasePayload(attacker) });
  });

  // Serve built client static files in production
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return { app, server, wss, store };
}
