import {
  BUILDING_CATALOG,
  MAP_SIZE,
  UNIT_PORTRAIT_FILES,
  canPlaceBuilding,
  getBuildingStats,
  type BaseBuilding,
  type BattleSimulation,
  type BuildingKind,
  type PlayerBaseState,
} from '@toy-attack/shared-sim';

const TILE_W = 44;
const TILE_H = 22;

const HERO_SPRITE_FILES: Record<string, string> = {
  kong: 'hero_01_jingang.png',
  dark: 'hero_02_heiqishi.png',
  hawk: 'hero_03_xiaofeixia.png',
  iron: 'hero_04_tiepi.png',
};

// 4-frame cyclic animated building sprite sheets (768x192, 4x1 horizontal strip)
const ANIM_BUILDING_SHEETS: Partial<Record<BuildingKind, string>> = {
  brick_factory: '/assets/sheets/anim_brick_factory.png',
  screw_factory: '/assets/sheets/anim_screw_factory.png',
  crystal_factory: '/assets/sheets/anim_crystal_factory.png',
  plastic_factory: '/assets/sheets/anim_plastic_factory.png',
  laser: '/assets/sheets/anim_laser.png',
};

// 4-direction aiming defense turret sprite sheets (768x192, [SE, SW, NW, NE])
const DIR_TURRET_SHEETS: Partial<Record<BuildingKind, string>> = {
  gun: '/assets/sheets/dir_gun.png',
  cannon: '/assets/sheets/dir_cannon.png',
  scatter: '/assets/sheets/dir_scatter.png',
  mortar: '/assets/sheets/dir_mortar.png',
};

// 4-direction isometric unit & hero sprite sheets ([SE, SW, NW, NE])
const DIR_UNIT_SHEETS: Record<string, string> = {
  kuangre: '/assets/sheets/unit_kuangre.png',
  duyan: '/assets/sheets/unit_duyan.png',
  judun: '/assets/sheets/unit_judun.png',
  jiake: '/assets/sheets/unit_jiake.png',
};

const DIR_HERO_SHEETS: Record<string, string> = {
  iron: '/assets/sheets/hero_iron.png',
};

function screenVecToDir4(dx: number, dy: number): number {
  if (dx >= 0 && dy >= 0) return 0; // SE (down-right)
  if (dx < 0 && dy >= 0) return 1;  // SW (down-left)
  if (dx < 0 && dy < 0) return 2;   // NW (up-left)
  return 3;                         // NE (up-right)
}

function hashSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export class IsoRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private images = new Map<string, HTMLImageElement>();
  private unitMotion = new Map<number, { sx: number; sy: number; dir: number }>();

  camX = 0;
  camY = 0;
  zoom = 1;
  hoverGrid: { x: number; y: number } | null = null;
  selectedBuildingId: string | null = null;
  placingKind: BuildingKind | null = null;
  movingBuildingId: string | null = null;

  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private camStartX = 0;
  private camStartY = 0;
  private movedPx = 0;

  onGridClick?: (gx: number, gy: number) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.resize();
    this.centerCamera();
    this.bindEvents();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  centerCamera() {
    this.camX = window.innerWidth / 2;
    this.camY = window.innerHeight / 2 - (MAP_SIZE * TILE_H) / 2 + 20;
    this.zoom = 1;
  }

  private getImage(url: string): HTMLImageElement | null {
    let img = this.images.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      this.images.set(url, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  gridToScreen(gx: number, gy: number): { sx: number; sy: number } {
    const sx = (gx - gy) * (TILE_W / 2) * this.zoom + this.camX;
    const sy = (gx + gy) * (TILE_H / 2) * this.zoom + this.camY;
    return { sx, sy };
  }

  screenToGrid(sx: number, sy: number): { gx: number; gy: number } {
    const rx = (sx - this.camX) / this.zoom;
    const ry = (sy - this.camY) / this.zoom;
    const gx = (rx / (TILE_W / 2) + ry / (TILE_H / 2)) / 2;
    const gy = (ry / (TILE_H / 2) - rx / (TILE_W / 2)) / 2;
    return { gx, gy };
  }

  private bindEvents() {
    window.addEventListener('resize', () => this.resize());

    this.canvas.addEventListener('mousedown', (e) => {
      this.dragging = true;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.camStartX = this.camX;
      this.camStartY = this.camY;
      this.movedPx = 0;
    });

    window.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const { gx, gy } = this.screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
      this.hoverGrid = { x: Math.floor(gx), y: Math.floor(gy) };

      if (this.dragging) {
        const dx = e.clientX - this.dragStartX;
        const dy = e.clientY - this.dragStartY;
        this.movedPx = Math.hypot(dx, dy);
        this.camX = this.camStartX + dx;
        this.camY = this.camStartY + dy;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.movedPx < 6 && e.target === this.canvas && this.onGridClick) {
        const rect = this.canvas.getBoundingClientRect();
        const { gx, gy } = this.screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
        this.onGridClick(gx, gy);
      }
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        const nextZoom = Math.max(0.55, Math.min(2.0, this.zoom * factor));
        const mx = e.clientX;
        const my = e.clientY;
        this.camX = mx - ((mx - this.camX) / this.zoom) * nextZoom;
        this.camY = my - ((my - this.camY) / this.zoom) * nextZoom;
        this.zoom = nextZoom;
      },
      { passive: false },
    );
  }

  private drawDiamond(gx: number, gy: number, w: number, h: number, fill: string, stroke?: string) {
    const p1 = this.gridToScreen(gx, gy);
    const p2 = this.gridToScreen(gx + w, gy);
    const p3 = this.gridToScreen(gx + w, gy + h);
    const p4 = this.gridToScreen(gx, gy + h);
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.lineTo(p3.sx, p3.sy);
    ctx.lineTo(p4.sx, p4.sy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  private drawTerrain(isBattle: boolean) {
    const ctx = this.ctx;
    ctx.fillStyle = '#2d4b13';
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);

    // Full 40x40 grass meadow
    this.drawDiamond(0, 0, MAP_SIZE, MAP_SIZE, '#589122', '#82bd42');
    // Buildable inner 36x36 zone
    this.drawDiamond(2, 2, MAP_SIZE - 4, MAP_SIZE - 4, '#629d27', isBattle ? '#facc15' : 'rgba(255,255,255,0.22)');

    // Subtle 2-cell checkerboard stripes for crisp isometric depth
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    for (let i = 2; i <= MAP_SIZE - 2; i += 2) {
      const a = this.gridToScreen(i, 2);
      const b = this.gridToScreen(i, MAP_SIZE - 2);
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.stroke();
      const c = this.gridToScreen(2, i);
      const d = this.gridToScreen(MAP_SIZE - 2, i);
      ctx.beginPath(); ctx.moveTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy); ctx.stroke();
    }
  }

  private drawBuildingSprite(
    id: string,
    kind: BuildingKind,
    level: number,
    x: number,
    y: number,
    w: number,
    h: number,
    hp?: number,
    maxHp?: number,
    stored?: number,
    selected?: boolean,
    sealed?: boolean,
    aimDir?: number,
  ) {
    const ctx = this.ctx;
    const now = performance.now();
    this.drawDiamond(
      x,
      y,
      w,
      h,
      selected ? 'rgba(250, 204, 21, 0.35)' : 'rgba(15, 23, 42, 0.12)',
      selected ? '#fde047' : 'rgba(255,255,255,0.14)',
    );

    const center = this.gridToScreen(x + w / 2, y + h / 2);
    const scaleFactor = kind === 'hq' ? 0.92 : kind === 'wall' ? 0.85 : 0.84;
    const drawW = Math.max(w, h) * TILE_W * scaleFactor * this.zoom;

    // Soft isometric ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    ctx.beginPath();
    ctx.ellipse(center.sx, center.sy + 3 * this.zoom, drawW * 0.44, drawW * 0.21, 0, 0, Math.PI * 2);
    ctx.fill();

    const animSheetUrl = ANIM_BUILDING_SHEETS[kind];
    const dirSheetUrl = DIR_TURRET_SHEETS[kind];
    const animSheet = animSheetUrl ? this.getImage(animSheetUrl) : null;
    const dirSheet = dirSheetUrl ? this.getImage(dirSheetUrl) : null;

    if (animSheet) {
      const fh = animSheet.naturalHeight;
      const frameCount = Math.max(1, Math.round(animSheet.naturalWidth / fh));
      const fw = animSheet.naturalWidth / frameCount;
      const frameMs = frameCount >= 16 ? 45 : 220;
      const phase = hashSeed(id) % frameCount;
      const frameIdx = (Math.floor(now / frameMs) + phase) % frameCount;
      const drawH = drawW * (fh / fw);
      ctx.drawImage(animSheet, frameIdx * fw, 0, fw, fh, center.sx - drawW / 2, center.sy - drawH * 0.72, drawW, drawH);
    } else if (dirSheet) {
      const fw = dirSheet.naturalWidth / 4;
      const fh = dirSheet.naturalHeight;
      const phase = hashSeed(id) % 4;
      const dirIdx = aimDir !== undefined ? aimDir : (Math.floor(now / 2200) + phase) % 4;
      const drawH = drawW * (fh / fw);
      ctx.drawImage(dirSheet, dirIdx * fw, 0, fw, fh, center.sx - drawW / 2, center.sy - drawH * 0.72, drawW, drawH);
    } else {
      const spriteName = kind === 'hq' && level >= 5 ? 'hq_high' : BUILDING_CATALOG[kind].spriteKey;
      const img = this.getImage(`/assets/sprites/bld_${spriteName}.png`);
      if (img) {
        const aspect = img.naturalHeight / img.naturalWidth;
        const drawH = drawW * aspect;
        ctx.drawImage(img, center.sx - drawW / 2, center.sy - drawH * 0.72, drawW, drawH);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.fillRect(center.sx - 12, center.sy - 20, 24, 20);
      }
    }

    // Level tag
    if (kind !== 'wall' && kind !== 'mine' && kind !== 'air_mine') {
      ctx.font = `700 ${Math.max(10, Math.round(11 * this.zoom))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(center.sx - 26 * this.zoom, center.sy + 6 * this.zoom, 52 * this.zoom, 14 * this.zoom);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`${BUILDING_CATALOG[kind].name} ${level}`, center.sx, center.sy + 17 * this.zoom);
    }

    // Uncollected resource bubble in base mode
    if (stored && stored >= 50) {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(center.sx, center.sy - drawW * 0.68, 10 * this.zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.font = `700 ${Math.max(9, Math.round(10 * this.zoom))}px sans-serif`;
      ctx.fillText('+', center.sx, center.sy - drawW * 0.68 + 4 * this.zoom);
    }

    // HP bar in battle mode
    if (hp !== undefined && maxHp !== undefined && hp < maxHp) {
      const bw = 38 * this.zoom;
      const bh = 5 * this.zoom;
      const bx = center.sx - bw / 2;
      const by = center.sy - drawW * 0.6;
      ctx.fillStyle = '#111827';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = hp / maxHp > 0.5 ? '#22c55e' : '#ef4444';
      ctx.fillRect(bx, by, bw * Math.max(0, hp / maxHp), bh);
    }

    if (sealed) {
      ctx.fillStyle = '#ef4444';
      ctx.font = `700 ${Math.round(11 * this.zoom)}px sans-serif`;
      ctx.fillText('已封碉堡', center.sx, center.sy - drawW * 0.72);
    }
  }

  renderBase(base: PlayerBaseState) {
    this.drawTerrain(false);

    // Draw selected tower range ring
    if (this.selectedBuildingId) {
      const sb = base.buildings.find((b) => b.id === this.selectedBuildingId);
      if (sb) {
        const stats = getBuildingStats(sb.kind, sb.level);
        const cat = BUILDING_CATALOG[sb.kind];
        if (stats.rangeCells > 0) {
          const [w, h] = cat.footprint;
          const c = this.gridToScreen(sb.x + w / 2, sb.y + h / 2);
          const rx = stats.rangeCells * (TILE_W / 2) * 1.41 * this.zoom;
          const ry = stats.rangeCells * (TILE_H / 2) * 1.41 * this.zoom;
          this.ctx.beginPath();
          this.ctx.ellipse(c.sx, c.sy, rx, ry, 0, 0, Math.PI * 2);
          this.ctx.fillStyle = 'rgba(59, 130, 246, 0.14)';
          this.ctx.fill();
          this.ctx.strokeStyle = '#60a5fa';
          this.ctx.lineWidth = 2;
          this.ctx.stroke();

          if (cat.minRangeCells > 0) {
            const irx = cat.minRangeCells * (TILE_W / 2) * 1.41 * this.zoom;
            const iry = cat.minRangeCells * (TILE_H / 2) * 1.41 * this.zoom;
            this.ctx.beginPath();
            this.ctx.ellipse(c.sx, c.sy, irx, iry, 0, 0, Math.PI * 2);
            this.ctx.strokeStyle = '#ef4444';
            this.ctx.setLineDash([6, 4]);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
          }
        }
      }
    }

    // Sort buildings by isometric depth
    const sorted = [...base.buildings].sort((a, b) => a.x + a.y - (b.x + b.y));
    for (const b of sorted) {
      const [w, h] = BUILDING_CATALOG[b.kind].footprint;
      this.drawBuildingSprite(b.id, b.kind, b.level, b.x, b.y, w, h, undefined, undefined, b.stored, b.id === this.selectedBuildingId);
    }

    // Placement or Move preview
    const previewKind = this.placingKind || (this.movingBuildingId ? base.buildings.find((b) => b.id === this.movingBuildingId)?.kind : null);
    if (previewKind && this.hoverGrid) {
      const [w, h] = BUILDING_CATALOG[previewKind].footprint;
      const check = canPlaceBuilding(base, previewKind, this.hoverGrid.x, this.hoverGrid.y, this.movingBuildingId || undefined);
      this.drawDiamond(
        this.hoverGrid.x,
        this.hoverGrid.y,
        w,
        h,
        check.ok ? 'rgba(34, 197, 94, 0.45)' : 'rgba(239, 68, 68, 0.45)',
        check.ok ? '#86efac' : '#fca5a5',
      );
    }
  }

  renderBattle(sim: BattleSimulation) {
    this.drawTerrain(true);

    // Draw non-destroyed buildings (hide un-triggered mines!)
    const sortedBlds = [...sim.buildings].sort((a, b) => a.x + a.y - (b.x + b.y));
    for (const b of sortedBlds) {
      if (b.destroyed) {
        if (b.kind !== 'wall' && b.kind !== 'mine' && b.kind !== 'air_mine') {
          this.drawDiamond(b.x, b.y, b.w, b.h, 'rgba(30, 27, 24, 0.55)', 'rgba(0,0,0,0.4)');
        }
        continue;
      }
      if ((b.kind === 'mine' || b.kind === 'air_mine') && !b.triggered) continue;
      let aimDir: number | undefined;
      if (DIR_TURRET_SHEETS[b.kind]) {
        const bc = this.gridToScreen(b.x + b.w / 2, b.y + b.h / 2);
        let bestDist = Infinity;
        let bestVec: { dx: number; dy: number } | null = null;
        for (const u of sim.units) {
          if (u.dead || u.team !== 'attacker') continue;
          const up = this.gridToScreen(u.x, u.y);
          const dx = up.sx - bc.sx;
          const dy = up.sy - bc.sy;
          const d = dx * dx + dy * dy;
          if (d < bestDist) {
            bestDist = d;
            bestVec = { dx, dy };
          }
        }
        if (bestVec) aimDir = screenVecToDir4(bestVec.dx, bestVec.dy);
      }
      this.drawBuildingSprite(b.id, b.kind, b.level, b.x, b.y, b.w, b.h, b.hp, b.maxHp, undefined, false, b.sealed, aimDir);
    }

    // Draw live units & heroes with 4-direction sprite sheets & stride animation
    const sortedUnits = sim.units.filter((u) => !u.dead).sort((a, b) => a.x + a.y - (b.x + b.y));
    const ctx = this.ctx;
    const now = performance.now();
    for (const u of sortedUnits) {
      const pos = this.gridToScreen(u.x, u.y);
      const prev = this.unitMotion.get(u.uid);
      let dir = prev?.dir ?? 0;
      let moving = false;
      if (prev) {
        const mdx = pos.sx - prev.sx;
        const mdy = pos.sy - prev.sy;
        if (mdx * mdx + mdy * mdy > 0.25) {
          dir = screenVecToDir4(mdx, mdy);
          moving = true;
        }
      }
      this.unitMotion.set(u.uid, { sx: pos.sx, sy: pos.sy, dir });

      const phase = (u.uid % 100) * 0.1;
      const bob = moving ? Math.abs(Math.sin(now * 0.015 + phase)) * 4.5 * this.zoom : 0;
      const atkPulse = u.isAttacking ? Math.sin(now * 0.025 + phase) * 2.2 * this.zoom : 0;
      const airOffset = u.isAir ? -22 * this.zoom : 0;
      const size = (u.isHero ? 58 : 42) * this.zoom;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(pos.sx, pos.sy + 2 * this.zoom, size * 0.32, size * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      if (u.stealthWhileMoving && !u.isAttacking) ctx.globalAlpha = 0.4;

      const sheetUrl = u.isHero ? DIR_HERO_SHEETS[u.entityId] : DIR_UNIT_SHEETS[u.entityId];
      const sheet = sheetUrl ? this.getImage(sheetUrl) : null;
      if (sheet) {
        const fw = sheet.naturalWidth / 4;
        const fh = sheet.naturalHeight;
        ctx.drawImage(
          sheet,
          dir * fw,
          0,
          fw,
          fh,
          pos.sx - size / 2 + atkPulse * 0.5,
          pos.sy - size * 0.88 + airOffset - bob,
          size,
          size,
        );
      } else {
        const imgUrl = u.isHero && HERO_SPRITE_FILES[u.entityId]
          ? `/assets/sprites/${HERO_SPRITE_FILES[u.entityId]}`
          : UNIT_PORTRAIT_FILES[u.entityId]
          ? `/assets/units/${UNIT_PORTRAIT_FILES[u.entityId]}`
          : null;
        const img = imgUrl ? this.getImage(imgUrl) : null;
        if (img) {
          ctx.drawImage(img, pos.sx - size / 2, pos.sy - size + airOffset - bob, size, size);
        } else {
          ctx.fillStyle = u.team === 'attacker' ? '#38bdf8' : '#f97316';
          ctx.beginPath();
          ctx.arc(pos.sx, pos.sy - 10 + airOffset, size * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Unit HP bar
      const bw = (u.isHero ? 38 : 22) * this.zoom;
      const bh = 4 * this.zoom;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(pos.sx - bw / 2, pos.sy - size - 6 + airOffset, bw, bh);
      ctx.fillStyle = u.team === 'attacker' ? (u.isHero ? '#a855f7' : '#38bdf8') : '#f97316';
      ctx.fillRect(pos.sx - bw / 2, pos.sy - size - 6 + airOffset, bw * Math.max(0, u.hp / u.maxHp), bh);
    }

    // Draw combat effects
    for (const ef of sim.effects) {
      const a = this.gridToScreen(ef.x1, ef.y1);
      const b = this.gridToScreen(ef.x2, ef.y2);
      ctx.save();
      if (ef.type === 'explosion') {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.45)';
        ctx.beginPath();
        ctx.arc(b.sx, b.sy, 22 * this.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (ef.type === 'tesla') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy - 18 * this.zoom);
        ctx.lineTo((a.sx + b.sx) / 2 + 8, (a.sy + b.sy) / 2 - 12);
        ctx.lineTo(b.sx, b.sy - 8 * this.zoom);
        ctx.stroke();
      } else {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = ef.type === 'beam' ? 3 : 2;
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy - 14 * this.zoom);
        ctx.lineTo(b.sx, b.sy - 10 * this.zoom);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
