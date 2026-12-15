import type { BattleDeployCommand, BuildingKind, HeroId, HeroMode, PlayerBaseState } from '@toy-attack/shared-sim';

export interface BasePayload {
  ok: boolean;
  reason?: string;
  token?: string;
  base: PlayerBaseState;
  meta: {
    hqLevel: number;
    storageCapacity: number;
    housingCapacity: number;
    usedPopulation: number;
  };
}

function safeStorageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeStorageSet(key: string, val: string | null) {
  try {
    if (val === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, val);
  } catch {
    // Ignore storage errors in sandboxed iframes
  }
}

export class GameApi {
  token: string | null = (window as any).__TOY_PREVIEW_TOKEN__ || safeStorageGet('toy_attack_token');

  setToken(t: string | null) {
    this.token = t;
    safeStorageSet('toy_attack_token', t);
  }

  private async req<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const res = await fetch(path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return res.json() as Promise<T>;
  }

  register(username: string, password: string) {
    return this.req<BasePayload>('/api/auth/register', 'POST', { username, password });
  }
  login(username: string, password: string) {
    return this.req<BasePayload>('/api/auth/login', 'POST', { username, password });
  }
  me() {
    return this.req<BasePayload>('/api/me');
  }
  collect() {
    return this.req<BasePayload & { collected: Record<string, number> }>('/api/base/collect', 'POST', {});
  }
  build(kind: BuildingKind, x: number, y: number) {
    return this.req<BasePayload>('/api/base/build', 'POST', { kind, x, y });
  }
  upgrade(buildingId: string) {
    return this.req<BasePayload>('/api/base/upgrade', 'POST', { buildingId });
  }
  move(buildingId: string, x: number, y: number) {
    return this.req<BasePayload>('/api/base/move', 'POST', { buildingId, x, y });
  }
  train(unitId: string, count: number) {
    return this.req<BasePayload>('/api/barracks/train', 'POST', { unitId, count });
  }
  adoptHero(heroId: HeroId) {
    return this.req<BasePayload>('/api/heroes/adopt', 'POST', { heroId });
  }
  setHeroMode(heroId: HeroId, mode: HeroMode) {
    return this.req<BasePayload>('/api/heroes/mode', 'POST', { heroId, mode });
  }
  feedHero(heroId: HeroId) {
    return this.req<BasePayload>('/api/heroes/feed', 'POST', { heroId });
  }
  getTargets() {
    return this.req<{ ok: boolean; targets: any[] }>('/api/battlefield/targets');
  }
  scout(targetId: string) {
    return this.req<{ ok: boolean; seed: number; defenderBase: PlayerBaseState; reason?: string }>(
      `/api/battlefield/scout/${encodeURIComponent(targetId)}`,
    );
  }
  resolveBattle(targetId: string, seed: number, commands: BattleDeployCommand[]) {
    return this.req<BasePayload & { result: any; log: any }>('/api/battle/resolve', 'POST', {
      targetId,
      seed,
      commands,
    });
  }
}
