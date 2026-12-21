/* ---------------------------------------------------------------
 * hud.ts — HUD 与驾驶舱仪表
 * 追尾视角：轻量 HUD（SPD/ALT/HDG + 目标环指示）
 * 驾驶舱视角：大尺寸点亮仪表（空速表、姿态仪、高度表、地形屏）
 * ------------------------------------------------------------- */
namespace MF {
  function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number,
                     w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  const FONT_BOLD = "bold 26px 'Segoe UI', system-ui, Arial, sans-serif";
  const FONT_NUM = "bold 40px 'Segoe UI', system-ui, Arial, sans-serif";
  const FONT_SMALL = "bold 15px 'Segoe UI', system-ui, Arial, sans-serif";
  const FONT_TINY = "12px 'Segoe UI', system-ui, Arial, sans-serif";

  /** 驾驶舱面板几何 */
  const PANEL = {
    x: 76, y: 466, w: 1128, h: 254,
    asi: { cx: 206, cy: 600, r: 76 },
    adi: { cx: 520, cy: 590, r: 96 },
    alt: { cx: 834, cy: 600, r: 76 },
    terrain: { x: 936, y: 486, w: 168, h: 118 },
    gear: { x: 936, y: 642 },
    throttle: { x: 116, y: 512, h: 158 },
  };

  export class Hud {
    ctx: CanvasRenderingContext2D;
    W: number;
    H: number;

    constructor(ctx: CanvasRenderingContext2D, w: number, h: number) {
      this.ctx = ctx;
      this.W = w;
      this.H = h;
    }

    draw(p: PlaneState, m: MissionState, view: ViewMode,
         rnd: Renderer, ring: { x: number; y: number; z: number; radius: number }): void {
      // 先画座舱框架，HUD 文字才不会被压住
      if (view === "cockpit") this.drawCockpitFrame();

      this.drawHeadingTape(p, view);
      this.drawMissionCard(m);

      if (view === "cockpit") this.drawPanel(p, ring);
      else this.drawChaseBlocks(p);

      this.drawWarnings(p, m);
      this.drawRingMarker(p, rnd, ring, view);
      this.drawTouchBanner(p);
      this.drawHelp(view);
    }

    /* ---------------- 顶部航向带 ---------------- */
    private drawHeadingTape(p: PlaneState, view: ViewMode): void {
      const ctx = this.ctx;
      const w = 520, h = 52;
      const x = (this.W - w) / 2;
      const y = view === "cockpit" ? 16 : 18;

      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "rgba(10,22,34,0.8)";
      roundRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRect(ctx, x, y, w, h, 10);
      ctx.clip();

      const pxPerDeg = 4.2;
      const hdg = p.heading;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let d = -70; d <= 70; d += 5) {
        const deg = Math.round(hdg / 5) * 5 + d;
        const sx = x + w / 2 + angleDiff(deg, hdg) * pxPerDeg;
        if (sx < x + 6 || sx > x + w - 6) continue;
        const norm = ((deg % 360) + 360) % 360;
        const major = norm % 30 === 0;
        ctx.strokeStyle = major ? "rgba(220,240,255,0.95)" : "rgba(180,215,240,0.55)";
        ctx.lineWidth = major ? 2.2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, y + h - 6);
        ctx.lineTo(sx, y + h - (major ? 20 : 12));
        ctx.stroke();

        if (major) {
          const label = norm === 0 ? "N" : norm === 90 ? "E" :
                        norm === 180 ? "S" : norm === 270 ? "W" :
                        String(norm / 10).padStart(2, "0");
          ctx.fillStyle = norm % 90 === 0 ? "#ffe07a" : "rgba(230,245,255,0.9)";
          ctx.font = FONT_SMALL;
          ctx.fillText(label, sx, y + 15);
        }
      }
      ctx.restore();

      // 中心指针
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(this.W / 2, y + 1);
      ctx.lineTo(this.W / 2 - 7, y - 7);
      ctx.lineTo(this.W / 2 + 7, y - 7);
      ctx.closePath();
      ctx.fill();

      // 当前航向读数（带子下方，不压刻度）
      ctx.fillStyle = "rgba(10,22,34,0.9)";
      roundRect(ctx, this.W / 2 - 34, y + h + 6, 68, 26, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,198,61,0.65)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = "#ffd166";
      ctx.font = "bold 18px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(Math.round(((p.heading % 360) + 360) % 360)).padStart(3, "0"),
        this.W / 2, y + h + 19);
    }

    /* ---------------- 任务卡 ---------------- */
    private drawMissionCard(m: MissionState): void {
      const ctx = this.ctx;
      const x = 26, y = 96, w = 366, h = 118;

      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.fillStyle = "rgba(8,20,32,0.93)";
      roundRect(ctx, x, y, w, h, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,198,61,0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = "left";
      ctx.textBaseline = "top";

      ctx.fillStyle = "#ffd166";
      ctx.font = FONT_SMALL;
      ctx.fillText("MISSION  ·  ROUND 1", x + 16, y + 12);

      ctx.fillStyle = "#f2fbff";
      ctx.font = FONT_BOLD;
      ctx.fillText(m.phase === "NAV" ? "THREAD THE GOLD RING" :
                   m.phase === "APPROACH" ? "FINAL APPROACH" :
                   m.phase === "LANDED" ? "LANDING COMPLETE" : "MISSION FAILED", x + 16, y + 34);

      ctx.fillStyle = "rgba(215,238,255,0.86)";
      ctx.font = "16px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.fillText(objectiveText(m), x + 16, y + 72);

      if (m.criteria.length) {
        ctx.fillStyle = "rgba(160,205,235,0.9)";
        ctx.font = FONT_TINY;
        ctx.fillText(m.criteria[0], x + 16, y + 96);
      }
    }

    /* ---------------- 追尾视角 HUD ---------------- */
    private drawChaseBlocks(p: PlaneState): void {
      const ctx = this.ctx;

      this.block(30, this.H - 186, 186, 74, "SPD", Math.round(p.speed * 1.944) + "", "KT");
      this.block(30, this.H - 102, 186, 74, "ALT", Math.round(p.agl) + "", "M AGL");

      const rx = this.W - 232;
      this.bar(rx, this.H - 186, 202, "FUEL", p.fuel / PLANE_CFG.fuelMax,
        p.fuel < 18 ? COL.red : "#4fc3f7");
      this.bar(rx, this.H - 134, 202, "DMG", p.damage / PLANE_CFG.damageMax,
        p.damage > 65 ? COL.red : COL.amber);

      const gearOn = p.gear > 0.9;
      const gearMoving = p.gear > 0.02 && p.gear < 0.9;
      ctx.fillStyle = gearOn ? "rgba(63,196,109,0.92)" :
                      gearMoving ? "rgba(255,180,58,0.92)" : "rgba(140,170,190,0.55)";
      roundRect(ctx, rx, this.H - 80, 202, 40, 8);
      ctx.fill();
      ctx.fillStyle = "#08131c";
      ctx.font = "bold 18px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(gearOn ? "GEAR DOWN" : gearMoving ? "GEAR MOVING" : "GEAR UP · G", rx + 101, this.H - 59);

      // 中心瞄准环
      ctx.strokeStyle = "rgba(230,248,255,0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.W / 2, this.H / 2 - 24, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(this.W / 2 - 26, this.H / 2 - 24);
      ctx.lineTo(this.W / 2 - 14, this.H / 2 - 24);
      ctx.moveTo(this.W / 2 + 14, this.H / 2 - 24);
      ctx.lineTo(this.W / 2 + 26, this.H / 2 - 24);
      ctx.stroke();
    }

    private block(x: number, y: number, w: number, h: number,
                  label: string, value: string, unit: string): void {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "rgba(8,20,32,0.78)";
      roundRect(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.strokeStyle = "rgba(120,190,235,0.4)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#8fc6e6";
      ctx.font = FONT_SMALL;
      ctx.fillText(label, x + 14, y + 9);

      ctx.fillStyle = "#f4fbff";
      ctx.font = FONT_NUM;
      ctx.fillText(value, x + 14, y + 24);
      const valueW = ctx.measureText(value).width;

      ctx.fillStyle = "#8fc6e6";
      ctx.font = FONT_TINY;
      ctx.fillText(unit, x + 18 + valueW, y + 52);
    }

    private bar(x: number, y: number, w: number, label: string, ratio: number, color: string): void {
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "rgba(8,20,32,0.78)";
      roundRect(ctx, x, y, w, 44, 9);
      ctx.fill();
      ctx.restore();

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#9fd0ea";
      ctx.font = FONT_TINY;
      ctx.fillText(label, x + 12, y + 15);

      ctx.fillStyle = "rgba(255,255,255,0.13)";
      roundRect(ctx, x + 58, y + 9, w - 72, 12, 6);
      ctx.fill();

      ctx.fillStyle = color;
      roundRect(ctx, x + 58, y + 9, Math.max(2, (w - 72) * clamp(ratio, 0, 1)), 12, 6);
      ctx.fill();

      ctx.fillStyle = "#e8f6ff";
      ctx.font = FONT_SMALL;
      ctx.textAlign = "right";
      ctx.fillText(Math.round(clamp(ratio, 0, 1) * 100) + "%", x + w - 12, y + 32);
    }

    /* ---------------- 驾驶舱框架 ---------------- */
    private drawCockpitFrame(): void {
      const ctx = this.ctx;
      ctx.save();

      // 左右 A 柱：上宽下窄，只覆盖风挡区域
      ctx.fillStyle = "rgba(13,20,29,0.96)";
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(58, 0); ctx.lineTo(14, 470); ctx.lineTo(0, 470);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(this.W, 0); ctx.lineTo(this.W - 58, 0);
      ctx.lineTo(this.W - 14, 470); ctx.lineTo(this.W, 470);
      ctx.closePath(); ctx.fill();

      // 顶部遮光罩
      ctx.fillStyle = "rgba(10,17,26,0.95)";
      ctx.fillRect(0, 0, this.W, 10);

      // 风挡玻璃反光
      const g = ctx.createLinearGradient(0, 0, this.W, 380);
      g.addColorStop(0, "rgba(255,255,255,0.10)");
      g.addColorStop(0.35, "rgba(255,255,255,0.02)");
      g.addColorStop(1, "rgba(255,255,255,0.07)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(58, 10); ctx.lineTo(this.W - 58, 10);
      ctx.lineTo(this.W - 14, 470); ctx.lineTo(14, 470);
      ctx.closePath(); ctx.fill();

      ctx.restore();
    }

    /* ---------------- 驾驶舱大仪表 ---------------- */
    private drawPanel(p: PlaneState, ring: { x: number; y: number; z: number }): void {
      const ctx = this.ctx;
      const P = PANEL;

      const g = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
      g.addColorStop(0, "#2d3a48");
      g.addColorStop(0.16, "#1b2530");
      g.addColorStop(1, "#0f161e");
      ctx.fillStyle = g;
      roundRect(ctx, P.x, P.y, P.w, P.h, 18);
      ctx.fill();
      ctx.strokeStyle = "rgba(120,165,195,0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = "rgba(190,220,240,0.16)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(P.x + 24, P.y + 6);
      ctx.lineTo(P.x + P.w - 24, P.y + 6);
      ctx.stroke();

      this.drawASI(p);
      this.drawADI(p);
      this.drawALT(p);
      this.drawTerrain(p, ring);
      this.drawThrottle(p);
      this.drawGearLights(p);
      this.drawPanelMeters(p);
    }

    private dialBase(cx: number, cy: number, r: number, label: string): void {
      const ctx = this.ctx;
      const g = ctx.createRadialGradient(cx, cy - r * 0.35, r * 0.1, cx, cy, r);
      g.addColorStop(0, "#15202a");
      g.addColorStop(1, "#05090d");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(150,190,215,0.6)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = "rgba(60,80,96,0.9)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(150,205,235,0.8)";
      ctx.font = FONT_TINY;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, cx, cy + r + 13);
    }

    private drawASI(p: PlaneState): void {
      const ctx = this.ctx;
      const { cx, cy, r } = PANEL.asi;
      this.dialBase(cx, cy, r, "AIRSPEED KT");
      const kt = p.speed * 1.944;

      ctx.save();
      ctx.translate(cx, cy);

      const arc = (v0: number, v1: number, color: string, w: number) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(0, 0, r - 10, deg2rad(-210 + (v0 / 260) * 240), deg2rad(-210 + (v1 / 260) * 240));
        ctx.stroke();
      };
      arc(60, 220, "rgba(80,210,140,0.85)", 5);
      arc(220, 250, "rgba(255,196,60,0.85)", 5);
      arc(250, 260, "rgba(226,74,65,0.9)", 5);

      for (let v = 0; v <= 260; v += 20) {
        const a = deg2rad(-210 + (v / 260) * 240);
        const major = v % 40 === 0;
        ctx.strokeStyle = "rgba(210,235,250,0.9)";
        ctx.lineWidth = major ? 2.2 : 1.1;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
        ctx.lineTo(Math.cos(a) * (r - (major ? 20 : 14)), Math.sin(a) * (r - (major ? 20 : 14)));
        ctx.stroke();
        if (major) {
          ctx.fillStyle = "rgba(214,240,255,0.9)";
          ctx.font = "bold 13px 'Segoe UI', system-ui, Arial, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(String(v), Math.cos(a) * (r - 33), Math.sin(a) * (r - 33));
        }
      }

      const a = deg2rad(-210 + clamp(kt / 260, 0, 1) * 240);
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r - 24), Math.sin(a) * (r - 24));
      ctx.stroke();
      ctx.restore();

      this.digitalWindow(cx, cy + r * 0.46, 74, String(Math.round(kt)));
    }

    private drawALT(p: PlaneState): void {
      const ctx = this.ctx;
      const { cx, cy, r } = PANEL.alt;
      this.dialBase(cx, cy, r, "ALTITUDE M");

      ctx.save();
      ctx.translate(cx, cy);
      for (let v = 0; v <= 10; v++) {
        const a = deg2rad(-210 + (v / 10) * 240);
        ctx.strokeStyle = "rgba(210,235,250,0.9)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 8), Math.sin(a) * (r - 8));
        ctx.lineTo(Math.cos(a) * (r - 19), Math.sin(a) * (r - 19));
        ctx.stroke();
        ctx.fillStyle = "rgba(214,240,255,0.85)";
        ctx.font = "bold 12px 'Segoe UI', system-ui, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(v), Math.cos(a) * (r - 32), Math.sin(a) * (r - 32));
      }
      const frac = (p.agl % 1000) / 1000;
      const a = deg2rad(-210 + frac * 240);
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (r - 23), Math.sin(a) * (r - 23));
      ctx.stroke();
      ctx.restore();

      this.digitalWindow(cx, cy + r * 0.46, 78, String(Math.round(p.agl)));

      // 升降速度带
      const vs = clamp(p.vy / 12, -1, 1);
      const bx = cx + r + 12, by = cy - 34, bh = 68;
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      roundRect(ctx, bx, by, 9, bh, 4);
      ctx.fill();
      const fillH = Math.abs(vs) * bh * 0.5;
      ctx.fillStyle = p.vy >= 0 ? "#3fc46d" : "#e34a41";
      roundRect(ctx, bx, p.vy >= 0 ? cy - fillH : cy, 9, Math.max(2, fillH), 4);
      ctx.fill();
    }

    private digitalWindow(cx: number, cy: number, w: number, text: string): void {
      const ctx = this.ctx;
      ctx.fillStyle = "#06121a";
      roundRect(ctx, cx - w / 2, cy - 14, w, 28, 5);
      ctx.fill();
      ctx.strokeStyle = "rgba(120,180,215,0.5)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#8dffd0";
      ctx.font = "bold 20px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, cx, cy);
    }

    private drawADI(p: PlaneState): void {
      const ctx = this.ctx;
      const { cx, cy, r } = PANEL.adi;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      ctx.translate(cx, cy);
      ctx.rotate(deg2rad(-p.roll));
      ctx.translate(0, p.pitch * 2.9);

      ctx.fillStyle = "#3d9de0";
      ctx.fillRect(-r * 2, -r * 4, r * 4, r * 4);
      ctx.fillStyle = "#8a6a3c";
      ctx.fillRect(-r * 2, 0, r * 4, r * 4);

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 1.8, 0);
      ctx.lineTo(r * 1.8, 0);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 2;
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.font = "bold 12px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let d = -30; d <= 30; d += 10) {
        if (d === 0) continue;
        const yy = -d * 2.9;
        const w = d % 20 === 0 ? 40 : 24;
        ctx.beginPath();
        ctx.moveTo(-w, yy);
        ctx.lineTo(w, yy);
        ctx.stroke();
        if (d % 20 === 0) {
          ctx.fillText(String(Math.abs(d)), w + 16, yy);
          ctx.fillText(String(Math.abs(d)), -w - 16, yy);
        }
      }
      ctx.restore();

      // 坡度刻度
      ctx.save();
      ctx.translate(cx, cy);
      for (let b = -60; b <= 60; b += 15) {
        const a = deg2rad(-90 + b);
        const long = b % 30 === 0;
        ctx.strokeStyle = "rgba(230,245,255,0.8)";
        ctx.lineWidth = long ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4));
        ctx.lineTo(Math.cos(a) * (r - (long ? 16 : 10)), Math.sin(a) * (r - (long ? 16 : 10)));
        ctx.stroke();
      }
      ctx.restore();

      // 固定机位符号
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 40, cy); ctx.lineTo(cx - 14, cy);
      ctx.moveTo(cx + 14, cy); ctx.lineTo(cx + 40, cy);
      ctx.moveTo(cx, cy - 7); ctx.lineTo(cx, cy + 7);
      ctx.stroke();

      ctx.strokeStyle = "rgba(160,205,235,0.7)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "rgba(150,205,235,0.8)";
      ctx.font = FONT_TINY;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ATTITUDE", cx, cy + r + 13);
    }

    /** 地形屏：跑道、海岸、目标环、本机位置 */
    private drawTerrain(p: PlaneState, ring: { x: number; y: number; z: number }): void {
      const ctx = this.ctx;
      const T = PANEL.terrain;

      ctx.fillStyle = "#04120c";
      roundRect(ctx, T.x, T.y, T.w, T.h, 8);
      ctx.fill();
      ctx.strokeStyle = "rgba(80,220,150,0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.save();
      roundRect(ctx, T.x + 3, T.y + 3, T.w - 6, T.h - 6, 6);
      ctx.clip();

      const mapX = (wx: number) => T.x + T.w / 2 + (wx / 3400) * (T.w / 2);
      const mapY = (wz: number) => T.y + T.h / 2 + ((wz - p.z) / 2400) * (T.h / 2);

      ctx.fillStyle = "rgba(20,80,130,0.6)";
      ctx.fillRect(T.x, T.y, mapX(WORLD_CFG.coastX) - T.x, T.h);
      ctx.fillStyle = "rgba(150,135,80,0.55)";
      ctx.fillRect(mapX(WORLD_CFG.coastX), T.y,
        mapX(WORLD_CFG.coastX + WORLD_CFG.beachW) - mapX(WORLD_CFG.coastX), T.h);
      ctx.fillStyle = "rgba(130,230,175,0.95)";
      ctx.fillRect(mapX(-RUNWAY.halfW), mapY(-RUNWAY.halfL),
        Math.max(2, mapX(RUNWAY.halfW) - mapX(-RUNWAY.halfW)),
        Math.max(3, mapY(RUNWAY.halfL) - mapY(-RUNWAY.halfL)));

      ctx.strokeStyle = "rgba(70,200,140,0.15)";
      ctx.lineWidth = 1;
      for (let gx = -3000; gx <= 3000; gx += 1000) {
        ctx.beginPath();
        ctx.moveTo(mapX(gx), T.y);
        ctx.lineTo(mapX(gx), T.y + T.h);
        ctx.stroke();
      }

      ctx.strokeStyle = "rgba(255,205,70,0.95)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mapX(ring.x), mapY(ring.z), 6, 0, Math.PI * 2);
      ctx.stroke();

      // 本机
      ctx.save();
      ctx.translate(mapX(p.x), mapY(p.z));
      ctx.rotate(deg2rad(p.heading));
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();

      ctx.fillStyle = "rgba(120,240,180,0.9)";
      ctx.font = "bold 10px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("TERRAIN", T.x + 7, T.y + 6);
      ctx.textAlign = "right";
      ctx.fillText(Math.round(p.agl) + "M", T.x + T.w - 7, T.y + 6);
    }

    private drawThrottle(p: PlaneState): void {
      const ctx = this.ctx;
      const T = PANEL.throttle;
      ctx.fillStyle = "#0a141c";
      roundRect(ctx, T.x, T.y, 22, T.h, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(140,185,215,0.5)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      const fillH = T.h * p.throttle;
      ctx.fillStyle = p.engineOut ? "#e34a41" : "#4fc3f7";
      roundRect(ctx, T.x + 3, T.y + T.h - fillH, 16, Math.max(2, fillH - 3), 4);
      ctx.fill();

      ctx.fillStyle = "#d8eefb";
      ctx.font = "bold 11px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("THR", T.x + 11, T.y - 16);
      ctx.fillText(String(Math.round(p.throttle * 100)), T.x + 11, T.y + T.h + 6);
    }

    private drawGearLights(p: PlaneState): void {
      const ctx = this.ctx;
      const G = PANEL.gear;
      const labels = ["N", "L", "R"];
      const on = p.gear > 0.9;
      const moving = p.gear > 0.02 && p.gear < 0.9;
      const col = on ? "#4ade80" : moving ? "#fbbf24" : "#64748b";

      ctx.fillStyle = "rgba(190,220,240,0.85)";
      ctx.font = "bold 10px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("GEAR  [G]", G.x + 34, G.y - 16);

      for (let i = 0; i < 3; i++) {
        const cx = G.x + i * 34;
        ctx.beginPath();
        ctx.arc(cx, G.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = col;
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.5)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = "rgba(200,225,240,0.85)";
        ctx.font = "10px 'Segoe UI', system-ui, Arial, sans-serif";
        ctx.fillText(labels[i], cx, G.y + 11);
      }
    }

    /** 地形屏下方的燃油 / 损伤条 */
    private drawPanelMeters(p: PlaneState): void {
      const ctx = this.ctx;
      const x = 936, w = 168;
      const rows: { label: string; v: number; color: string; y: number; text: string }[] = [
        {
          label: "FUEL", v: p.fuel / PLANE_CFG.fuelMax,
          color: p.fuel < 18 ? COL.red : "#4fc3f7", y: 682,
          text: Math.round(p.fuel) + "%",
        },
        {
          label: "DMG", v: p.damage / PLANE_CFG.damageMax,
          color: p.damage > 65 ? COL.red : COL.amber, y: 702,
          text: Math.round(p.damage) + "%",
        },
      ];

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        ctx.fillStyle = "rgba(190,220,240,0.6)";
        ctx.font = "10px 'Segoe UI', system-ui, Arial, sans-serif";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(r.label, x, r.y);

        ctx.fillStyle = "rgba(255,255,255,0.12)";
        roundRect(ctx, x + 34, r.y - 4, w - 66, 8, 4);
        ctx.fill();
        ctx.fillStyle = r.color;
        roundRect(ctx, x + 34, r.y - 4, Math.max(2, (w - 66) * clamp(r.v, 0, 1)), 8, 4);
        ctx.fill();

        ctx.fillStyle = "rgba(210,235,250,0.8)";
        ctx.textAlign = "right";
        ctx.fillText(r.text, x + w, r.y);
      }
    }

    /* ---------------- 告警灯 ---------------- */
    private drawWarnings(p: PlaneState, m: MissionState): void {
      const list: { text: string; color: string }[] = [];
      if (p.speed < PLANE_CFG.stallSpeed) list.push({ text: "STALL", color: COL.red });
      if (p.engineOut) list.push({ text: "ENGINE OUT", color: COL.red });
      if (p.fuel < 18 && !p.engineOut) list.push({ text: "FUEL LOW", color: COL.amber });
      if (p.damage > 60) list.push({ text: "DAMAGE", color: COL.amber });
      if (m.phase === "APPROACH" && p.gear < 0.9) list.push({ text: "GEAR UP", color: COL.amber });
      if (p.agl < 140 && p.vy < -9 && p.status === "FLYING") list.push({ text: "SINK RATE", color: COL.red });
      if (p.pitch < -12) list.push({ text: "NOSE DOWN", color: COL.amber });

      const ctx = this.ctx;
      for (let i = 0; i < list.length; i++) {
        const y = 96 + i * 38;
        ctx.font = "bold 16px 'Segoe UI', system-ui, Arial, sans-serif";
        const w = ctx.measureText(list[i].text).width + 44;
        const x = this.W - 34 - w;
        ctx.fillStyle = "rgba(8,18,28,0.86)";
        roundRect(ctx, x, y, w, 30, 6);
        ctx.fill();
        ctx.fillStyle = list[i].color;
        ctx.beginPath();
        ctx.arc(x + 13, y + 15, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4fbff";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.font = "bold 16px 'Segoe UI', system-ui, Arial, sans-serif";
        ctx.fillText(list[i].text, x + 24, y + 16);
      }
    }

    /* ---------------- 目标环标记 ---------------- */
    /** 顶部的目标环距离标签，不占用 3D 视野 */
    private drawRingTag(dist: number): void {
      const ctx = this.ctx;
      const label = "◎ RING " + dist + " M";
      ctx.font = "bold 14px 'Segoe UI', system-ui, Arial, sans-serif";
      const lw = ctx.measureText(label).width + 22;
      ctx.fillStyle = "rgba(8,18,28,0.55)";
      roundRect(ctx, this.W / 2 - lw / 2, 104, lw, 23, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(255,205,70,0.5)";
      ctx.lineWidth = 1;
      roundRect(ctx, this.W / 2 - lw / 2, 104, lw, 23, 6);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,222,130,0.98)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, this.W / 2, 116);
    }

    private drawRingMarker(p: PlaneState, rnd: Renderer,
                           ring: { x: number; y: number; z: number; radius: number },
                           view: ViewMode): void {
      const ctx = this.ctx;
      // 已经飞过目标环就不再提示
      const fw = forwardXZ(p.heading);
      if ((ring.x - p.x) * fw.x + (ring.z - p.z) * fw.z < 0) return;

      const proj = rnd.project(ring.x, ring.y, ring.z);
      const dist = Math.round(Math.sqrt(
        (p.x - ring.x) ** 2 + (p.y - ring.y) ** 2 + (p.z - ring.z) ** 2));

      const minY = 96, maxY = view === "cockpit" ? 420 : this.H - 120;

      if (proj && proj.x > 60 && proj.x < this.W - 60 && proj.y > minY && proj.y < maxY) {
        const s = 26;
        ctx.strokeStyle = "rgba(255,205,70,0.95)";
        ctx.lineWidth = 3;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (let i = 0; i < 4; i++) {
          const c = corners[i];
          ctx.beginPath();
          ctx.moveTo(proj.x + c[0] * s, proj.y + c[1] * s - c[1] * 9);
          ctx.lineTo(proj.x + c[0] * s, proj.y + c[1] * s);
          ctx.lineTo(proj.x + c[0] * s - c[0] * 9, proj.y + c[1] * s);
          ctx.stroke();
        }
        this.drawRingTag(dist);
      } else {
        const cx = this.W / 2, cy = (minY + maxY) / 2;
        let dx = 0, dy = 0;
        if (proj) { dx = proj.x - cx; dy = proj.y - cy; }
        else {
          const f = forwardXZ(p.heading);
          const rx = (ring.x - p.x), rz = (ring.z - p.z);
          const fwd = rx * f.x + rz * f.z;
          const right = rx * (-f.z) + rz * (f.x);
          dx = right; dy = -fwd;
        }
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = 1;
        const a = Math.atan2(dy, dx);
        const rad = Math.min(this.W, this.H) * 0.34;
        const px = clamp(cx + Math.cos(a) * rad, 50, this.W - 50);
        const py = clamp(cy + Math.sin(a) * rad * 0.75, minY + 20, maxY - 20);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(a);
        ctx.fillStyle = "rgba(255,205,70,0.95)";
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-10, 8);
        ctx.lineTo(-10, -8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = "rgba(255,225,140,0.9)";
        ctx.font = "bold 14px 'Segoe UI', system-ui, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(dist + "M", px, py + 20);
      }
    }

    /* ---------------- 着陆结果横幅 ---------------- */
    private drawTouchBanner(p: PlaneState): void {
      if (!p.touchdown || p.touchTimer <= 0) return;
      const ctx = this.ctx;
      const t = p.touchdown;
      const good = t.kind === "PERFECT";
      const bad = t.kind === "CRASH";

      ctx.save();
      ctx.globalAlpha = clamp(p.touchTimer, 0, 1);
      const w = 486, h = 88;
      const x = (this.W - w) / 2;
      const y = this.H * 0.272;

      ctx.fillStyle = "rgba(6,14,22,0.86)";
      roundRect(ctx, x, y, w, h, 14);
      ctx.fill();
      ctx.strokeStyle = good ? "rgba(74,222,128,0.9)" : bad ? "rgba(227,74,65,0.9)" : "rgba(255,180,58,0.9)";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = good ? "#7cf3a6" : bad ? "#ff9b93" : "#ffd166";
      ctx.font = "bold 32px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.fillText(t.kind === "PERFECT" ? "PERFECT LANDING" :
                   t.kind === "CRASH" ? "CRASHED" :
                   t.kind === "BELLY" ? "GEAR NOT DOWN" :
                   t.kind === "OFFRUNWAY" ? "OFF RUNWAY" : "HARD LANDING", this.W / 2, y + 34);

      ctx.fillStyle = "rgba(226,244,255,0.92)";
      ctx.font = "18px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.fillText(t.message + "   SINK " + t.sinkRate.toFixed(1) + " m/s", this.W / 2, y + 68);
      ctx.restore();
    }

    private drawHelp(view: ViewMode): void {
      const ctx = this.ctx;
      const hint = view === "chase"
        ? "W/S THROTTLE   A/D ROLL   ARROWS PITCH   G GEAR   C COCKPIT   R RESTART"
        : "C CHASE VIEW   G GEAR   W/S THROTTLE   ARROWS PITCH   A/D ROLL";
      ctx.font = "13px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";

      const w = ctx.measureText(hint).width + 30;
      const y = view === "cockpit" ? 458 : this.H - 12;
      ctx.fillStyle = "rgba(8,18,28,0.6)";
      roundRect(ctx, this.W / 2 - w / 2, y - 23, w, 25, 8);
      ctx.fill();

      ctx.fillStyle = "rgba(214,238,252,0.85)";
      ctx.fillText(hint, this.W / 2, y);
    }
  }
}
