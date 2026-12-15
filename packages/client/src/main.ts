import './styles.css';
import {
  BUILDING_CATALOG,
  BattleSimulation,
  HERO_DEFINITIONS,
  REGULAR_UNITS,
  SIM_DT,
  UNIT_PORTRAIT_FILES,
  getBuildingUpgradeCost,
  getMaxBuildingCount,
  type BattleDeployCommand,
  type BuildingCategory,
  type BuildingKind,
  type HeroId,
  type PlayerBaseState,
} from '@toy-attack/shared-sim';
import { GameApi, type BasePayload } from './api';
import { IsoRenderer } from './isoCanvas';

const HERO_CARD_IMG: Partial<Record<HeroId, string>> = {
  kong: '/assets/heroes/hero_01_jingang.png',
  dark: '/assets/heroes/hero_02_heiqishi.png',
  hawk: '/assets/heroes/hero_03_xiaofeixia.png',
  iron: '/assets/heroes/hero_04_tiepi.png',
};

const api = new GameApi();
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderer = new IsoRenderer(canvas);

let myBase: PlayerBaseState | null = null;
let myMeta = { hqLevel: 1, storageCapacity: 6000, housingCapacity: 400, usedPopulation: 0 };
let ws: WebSocket | null = null;

// Active live battle state
let battleSim: BattleSimulation | null = null;
let battleTargetId = '';
let battleTargetName = '';
let battleSeed = 0;
let battleCommands: BattleDeployCommand[] = [];
let selectedDeploy: { kind: 'unit' | 'hero'; entityId: string } | null = null;
let battleAccum = 0;
let battleSettling = false;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function toast(msg: string, type: 'ok' | 'err' | 'warn' = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = msg;
  $('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

function formatCost(c: { brick: number; screw: number; crystal: number; plastic: number }) {
  const parts: string[] = [];
  if (c.brick) parts.push(`🧱${c.brick.toLocaleString()}`);
  if (c.screw) parts.push(`🔩${c.screw.toLocaleString()}`);
  if (c.crystal) parts.push(`💎${c.crystal.toLocaleString()}`);
  if (c.plastic) parts.push(`🟩${c.plastic.toLocaleString()}`);
  return parts.join(' ') || '免费';
}

function applyBasePayload(p: BasePayload) {
  myBase = p.base;
  myMeta = p.meta;
  $('hud-name').textContent = myBase.commanderName;
  $('hud-meta').textContent = `HQ Lv.${myMeta.hqLevel} · 奖杯 ${myBase.trophies} · 人口 ${myMeta.usedPopulation}/${myMeta.housingCapacity}`;
  $('res-brick').textContent = `${Math.floor(myBase.resources.brick).toLocaleString()} / ${myMeta.storageCapacity.toLocaleString()}`;
  $('res-screw').textContent = `${Math.floor(myBase.resources.screw).toLocaleString()} / ${myMeta.storageCapacity.toLocaleString()}`;
  $('res-crystal').textContent = `${Math.floor(myBase.resources.crystal).toLocaleString()} / ${myMeta.storageCapacity.toLocaleString()}`;
  $('res-plastic').textContent = `${Math.floor(myBase.resources.plastic).toLocaleString()} / ${myMeta.storageCapacity.toLocaleString()}`;
  updateInspector();
}

function connectWs() {
  if (!api.token) return;
  if (ws) ws.close();
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}/ws?token=${encodeURIComponent(api.token)}`);
  ws.onmessage = (ev) => {
    const data = JSON.parse(ev.data);
    if (data.type === 'presence') {
      $('hud-online').textContent = String(data.onlineCount);
    } else if (data.type === 'chat_history') {
      $('chat-messages').innerHTML = '';
      for (const m of data.messages) appendChat(m);
    } else if (data.type === 'chat') {
      appendChat(data.message);
    } else if (data.type === 'raid_alert') {
      toast(`警报！${data.log.attackerName} 突袭了你的基地（摧毁 ${data.log.destructionPct}%）`, 'warn');
      api.me().then((r) => r.ok && applyBasePayload(r));
    }
  };
}

function appendChat(m: { senderName: string; text: string; system?: boolean }) {
  const div = document.createElement('div');
  div.className = `chat-msg ${m.system ? 'sys' : ''}`;
  div.textContent = `[${m.senderName}] ${m.text}`;
  const box = $('chat-messages');
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function enterGame(payload: BasePayload) {
  $('auth-overlay').classList.add('hidden');
  $('top-hud').classList.remove('hidden');
  $('bottom-dock').classList.remove('hidden');
  applyBasePayload(payload);
  connectWs();
}

// Auth UI
let authMode: 'login' | 'register' = 'login';
$('tab-login').onclick = () => {
  authMode = 'login';
  $('tab-login').classList.add('active');
  $('tab-register').classList.remove('active');
  $('auth-submit').textContent = '进入基地';
};
$('tab-register').onclick = () => {
  authMode = 'register';
  $('tab-register').classList.add('active');
  $('tab-login').classList.remove('active');
  $('auth-submit').textContent = '创建新基地并进入';
};
$('auth-form').onsubmit = async (e) => {
  e.preventDefault();
  $('auth-error').textContent = '';
  const u = ($('auth-user') as HTMLInputElement).value.trim();
  const p = ($('auth-pass') as HTMLInputElement).value;
  const r = authMode === 'login' ? await api.login(u, p) : await api.register(u, p);
  if (!r.ok || !r.token) {
    $('auth-error').textContent = r.reason || '操作失败';
    return;
  }
  api.setToken(r.token);
  enterGame(r);
  toast(`欢迎回来，指挥官 ${r.base.commanderName}！`);
};

$('btn-logout').onclick = () => {
  api.setToken(null);
  if (ws) ws.close();
  ws = null;
  myBase = null;
  $('top-hud').classList.add('hidden');
  $('bottom-dock').classList.add('hidden');
  $('inspector-bar').classList.add('hidden');
  $('chat-drawer').classList.add('hidden');
  $('modal-backdrop').classList.add('hidden');
  $('auth-overlay').classList.remove('hidden');
};

// Modal helpers
function openModal(title: string, tabs?: { label: string; onClick: () => void }[]) {
  $('modal-title').textContent = title;
  const tabBox = $('modal-tabs');
  tabBox.innerHTML = '';
  if (tabs && tabs.length) {
    tabBox.classList.remove('hidden');
    tabs.forEach((t, idx) => {
      const btn = document.createElement('button');
      btn.textContent = t.label;
      if (idx === 0) btn.classList.add('active');
      btn.onclick = () => {
        tabBox.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        t.onClick();
      };
      tabBox.appendChild(btn);
    });
  } else {
    tabBox.classList.add('hidden');
  }
  $('modal-backdrop').classList.remove('hidden');
}
function closeModal() {
  $('modal-backdrop').classList.add('hidden');
}
$('btn-modal-close').onclick = closeModal;

// Build Modal
function renderBuildCategory(cat: BuildingCategory) {
  if (!myBase) return;
  const body = $('modal-body');
  body.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'card-grid';
  for (const entry of Object.values(BUILDING_CATALOG)) {
    if (entry.category !== cat || entry.kind === 'hq') continue;
    const cur = myBase.buildings.filter((b) => b.kind === entry.kind).length;
    const max = getMaxBuildingCount(entry.kind, myMeta.hqLevel);
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <img src="/assets/buildings/${entry.spriteKey}.png" alt="${entry.name}" />
      <div class="item-title">${entry.name} (${cur}/${max})</div>
      <div class="item-meta">${entry.description}</div>
      <div class="item-cost">${formatCost(entry.lv1Cost)}</div>
    `;
    const btn = document.createElement('button');
    btn.className = cur >= max ? 'btn-mini' : 'btn-primary';
    btn.textContent = cur >= max ? `上限 (${cur}/${max})` : '选择放置';
    btn.disabled = cur >= max;
    btn.onclick = () => {
      closeModal();
      renderer.placingKind = entry.kind;
      renderer.movingBuildingId = null;
      $('placement-text').textContent = `正在放置【${entry.name}】，点击基地绿地确认`;
      $('placement-banner').classList.remove('hidden');
    };
    card.appendChild(btn);
    grid.appendChild(card);
  }
  body.appendChild(grid);
}

$('btn-build').onclick = () => {
  openModal('建造建筑', [
    { label: '资源建筑', onClick: () => renderBuildCategory('resource') },
    { label: '基本建筑', onClick: () => renderBuildCategory('basic') },
    { label: '防御建筑', onClick: () => renderBuildCategory('defense') },
  ]);
  renderBuildCategory('resource');
};

$('btn-cancel-place').onclick = () => {
  renderer.placingKind = null;
  renderer.movingBuildingId = null;
  $('placement-banner').classList.add('hidden');
};

// Barracks Modal (13 Regular Units)
function openBarracks() {
  if (!myBase) return;
  openModal(`士兵工厂（人口 ${myMeta.usedPopulation}/${myMeta.housingCapacity}）`);
  const body = $('modal-body');
  body.innerHTML = '';
  const grid = document.createElement('div');
  grid.className = 'card-grid';
  for (const u of REGULAR_UNITS) {
    const owned = myBase.troops[u.id] ?? 0;
    const locked = myMeta.hqLevel < u.unlockHqLevel;
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <img src="/assets/units/${UNIT_PORTRAIT_FILES[u.id]}" alt="${u.name}" />
      <div class="item-title">${u.name} (现有 ${owned})</div>
      <div class="item-meta">人口 ${u.population} · 血 ${u.baseStatsLv1.hp.toLocaleString()} · 攻 ${u.baseStatsLv1.attack.toLocaleString()}</div>
      <div class="item-cost">🟩 ${u.plasticCostLv1} 塑料 ${locked ? `· 需HQ ${u.unlockHqLevel}` : ''}</div>
    `;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:6px;justify-content:center;';
    for (const cnt of [1, 5]) {
      const btn = document.createElement('button');
      btn.className = locked ? 'btn-mini' : 'btn-primary';
      btn.textContent = `+${cnt}`;
      btn.disabled = locked;
      btn.onclick = async () => {
        const r = await api.train(u.id, cnt);
        if (!r.ok) return toast(r.reason || '训练失败', 'err');
        applyBasePayload(r);
        toast(`已生产 ${u.name} ×${cnt}`);
        openBarracks();
      };
      row.appendChild(btn);
    }
    card.appendChild(row);
    grid.appendChild(card);
  }
  body.appendChild(grid);
}
$('btn-barracks').onclick = openBarracks;

// Hero Hall Modal (6 Classic Heroes)
function openHeroHall() {
  if (!myBase) return;
  openModal('英雄大厅（6 位经典英雄）');
  const body = $('modal-body');
  body.innerHTML = '';
  const hasHall = myBase.buildings.some((b) => b.kind === 'hero_hall');
  if (!hasHall) {
    body.innerHTML = `<p style="font-weight:700;color:#b45309;">提示：主基地升至 Lv.6 后可在【建造 → 基本建筑】建造英雄大厅并领养英雄。</p>`;
  }
  const grid = document.createElement('div');
  grid.className = 'card-grid';
  for (const h of Object.values(HERO_DEFINITIONS)) {
    const owned = myBase.heroes[h.id];
    const card = document.createElement('div');
    card.className = 'item-card';
    const imgHtml = HERO_CARD_IMG[h.id]
      ? `<img src="${HERO_CARD_IMG[h.id]}" alt="${h.name}" />`
      : `<div style="height:76px;display:flex;align-items:center;justify-content:center;color:#64748b;font-size:12px;">${h.name}</div>`;
    const lvStats = h.levels[(owned?.level ?? 1) - 1];
    card.innerHTML = `
      ${imgHtml}
      <div class="item-title">${h.name} ${owned ? `Lv.${owned.level}` : '未领养'}</div>
      <div class="item-meta">${h.title}<br>血 ${lvStats.hp.toLocaleString()} · 攻 ${lvStats.attack.toLocaleString()}</div>
    `;
    if (!owned) {
      const btn = document.createElement('button');
      btn.className = 'btn-primary';
      btn.textContent = '领养英雄';
      btn.onclick = async () => {
        const r = await api.adoptHero(h.id);
        if (!r.ok) return toast(r.reason || '领养失败', 'err');
        applyBasePayload(r);
        toast(`成功领养英雄【${h.name}】！`);
        openHeroHall();
      };
      card.appendChild(btn);
    } else {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:4px;justify-content:center;flex-wrap:wrap;';
      const modeBtn = document.createElement('button');
      modeBtn.className = 'btn-secondary';
      modeBtn.textContent = owned.mode === 'sortie' ? '出战中' : '设为出战';
      modeBtn.onclick = async () => {
        const r = await api.setHeroMode(h.id, 'sortie');
        if (!r.ok) return toast(r.reason || '切换失败', 'err');
        applyBasePayload(r);
        openHeroHall();
      };
      const feedBtn = document.createElement('button');
      feedBtn.className = 'btn-primary';
      feedBtn.textContent = '喂养';
      feedBtn.onclick = async () => {
        const r = await api.feedHero(h.id);
        if (!r.ok) return toast(r.reason || '喂养失败', 'err');
        applyBasePayload(r);
        toast(`已喂养 ${h.name}`);
        openHeroHall();
      };
      row.append(modeBtn, feedBtn);
      card.appendChild(row);
    }
    grid.appendChild(card);
  }
  body.appendChild(grid);
}
$('btn-heroes').onclick = openHeroHall;

// Collect resources
$('btn-collect').onclick = async () => {
  const r = await api.collect();
  if (!r.ok) return toast(r.reason || '收取失败', 'err');
  applyBasePayload(r);
  toast(`收取资源：🧱${r.collected.brick} 🔩${r.collected.screw} 💎${r.collected.crystal} 🟩${r.collected.plastic}`);
};

// Battle Logs
$('btn-logs').onclick = () => {
  if (!myBase) return;
  openModal('近期战报');
  const body = $('modal-body');
  if (!myBase.battleLogs.length) {
    body.innerHTML = '<p>暂无战斗记录，点击右下角【战场】开始首次突袭！</p>';
    return;
  }
  body.innerHTML = myBase.battleLogs
    .map(
      (l) => `<div class="target-row">
        <div><strong>${l.attackerName}</strong> ⚔️ <strong>${l.defenderName}</strong><br>
        <small>摧毁率 ${l.destructionPct}% · ${l.hqDestroyed ? '主基地被毁' : '主基地存活'}</small></div>
        <div style="font-size:12px;color:#b45309;font-weight:700;">${formatCost(l.loot)}</div>
      </div>`,
    )
    .join('');
};

// Battlefield Modal (Real Players + NPCs)
$('btn-battlefield').onclick = async () => {
  const r = await api.getTargets();
  if (!r.ok) return toast('获取战场列表失败', 'err');
  openModal('世界战场（实时联机 PVP & NPC 演习）');
  const body = $('modal-body');
  body.innerHTML = '';
  for (const t of r.targets) {
    const row = document.createElement('div');
    row.className = 'target-row';
    row.innerHTML = `
      <div>
        <strong>${t.commanderName}</strong>
        ${t.online ? '<span style="color:#16a34a;font-size:12px;font-weight:700;"> ● 在线</span>' : ''}
        <div style="font-size:12px;color:#475569;">主基地 Lv.${t.hqLevel} · 奖杯 ${t.trophies} · 建筑 ${t.buildingCount} 座</div>
        <div style="font-size:12px;color:#b45309;">可掠夺估算：${formatCost(t.estimatedLoot)}</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.className = 'btn-danger';
    btn.textContent = '⚔️ 侦查并进攻';
    btn.onclick = () => startBattle(t.playerId, t.commanderName);
    row.appendChild(btn);
    body.appendChild(row);
  }
};

// Start Live Battle
async function startBattle(targetId: string, targetName: string) {
  if (!myBase) return;
  const r = await api.scout(targetId);
  if (!r.ok) return toast(r.reason || '侦查失败', 'err');
  closeModal();

  const sortieHero = Object.values(myBase.heroes).find((h) => h.mode === 'sortie' && h.hp > 0);
  battleTargetId = targetId;
  battleTargetName = targetName;
  battleSeed = r.seed;
  battleCommands = [];
  battleAccum = 0;
  battleSettling = false;

  battleSim = new BattleSimulation({
    seed: r.seed,
    defenderBase: r.defenderBase,
    attackerId: myBase.playerId,
    attackerName: myBase.commanderName,
    attackerTroops: { ...myBase.troops },
    attackerHero: sortieHero ? { id: sortieHero.id, level: sortieHero.level, hp: sortieHero.hp } : null,
    commands: [],
  });

  $('top-hud').classList.add('hidden');
  $('bottom-dock').classList.add('hidden');
  $('inspector-bar').classList.add('hidden');
  $('battle-hud').classList.remove('hidden');
  $('deploy-dock').classList.remove('hidden');
  $('battle-target-name').textContent = `进攻：${targetName}`;

  renderer.centerCamera();
  renderDeployBar();
  toast('点击敌方基地任意位置投放选中的士兵或英雄！', 'warn');
}

function renderDeployBar() {
  if (!battleSim) return;
  const box = $('deploy-cards');
  box.innerHTML = '';

  if (battleSim.availableHero && !battleSim.heroDeployed && battleSim.availableHero.hp > 0) {
    const hDef = HERO_DEFINITIONS[battleSim.availableHero.id];
    const card = document.createElement('div');
    const isSel = selectedDeploy?.kind === 'hero';
    card.className = `deploy-card ${isSel ? 'selected' : ''}`;
    card.innerHTML = `
      ${HERO_CARD_IMG[hDef.id] ? `<img src="${HERO_CARD_IMG[hDef.id]}" />` : ''}
      <div class="d-name">★ ${hDef.name}</div>
      <div class="d-cnt">Lv.${battleSim.availableHero.level}</div>
    `;
    card.onclick = () => {
      selectedDeploy = { kind: 'hero', entityId: hDef.id };
      renderDeployBar();
    };
    box.appendChild(card);
  }

  for (const u of REGULAR_UNITS) {
    const cnt = battleSim.remainingTroops[u.id] ?? 0;
    if (cnt <= 0) continue;
    if (!selectedDeploy) selectedDeploy = { kind: 'unit', entityId: u.id };
    const isSel = selectedDeploy?.kind === 'unit' && selectedDeploy.entityId === u.id;
    const card = document.createElement('div');
    card.className = `deploy-card ${isSel ? 'selected' : ''}`;
    card.innerHTML = `
      <img src="/assets/units/${UNIT_PORTRAIT_FILES[u.id]}" alt="${u.name}" />
      <div class="d-name">${u.name}</div>
      <div class="d-cnt">×${cnt}</div>
    `;
    card.onclick = () => {
      selectedDeploy = { kind: 'unit', entityId: u.id };
      renderDeployBar();
    };
    box.appendChild(card);
  }
}

async function finishBattle() {
  if (!battleSim || battleSettling) return;
  battleSettling = true;

  if (battleCommands.length === 0) {
    exitBattleUi();
    toast('未投放部队，已撤回基地');
    return;
  }

  const r = await api.resolveBattle(battleTargetId, battleSeed, battleCommands);
  exitBattleUi();
  if (!r.ok) {
    toast(r.reason || '战报校验失败', 'err');
    return;
  }
  applyBasePayload(r);
  openModal(`战斗结算 · ${r.result.victory ? '胜利！' : '惜败'}`);
  $('modal-body').innerHTML = `
    <p style="font-size:16px;font-weight:700;">目标：${battleTargetName} · 摧毁率 <strong>${r.result.destructionPct}%</strong> ${r.result.hqDestroyed ? '（主基地已摧毁）' : ''}</p>
    <p>服务端确定性校验掠夺：<strong>${formatCost(r.log.loot)}</strong></p>
    <p style="font-size:13px;color:#475569;">战斗耗时 ${r.result.durationSec} 秒 · 随机种子 #${r.result.seed}</p>
  `;
}

function exitBattleUi() {
  battleSim = null;
  selectedDeploy = null;
  $('battle-hud').classList.add('hidden');
  $('deploy-dock').classList.add('hidden');
  $('top-hud').classList.remove('hidden');
  $('bottom-dock').classList.remove('hidden');
  renderer.centerCamera();
}
$('btn-battle-finish').onclick = finishBattle;

// Inspector
function updateInspector() {
  if (!myBase || !renderer.selectedBuildingId || battleSim) {
    $('inspector-bar').classList.add('hidden');
    return;
  }
  const b = myBase.buildings.find((item) => item.id === renderer.selectedBuildingId);
  if (!b) {
    $('inspector-bar').classList.add('hidden');
    return;
  }
  const cat = BUILDING_CATALOG[b.kind];
  const nextCost = getBuildingUpgradeCost(b.kind, b.level + 1);
  $('inspector-title').textContent = `${cat.name} · Lv.${b.level} / ${cat.maxLevel}`;
  $('inspector-sub').textContent = b.level >= cat.maxLevel ? '已达最高等级' : `升级消耗：${formatCost(nextCost)}`;
  ($('btn-insp-upgrade') as HTMLButtonElement).disabled = b.level >= cat.maxLevel;
  $('inspector-bar').classList.remove('hidden');
}

$('btn-insp-upgrade').onclick = async () => {
  if (!renderer.selectedBuildingId) return;
  const r = await api.upgrade(renderer.selectedBuildingId);
  if (!r.ok) return toast(r.reason || '升级失败', 'err');
  applyBasePayload(r);
  toast('建筑升级成功！');
};

$('btn-insp-move').onclick = () => {
  if (!renderer.selectedBuildingId || !myBase) return;
  const b = myBase.buildings.find((x) => x.id === renderer.selectedBuildingId);
  if (!b) return;
  renderer.movingBuildingId = b.id;
  renderer.placingKind = null;
  $('placement-text').textContent = `正在移动【${BUILDING_CATALOG[b.kind].name}】，点击目标空地确认`;
  $('placement-banner').classList.remove('hidden');
};

$('btn-insp-close').onclick = () => {
  renderer.selectedBuildingId = null;
  updateInspector();
};

// World Chat UI
$('btn-chat-toggle').onclick = () => $('chat-drawer').classList.toggle('hidden');
$('btn-chat-close').onclick = () => $('chat-drawer').classList.add('hidden');
$('chat-form').onsubmit = (e) => {
  e.preventDefault();
  const inp = $('chat-input') as HTMLInputElement;
  const text = inp.value.trim();
  if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;
  ws.send(JSON.stringify({ type: 'chat', text }));
  inp.value = '';
};

// Grid Click Handling
renderer.onGridClick = async (gx, gy) => {
  if (battleSim) {
    if (!selectedDeploy) return toast('请先在底部选择要投放的兵种', 'warn');
    const ok = battleSim.deployNow(selectedDeploy.kind, selectedDeploy.entityId, gx, gy);
    if (ok) {
      battleCommands.push({
        tick: battleSim.tick,
        kind: selectedDeploy.kind,
        entityId: selectedDeploy.entityId,
        x: Number(gx.toFixed(2)),
        y: Number(gy.toFixed(2)),
      });
      renderDeployBar();
    }
    return;
  }

  if (!myBase) return;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);

  if (renderer.placingKind) {
    const r = await api.build(renderer.placingKind, ix, iy);
    if (!r.ok) return toast(r.reason || '无法放置在此处', 'err');
    applyBasePayload(r);
    toast(`建造【${BUILDING_CATALOG[renderer.placingKind].name}】成功！`);
    if (renderer.placingKind !== 'wall') {
      renderer.placingKind = null;
      $('placement-banner').classList.add('hidden');
    }
    return;
  }

  if (renderer.movingBuildingId) {
    const r = await api.move(renderer.movingBuildingId, ix, iy);
    if (!r.ok) return toast(r.reason || '无法移动到此处', 'err');
    applyBasePayload(r);
    renderer.movingBuildingId = null;
    $('placement-banner').classList.add('hidden');
    toast('建筑位置已更新');
    return;
  }

  // Select clicked building
  const hit = myBase.buildings.find((b) => {
    const [w, h] = BUILDING_CATALOG[b.kind].footprint;
    return ix >= b.x && ix < b.x + w && iy >= b.y && iy < b.y + h;
  });
  renderer.selectedBuildingId = hit ? hit.id : null;
  updateInspector();
};

// Main 60fps Loop + 20Hz Deterministic Battle Tick
let lastTs = performance.now();
function loop(ts: number) {
  const dt = Math.min(0.1, (ts - lastTs) / 1000);
  lastTs = ts;

  if (battleSim) {
    battleAccum += dt;
    while (battleAccum >= SIM_DT) {
      battleSim.step();
      battleAccum -= SIM_DT;
    }
    $('battle-pct').textContent = `${battleSim.getDestructionPct()}%`;
    $('loot-brick').textContent = battleSim.loot.brick.toLocaleString();
    $('loot-screw').textContent = battleSim.loot.screw.toLocaleString();
    $('loot-crystal').textContent = battleSim.loot.crystal.toLocaleString();
    $('loot-plastic').textContent = battleSim.loot.plastic.toLocaleString();
    renderer.renderBattle(battleSim);
    if (battleCommands.length > 0 && battleSim.isFinished()) {
      finishBattle();
    }
  } else if (myBase) {
    renderer.renderBase(myBase);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Auto-resume saved session
if (api.token) {
  api.me().then((r) => {
    if (r.ok && r.base) enterGame(r);
    else api.setToken(null);
  });
}
