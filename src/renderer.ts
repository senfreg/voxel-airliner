/* ---------------------------------------------------------------
 * renderer.ts — 体素方块渲染器
 * 自实现：世界→相机变换、透视投影、背面剔除、画家算法排序、
 * 面明暗 + 距离雾。零依赖，纯 Canvas2D。
 * ------------------------------------------------------------- */
namespace MF {
  /** 一个可渲染的轴对齐/带欧拉旋转的立方体 */
  export interface Box {
    cx: number; cy: number; cz: number;   // 中心
    hx: number; hy: number; hz: number;   // 半尺寸
    color: string;
    rotX?: number; rotY?: number; rotZ?: number; // 度
    /** 超过该距离不绘制（小物件 LOD） */
    far?: number;
    /** 不参与雾化（HUD 类物体不常用） */
    noFog?: boolean;
    /** 柔光物体（云）：削弱明暗对比 */
    soft?: boolean;
  }

  export interface CamState {
    x: number; y: number; z: number;
    yaw: number;    // 度，0 = 朝 -Z（正北）
    pitch: number;  // 度，正 = 抬头
    roll: number;   // 度，正 = 右压坡度
    fov: number;    // 垂直视场角
  }

  interface RFace {
    d: number;
    xs: number[];
    ys: number[];
    fill: string;
  }

  export class Renderer {
    ctx: CanvasRenderingContext2D;
    W: number;
    H: number;
    cam: CamState = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: FOV_DEG };

    private focal = 500;
    private sx = 0; private cxw = 0;   // sin/cos yaw
    private sp = 0; private cp = 1;    // sin/cos pitch
    private sr = 0; private cr = 1;    // sin/cos roll
    private fogR = 220; private fogG = 240; private fogB = 255;

    private list: RFace[] = [];
    private count = 0;
    private boxCount = 0;

    constructor(ctx: CanvasRenderingContext2D, w: number, h: number) {
      this.ctx = ctx;
      this.W = w;
      this.H = h;
      const fc = hexToRgb(COL.skyHorizon);
      this.fogR = fc[0]; this.fogG = fc[1]; this.fogB = fc[2];
    }

    /* ---------- 每帧准备 ---------- */
    begin(cam: CamState): void {
      this.cam = cam;
      this.count = 0;
      this.boxCount = 0;
      this.focal = (this.H * 0.5) / Math.tan(deg2rad(cam.fov * 0.5));
      const y = deg2rad(cam.yaw);
      this.sx = Math.sin(y); this.cxw = Math.cos(y);
      const p = deg2rad(cam.pitch);
      this.sp = Math.sin(p); this.cp = Math.cos(p);
      const r = deg2rad(cam.roll);
      this.sr = Math.sin(r); this.cr = Math.cos(r);
    }

    /** 世界点 → 相机空间（+Z 为前方） */
    toCam(x: number, y: number, z: number): Vec3 {
      const dx = x - this.cam.x;
      const dy = y - this.cam.y;
      const dz = z - this.cam.z;

      const right = dx * this.cxw + dz * this.sx;
      const fwdRaw = dx * this.sx - dz * this.cxw;
      const upRaw = dy;

      const up2 = upRaw * this.cp - fwdRaw * this.sp;
      const fwd2 = upRaw * this.sp + fwdRaw * this.cp;

      return {
        x: right * this.cr + up2 * this.sr,
        y: -right * this.sr + up2 * this.cr,
        z: fwd2,
      };
    }

    /** 方向向量 → 相机空间（无平移） */
    dirToCam(dx: number, dy: number, dz: number): Vec3 {
      const right = dx * this.cxw + dz * this.sx;
      const fwdRaw = dx * this.sx - dz * this.cxw;
      const up2 = dy * this.cp - fwdRaw * this.sp;
      const fwd2 = dy * this.sp + fwdRaw * this.cp;
      return {
        x: right * this.cr + up2 * this.sr,
        y: -right * this.sr + up2 * this.cr,
        z: fwd2,
      };
    }

    /** 相机空间 → 屏幕；返回 null 表示在近平面之后 */
    toScreen(c: Vec3): { x: number; y: number } | null {
      if (c.z <= NEAR_Z) return null;
      const k = this.focal / c.z;
      return { x: this.W * 0.5 + c.x * k, y: this.H * 0.5 - c.y * k };
    }

    /** 供 HUD 用：世界点投影到屏幕 */
    project(x: number, y: number, z: number): { x: number; y: number; z: number } | null {
      const c = this.toCam(x, y, z);
      if (c.z <= NEAR_Z) return null;
      const k = this.focal / c.z;
      return { x: this.W * 0.5 + c.x * k, y: this.H * 0.5 - c.y * k, z: c.z };
    }

    /* ---------- 天空 ---------- */
    drawSky(timeSec: number): void {
      const g = this.ctx.createLinearGradient(0, 0, 0, this.H);
      g.addColorStop(0, COL.skyTop);
      g.addColorStop(0.55, COL.skyMid);
      g.addColorStop(1, COL.skyHorizon);
      this.ctx.fillStyle = g;
      this.ctx.fillRect(0, 0, this.W, this.H);

      // 太阳光晕（位置由偏航角决定，产生飞行动感）
      const yawShift = normDeg(this.cam.yaw) / 180;
      const sunX = this.W * (0.72 - yawShift * 0.55);
      const sunY = this.H * 0.20 - this.cam.pitch * 2.2;
      const halo = this.ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
      halo.addColorStop(0, "rgba(255,250,214,0.95)");
      halo.addColorStop(0.25, "rgba(255,246,200,0.35)");
      halo.addColorStop(1, "rgba(255,246,200,0)");
      this.ctx.fillStyle = halo;
      this.ctx.beginPath();
      this.ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
      this.ctx.fill();
    }

    /* ---------- 画一个方块 ---------- */
    drawBox(b: Box): void {
      if (b.far !== undefined) {
        const dx = b.cx - this.cam.x, dz = b.cz - this.cam.z;
        if (dx * dx + dz * dz > b.far * b.far) return;
      }
      this.boxCount++;

      const rot = eulerMat(b.rotX || 0, b.rotY || 0, b.rotZ || 0);
      const local: number[][] = [
        [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
        [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      ];
      const wc: Vec3[] = [];
      const cc: Vec3[] = [];
      let anyVisible = false;

      for (let i = 0; i < 8; i++) {
        const lx = local[i][0] * b.hx;
        const ly = local[i][1] * b.hy;
        const lz = local[i][2] * b.hz;
        const rx = rot[0] * lx + rot[1] * ly + rot[2] * lz;
        const ry = rot[3] * lx + rot[4] * ly + rot[5] * lz;
        const rz = rot[6] * lx + rot[7] * ly + rot[8] * lz;
        const wx = b.cx + rx, wy = b.cy + ry, wz = b.cz + rz;
        wc.push({ x: wx, y: wy, z: wz });

        const c = this.toCam(wx, wy, wz);
        cc.push(c);
        if (c.z > NEAR_Z) anyVisible = true;
      }
      if (!anyVisible) return;

      const base = hexToRgb(b.color);

      // 6 个面：顶点索引 + 局部法线 + 明暗系数
      const faces: number[][] = [
        [1, 2, 6, 5], [0, 4, 7, 3], [3, 7, 6, 2],
        [0, 1, 5, 4], [4, 5, 6, 7], [0, 3, 2, 1],
      ];
      const normals: number[][] = [
        [1, 0, 0], [-1, 0, 0], [0, 1, 0],
        [0, -1, 0], [0, 0, 1], [0, 0, -1],
      ];
      const shade = b.soft
        ? [0.98, 0.96, 1.0, 0.9, 0.97, 0.99]
        : [0.88, 0.76, 1.0, 0.68, 0.81, 0.93];

      for (let f = 0; f < 6; f++) {
        const idx = faces[f];
        const nLocal = normals[f];

        // 旋转后的世界法线
        const nx = rot[0] * nLocal[0] + rot[1] * nLocal[1] + rot[2] * nLocal[2];
        const ny = rot[3] * nLocal[0] + rot[4] * nLocal[1] + rot[5] * nLocal[2];
        const nz = rot[6] * nLocal[0] + rot[7] * nLocal[1] + rot[8] * nLocal[2];
        const nc = this.dirToCam(nx, ny, nz);

        // 面中心（相机空间，未裁剪）
        let mx = 0, my = 0, mz = 0;
        for (let i = 0; i < 4; i++) {
          const c = cc[idx[i]];
          mx += c.x; my += c.y; mz += c.z;
        }
        mx *= 0.25; my *= 0.25; mz *= 0.25;

        // 背面剔除
        if (nc.x * mx + nc.y * my + nc.z * mz >= 0) continue;

        // 近平面裁剪：大块地面/海面必须裁，否则整块被丢
        let poly: Vec3[] = [cc[idx[0]], cc[idx[1]], cc[idx[2]], cc[idx[3]]];
        poly = clipNear(poly, NEAR_Z);
        if (poly.length < 3) continue;

        // 投影（超大坐标钳制，避免 Canvas 抖动）
        const n = poly.length;
        const xs: number[] = new Array(n);
        const ys: number[] = new Array(n);
        let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
        let nearZ = 1e9;
        for (let i = 0; i < n; i++) {
          const c = poly[i];
          if (c.z < nearZ) nearZ = c.z;
          const kk = this.focal / c.z;
          const px = clamp(this.W * 0.5 + c.x * kk, -30000, 30000);
          const py = clamp(this.H * 0.5 - c.y * kk, -30000, 30000);
          xs[i] = px; ys[i] = py;
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
        if (maxX < -40 || minX > this.W + 40 || maxY < -40 || minY > this.H + 40) continue;

        // 明暗
        let s = shade[f];
        // 追加一点主光方向差异，让同朝向方块有层次
        s *= 0.94 + 0.06 * (ny * 0.5 + 0.5);
        let r = base[0] * s, g = base[1] * s, bl = base[2] * s;

        // 雾
        if (!b.noFog) {
          const t = clamp((nearZ - FOG_START) / (FOG_END - FOG_START), 0, 1);
          r = r + (this.fogR - r) * t;
          g = g + (this.fogG - g) * t;
          bl = bl + (this.fogB - bl) * t;
        }

        this.pushFace(mz, xs, ys, rgbToCss(r, g, bl));
      }
    }

    private pushFace(d: number, xs: number[], ys: number[], fill: string): void {
      let f = this.list[this.count];
      if (!f) {
        f = { d: 0, xs: [], ys: [], fill: "#fff" };
        this.list[this.count] = f;
      }
      f.d = d;
      f.xs = xs;
      f.ys = ys;
      f.fill = fill;
      this.count++;
    }

    /* ---------- 排序 + 输出 ---------- */
    flush(): void {
      const arr = this.list.slice(0, this.count);
      arr.sort((a, b) => b.d - a.d);

      const ctx = this.ctx;
      ctx.lineJoin = "round";
      for (let i = 0; i < arr.length; i++) {
        const f = arr[i];
        const n = f.xs.length;
        ctx.beginPath();
        ctx.moveTo(f.xs[0], f.ys[0]);
        for (let k = 1; k < n; k++) ctx.lineTo(f.xs[k], f.ys[k]);
        ctx.closePath();
        ctx.fillStyle = f.fill;
        ctx.fill();
        // 用同色描边封住方块之间的细小缝隙
        ctx.strokeStyle = f.fill;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }

    get faceCount(): number { return this.count; }
    get drawnBoxes(): number { return this.boxCount; }
  }

  /** 近平面裁剪（Sutherland–Hodgman，只裁 z >= near 一侧） */
  export function clipNear(poly: Vec3[], near: number): Vec3[] {
    const out: Vec3[] = [];
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      const aIn = a.z >= near;
      const bIn = b.z >= near;
      if (aIn) out.push(a);
      if (aIn !== bIn) {
        const t = (near - a.z) / (b.z - a.z);
        out.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          z: near,
        });
      }
    }
    return out;
  }
}
