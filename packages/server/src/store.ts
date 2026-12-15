import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  createNpcBase,
  createStarterBase,
  tickBaseEconomy,
  type PlayerBaseState,
} from '@toy-attack/shared-sim';

export interface AccountRecord {
  playerId: string;
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAtMs: number;
}

export interface ChatMessage {
  id: string;
  timestampMs: number;
  senderId: string;
  senderName: string;
  text: string;
  system?: boolean;
}

interface PersistedWorld {
  accounts: Record<string, AccountRecord>;
  bases: Record<string, PlayerBaseState>;
  chatHistory: ChatMessage[];
}

const TOKEN_SECRET = process.env.TOY_ATTACK_SECRET || 'toy-attack-dev-secret-change-in-prod';

export class WorldStore {
  private accounts = new Map<string, AccountRecord>();
  private usernameIndex = new Map<string, string>();
  private bases = new Map<string, PlayerBaseState>();
  private chatHistory: ChatMessage[] = [];
  private dataFile: string;

  constructor(dataFile: string) {
    this.dataFile = dataFile;
    this.load();
    this.ensureNpcs();
  }

  private ensureNpcs(): void {
    const now = Date.now();
    for (const tier of [1, 2, 3] as const) {
      const npc = createNpcBase(tier, now);
      if (!this.bases.has(npc.playerId)) {
        this.bases.set(npc.playerId, npc);
      }
    }
  }

  private load(): void {
    if (!fs.existsSync(this.dataFile)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.dataFile, 'utf-8')) as PersistedWorld;
      for (const acc of Object.values(raw.accounts ?? {})) {
        this.accounts.set(acc.playerId, acc);
        this.usernameIndex.set(acc.username.toLowerCase(), acc.playerId);
      }
      for (const base of Object.values(raw.bases ?? {})) {
        this.bases.set(base.playerId, base);
      }
      this.chatHistory = Array.isArray(raw.chatHistory) ? raw.chatHistory.slice(-50) : [];
    } catch (err) {
      console.warn('[WorldStore] Failed to load state, starting fresh:', err);
    }
  }

  save(): void {
    fs.mkdirSync(path.dirname(this.dataFile), { recursive: true });
    const payload: PersistedWorld = {
      accounts: Object.fromEntries(this.accounts.entries()),
      bases: Object.fromEntries(this.bases.entries()),
      chatHistory: this.chatHistory.slice(-50),
    };
    const tmp = `${this.dataFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmp, this.dataFile);
  }

  private hashPassword(password: string, salt: string): string {
    return crypto.scryptSync(password, salt, 32).toString('hex');
  }

  signToken(playerId: string): string {
    const payload = Buffer.from(JSON.stringify({ pid: playerId, iat: Date.now() })).toString('base64url');
    const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  }

  verifyToken(token: string): string | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as { pid: string };
      return this.bases.has(parsed.pid) ? parsed.pid : null;
    } catch {
      return null;
    }
  }

  register(usernameRaw: string, password: string): { ok: boolean; token?: string; base?: PlayerBaseState; reason?: string } {
    const username = usernameRaw.trim();
    if (username.length < 2 || username.length > 20) {
      return { ok: false, reason: '指挥官名称长度需为 2–20 个字符' };
    }
    if (password.length < 4) {
      return { ok: false, reason: '密码长度至少 4 位' };
    }
    const key = username.toLowerCase();
    if (this.usernameIndex.has(key)) {
      return { ok: false, reason: '该指挥官名称已被注册' };
    }
    const playerId = `p_${crypto.randomBytes(6).toString('hex')}`;
    const salt = crypto.randomBytes(16).toString('hex');
    const acc: AccountRecord = {
      playerId,
      username,
      passwordSalt: salt,
      passwordHash: this.hashPassword(password, salt),
      createdAtMs: Date.now(),
    };
    const base = createStarterBase(playerId, username, Date.now());
    this.accounts.set(playerId, acc);
    this.usernameIndex.set(key, playerId);
    this.bases.set(playerId, base);
    this.save();
    return { ok: true, token: this.signToken(playerId), base };
  }

  login(usernameRaw: string, password: string): { ok: boolean; token?: string; base?: PlayerBaseState; reason?: string } {
    const key = usernameRaw.trim().toLowerCase();
    const playerId = this.usernameIndex.get(key);
    if (!playerId) return { ok: false, reason: '账号不存在' };
    const acc = this.accounts.get(playerId)!;
    const hash = this.hashPassword(password, acc.passwordSalt);
    if (hash !== acc.passwordHash) return { ok: false, reason: '密码错误' };
    const base = this.getBase(playerId)!;
    return { ok: true, token: this.signToken(playerId), base };
  }

  getBase(playerId: string): PlayerBaseState | null {
    const base = this.bases.get(playerId);
    if (!base) return null;
    if (!base.isNpc) {
      tickBaseEconomy(base, Date.now());
    }
    return base;
  }

  getAllBases(): PlayerBaseState[] {
    return Array.from(this.bases.values());
  }

  addChatMessage(msg: ChatMessage): void {
    this.chatHistory.push(msg);
    if (this.chatHistory.length > 50) this.chatHistory.shift();
    this.save();
  }

  getChatHistory(): ChatMessage[] {
    return [...this.chatHistory];
  }
}
