"use strict";
/* ---------------------------------------------------------------
 * constants.ts — 全局配置：画布、配色、飞机参数、世界尺寸
 * 所有可调数值集中在这里，方便手感调整。
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    /** 逻辑画布尺寸，截图固定 1280x720 */
    MF.VIEW_W = 1280;
    MF.VIEW_H = 720;
    /** 垂直视场角（度） */
    MF.FOV_DEG = 66;
    MF.NEAR_Z = 0.8;
    MF.FOG_START = 900;
    MF.FOG_END = 4000;
    /** 主光方向（只用于面片明暗，不做阴影） */
    MF.SUN_DIR = { x: -0.42, y: 0.80, z: 0.43 };
    MF.COL = {
        skyTop: "#5fb4ee",
        skyMid: "#a8d9f7",
        skyHorizon: "#dcf0ff",
        sun: "#fff6cf",
        grass: "#6fbe59",
        grassDark: "#5aa647",
        grassLight: "#84cd68",
        sand: "#e8d9a4",
        sea: "#2f8ed6",
        seaDeep: "#1f74bd",
        runway: "#4b515a",
        runwayDark: "#3d434b",
        mark: "#f3f6fa",
        taxi: "#9aa2ab",
        tree: "#2e7a3d",
        treeLight: "#3f9a4d",
        trunk: "#7b5334",
        hill: "#549c5f",
        hillFar: "#6aa973",
        cloud: "#ffffff",
        cloudShade: "#dfeaf7",
        planeWhite: "#fbfdff",
        planeWing: "#e6edf6",
        planeShade: "#e2e9f2",
        planeBlue: "#2f6fd0",
        planeBlueDark: "#24589f",
        planeDark: "#28313d",
        planeWindow: "#1c3049",
        metal: "#c2cbd5",
        gear: "#3a424e",
        tire: "#22262c",
        gold: "#ffc63d",
        goldHot: "#ffe487",
        red: "#e34a41",
        green: "#3fc46d",
        amber: "#ffb43a",
        hudText: "#eaf6ff",
        hudDim: "#8fb8d4",
        panel: "#161f2b",
        panelEdge: "#39485a",
    };
    /** 飞机操纵与物理参数 */
    MF.PLANE_CFG = {
        maxThrust: 15.5, // 满油门加速度 m/s^2
        dragK: 0.00155, // 二次阻力
        dragC: 0.55, // 线性阻力
        stallSpeed: 27, // 失速速度 m/s
        maxSpeed: 108,
        pitchMax: 19, // 俯仰上限（度）
        rollMax: 34, // 坡度上限（度）
        pitchRate: 3.4, // 俯仰响应速率
        rollRate: 4.8, // 滚转响应速率
        throttleRate: 0.42, // 油门变化速率 /s
        fuelMax: 100,
        fuelBase: 0.05, // 怠速油耗 /s
        fuelPerThrottle: 0.21, // 满油门额外油耗 /s
        damageMax: 100,
        turnGain: 2.05, // 转弯增益
        gearTime: 2.2, // 起落架收放秒数
        contactGear: 6.55, // 起落架放下时的接地高度
        contactBelly: 3.5, // 机腹接地高度
    };
    /** 跑道 / 世界布局 */
    MF.RUNWAY = {
        cx: 0,
        cz: 0,
        halfW: 26,
        halfL: 1050,
        heading: 0, // 0 = 正北（-Z），进近方向
        elev: 1.2,
    };
    MF.WORLD_CFG = {
        groundSize: 9000,
        coastX: -820, // 海岸线，向西是海
        beachW: 120,
        /** 金色目标环 */
        ring: { x: 0, y: 96, z: 1600, radius: 56, segs: 30 },
        /** 初始位置：跑道北侧 2.8km、高度 320m */
        spawn: { x: 0, y: 320, z: 2850, heading: 0, speed: 74, throttle: 0.62 },
    };
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * math.ts — 向量、角度、欧拉旋转矩阵、可复现随机数
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    function v3(x = 0, y = 0, z = 0) { return { x, y, z }; }
    MF.v3 = v3;
    function clamp(v, lo, hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }
    MF.clamp = clamp;
    function lerp(a, b, t) {
        return a + (b - a) * t;
    }
    MF.lerp = lerp;
    /** 帧率无关的平滑插值系数 */
    function damp(dt, rate) {
        return 1 - Math.exp(-rate * dt);
    }
    MF.damp = damp;
    function deg2rad(d) { return d * Math.PI / 180; }
    MF.deg2rad = deg2rad;
    function rad2deg(r) { return r * 180 / Math.PI; }
    MF.rad2deg = rad2deg;
    /** 角度归一化到 [-180, 180) */
    function normDeg(a) {
        let r = a % 360;
        if (r >= 180)
            r -= 360;
        if (r < -180)
            r += 360;
        return r;
    }
    MF.normDeg = normDeg;
    /** 两个角度之间的最短差值 */
    function angleDiff(a, b) {
        return normDeg(a - b);
    }
    MF.angleDiff = angleDiff;
    function mat3Mul(a, b) {
        const o = new Array(9);
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                o[r * 3 + c] =
                    a[r * 3 + 0] * b[0 * 3 + c] +
                        a[r * 3 + 1] * b[1 * 3 + c] +
                        a[r * 3 + 2] * b[2 * 3 + c];
            }
        }
        return o;
    }
    MF.mat3Mul = mat3Mul;
    /** 欧拉角（度）→ 矩阵，顺序：先滚转 Z，再俯仰 X，最后偏航 Y */
    function eulerMat(rotX, rotY, rotZ) {
        const cx = Math.cos(deg2rad(rotX)), sx = Math.sin(deg2rad(rotX));
        const cy = Math.cos(deg2rad(rotY)), sy = Math.sin(deg2rad(rotY));
        const cz = Math.cos(deg2rad(rotZ)), sz = Math.sin(deg2rad(rotZ));
        const mx = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
        const my = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
        const mz = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];
        return mat3Mul(my, mat3Mul(mx, mz));
    }
    MF.eulerMat = eulerMat;
    function applyMat(m, v) {
        return {
            x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
            y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
            z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
        };
    }
    MF.applyMat = applyMat;
    /** 可复现伪随机（世界生成用，保证截图一致） */
    function makeRng(seed) {
        let a = seed >>> 0;
        return function () {
            a += 0x6D2B79F5;
            let t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    MF.makeRng = makeRng;
    /** 十六进制颜色 → [r,g,b] */
    function hexToRgb(hex) {
        const h = hex.replace("#", "");
        return [
            parseInt(h.substring(0, 2), 16),
            parseInt(h.substring(2, 4), 16),
            parseInt(h.substring(4, 6), 16),
        ];
    }
    MF.hexToRgb = hexToRgb;
    function rgbToCss(r, g, b) {
        return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
    }
    MF.rgbToCss = rgbToCss;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * renderer.ts — 体素方块渲染器
 * 自实现：世界→相机变换、透视投影、背面剔除、画家算法排序、
 * 面明暗 + 距离雾。零依赖，纯 Canvas2D。
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    class Renderer {
        constructor(ctx, w, h) {
            this.cam = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, fov: MF.FOV_DEG };
            this.focal = 500;
            this.sx = 0;
            this.cxw = 0; // sin/cos yaw
            this.sp = 0;
            this.cp = 1; // sin/cos pitch
            this.sr = 0;
            this.cr = 1; // sin/cos roll
            this.fogR = 220;
            this.fogG = 240;
            this.fogB = 255;
            this.list = [];
            this.count = 0;
            this.boxCount = 0;
            this.ctx = ctx;
            this.W = w;
            this.H = h;
            const fc = MF.hexToRgb(MF.COL.skyHorizon);
            this.fogR = fc[0];
            this.fogG = fc[1];
            this.fogB = fc[2];
        }
        /* ---------- 每帧准备 ---------- */
        begin(cam) {
            this.cam = cam;
            this.count = 0;
            this.boxCount = 0;
            this.focal = (this.H * 0.5) / Math.tan(MF.deg2rad(cam.fov * 0.5));
            const y = MF.deg2rad(cam.yaw);
            this.sx = Math.sin(y);
            this.cxw = Math.cos(y);
            const p = MF.deg2rad(cam.pitch);
            this.sp = Math.sin(p);
            this.cp = Math.cos(p);
            const r = MF.deg2rad(cam.roll);
            this.sr = Math.sin(r);
            this.cr = Math.cos(r);
        }
        /** 世界点 → 相机空间（+Z 为前方） */
        toCam(x, y, z) {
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
        dirToCam(dx, dy, dz) {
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
        toScreen(c) {
            if (c.z <= MF.NEAR_Z)
                return null;
            const k = this.focal / c.z;
            return { x: this.W * 0.5 + c.x * k, y: this.H * 0.5 - c.y * k };
        }
        /** 供 HUD 用：世界点投影到屏幕 */
        project(x, y, z) {
            const c = this.toCam(x, y, z);
            if (c.z <= MF.NEAR_Z)
                return null;
            const k = this.focal / c.z;
            return { x: this.W * 0.5 + c.x * k, y: this.H * 0.5 - c.y * k, z: c.z };
        }
        /* ---------- 天空 ---------- */
        drawSky(timeSec) {
            const g = this.ctx.createLinearGradient(0, 0, 0, this.H);
            g.addColorStop(0, MF.COL.skyTop);
            g.addColorStop(0.55, MF.COL.skyMid);
            g.addColorStop(1, MF.COL.skyHorizon);
            this.ctx.fillStyle = g;
            this.ctx.fillRect(0, 0, this.W, this.H);
            // 太阳光晕（位置由偏航角决定，产生飞行动感）
            const yawShift = MF.normDeg(this.cam.yaw) / 180;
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
        drawBox(b) {
            if (b.far !== undefined) {
                const dx = b.cx - this.cam.x, dz = b.cz - this.cam.z;
                if (dx * dx + dz * dz > b.far * b.far)
                    return;
            }
            this.boxCount++;
            const rot = MF.eulerMat(b.rotX || 0, b.rotY || 0, b.rotZ || 0);
            const local = [
                [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
                [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
            ];
            const wc = [];
            const cc = [];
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
                if (c.z > MF.NEAR_Z)
                    anyVisible = true;
            }
            if (!anyVisible)
                return;
            const base = MF.hexToRgb(b.color);
            // 6 个面：顶点索引 + 局部法线 + 明暗系数
            const faces = [
                [1, 2, 6, 5], [0, 4, 7, 3], [3, 7, 6, 2],
                [0, 1, 5, 4], [4, 5, 6, 7], [0, 3, 2, 1],
            ];
            const normals = [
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
                    mx += c.x;
                    my += c.y;
                    mz += c.z;
                }
                mx *= 0.25;
                my *= 0.25;
                mz *= 0.25;
                // 背面剔除
                if (nc.x * mx + nc.y * my + nc.z * mz >= 0)
                    continue;
                // 近平面裁剪：大块地面/海面必须裁，否则整块被丢
                let poly = [cc[idx[0]], cc[idx[1]], cc[idx[2]], cc[idx[3]]];
                poly = clipNear(poly, MF.NEAR_Z);
                if (poly.length < 3)
                    continue;
                // 投影（超大坐标钳制，避免 Canvas 抖动）
                const n = poly.length;
                const xs = new Array(n);
                const ys = new Array(n);
                let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
                let nearZ = 1e9;
                for (let i = 0; i < n; i++) {
                    const c = poly[i];
                    if (c.z < nearZ)
                        nearZ = c.z;
                    const kk = this.focal / c.z;
                    const px = MF.clamp(this.W * 0.5 + c.x * kk, -30000, 30000);
                    const py = MF.clamp(this.H * 0.5 - c.y * kk, -30000, 30000);
                    xs[i] = px;
                    ys[i] = py;
                    if (px < minX)
                        minX = px;
                    if (px > maxX)
                        maxX = px;
                    if (py < minY)
                        minY = py;
                    if (py > maxY)
                        maxY = py;
                }
                if (maxX < -40 || minX > this.W + 40 || maxY < -40 || minY > this.H + 40)
                    continue;
                // 明暗
                let s = shade[f];
                // 追加一点主光方向差异，让同朝向方块有层次
                s *= 0.94 + 0.06 * (ny * 0.5 + 0.5);
                let r = base[0] * s, g = base[1] * s, bl = base[2] * s;
                // 雾
                if (!b.noFog) {
                    const t = MF.clamp((nearZ - MF.FOG_START) / (MF.FOG_END - MF.FOG_START), 0, 1);
                    r = r + (this.fogR - r) * t;
                    g = g + (this.fogG - g) * t;
                    bl = bl + (this.fogB - bl) * t;
                }
                this.pushFace(mz, xs, ys, MF.rgbToCss(r, g, bl));
            }
        }
        pushFace(d, xs, ys, fill) {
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
        flush() {
            const arr = this.list.slice(0, this.count);
            arr.sort((a, b) => b.d - a.d);
            const ctx = this.ctx;
            ctx.lineJoin = "round";
            for (let i = 0; i < arr.length; i++) {
                const f = arr[i];
                const n = f.xs.length;
                ctx.beginPath();
                ctx.moveTo(f.xs[0], f.ys[0]);
                for (let k = 1; k < n; k++)
                    ctx.lineTo(f.xs[k], f.ys[k]);
                ctx.closePath();
                ctx.fillStyle = f.fill;
                ctx.fill();
                // 用同色描边封住方块之间的细小缝隙
                ctx.strokeStyle = f.fill;
                ctx.lineWidth = 0.7;
                ctx.stroke();
            }
        }
        get faceCount() { return this.count; }
        get drawnBoxes() { return this.boxCount; }
    }
    MF.Renderer = Renderer;
    /** 近平面裁剪（Sutherland–Hodgman，只裁 z >= near 一侧） */
    function clipNear(poly, near) {
        const out = [];
        const n = poly.length;
        for (let i = 0; i < n; i++) {
            const a = poly[i];
            const b = poly[(i + 1) % n];
            const aIn = a.z >= near;
            const bIn = b.z >= near;
            if (aIn)
                out.push(a);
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
    MF.clipNear = clipNear;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * world.ts — 场景生成
 * 明亮日间体素世界：草地、沙滩、海面、跑道、方块云、树林、
 * 远处丘陵、金色导航环、跑道灯。全部静态，构建一次。
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    function box(cx, cy, cz, sx, sy, sz, color, far, soft) {
        return {
            cx, cy, cz,
            hx: sx * 0.5, hy: sy * 0.5, hz: sz * 0.5,
            color, far, soft,
        };
    }
    function buildWorld() {
        const rng = MF.makeRng(20261221);
        const boxes = [];
        const G = MF.WORLD_CFG.groundSize;
        const RY = MF.RUNWAY;
        /* --- 海面 + 沙滩：切成网格，保证雾化有层次 --- */
        const seaRight = MF.WORLD_CFG.coastX - MF.WORLD_CFG.beachW * 0.5;
        const seaLeft = -8600;
        const oceanTile = 1500;
        let col = 0;
        for (let x0 = seaRight - oceanTile; x0 > seaLeft; x0 -= oceanTile) {
            for (let iz = -3; iz < 3; iz++) {
                const cxz = iz * oceanTile + oceanTile * 0.5;
                const wave = ((col + iz * 3) % 5 === 0);
                boxes.push(box(x0 + oceanTile * 0.5, 0, cxz, oceanTile + 2, 1.4, oceanTile + 2, wave ? "#3aa0e2" : MF.COL.sea, 9000));
            }
            col++;
        }
        /* 近岸深水带：切成短段，避免超长面片在近平面裁剪时拉出细条 */
        for (let iz = -3; iz < 3; iz++) {
            for (let k = 0; k < 6; k++) {
                boxes.push(box(seaRight - 70, 0.1, iz * 1500 + k * 250 + 125, 140, 1.6, 252, MF.COL.seaDeep, 9000));
            }
        }
        /* 沙滩带 */
        for (let iz = -6; iz < 6; iz++) {
            for (let k = 0; k < 4; k++) {
                boxes.push(box(MF.WORLD_CFG.coastX + MF.WORLD_CFG.beachW * 0.5 - 10, 0.3, iz * 750 + k * 188 + 94, MF.WORLD_CFG.beachW + 40, 1.4, 190, MF.COL.sand, 9000));
            }
        }
        /* --- 草地：体素地块网格，交错两种绿 --- */
        const tile = 1000;
        const landX0 = MF.WORLD_CFG.coastX + MF.WORLD_CFG.beachW - 20;
        for (let ix = 0; ix < 6; ix++) {
            for (let iz = -5; iz <= 5; iz++) {
                const cxx = landX0 + ix * tile + tile * 0.5;
                const czz = iz * tile + tile * 0.5;
                const col = (ix + iz) % 2 === 0 ? MF.COL.grass : MF.COL.grassDark;
                boxes.push(box(cxx, -0.6, czz, tile + 2, 2.0, tile + 2, col));
            }
        }
        /* --- 田垄色块：打破纯绿，做出体素农场地貌 --- */
        const fieldCols = [MF.COL.grassLight, "#8fd06f", "#c9d98a", "#7cbf62", "#d6cf8e"];
        for (let i = 0; i < 72; i++) {
            const fx = -420 + rng() * 3600;
            const fz = -2400 + rng() * 5900;
            if (Math.abs(fx) < 150)
                continue; // 让开跑道
            if (fx < landX0 + 30)
                continue; // 让开沙滩
            if (Math.abs(fz - 760) < 240 && fx < 460)
                continue; // 让开航站楼
            const w = 180 + rng() * 320;
            const d = 180 + rng() * 320;
            boxes.push(box(fx, 0.5, fz, w, 0.35, d, fieldCols[Math.floor(rng() * fieldCols.length)], 4200));
        }
        /* --- 跑道主体 + 道肩：沿 Z 切段，保证画家算法的遮挡关系正确 --- */
        const RW_SEG = 150;
        for (let z = -RY.halfL - 30; z < RY.halfL + 30; z += RW_SEG) {
            const len = Math.min(RW_SEG, RY.halfL + 30 - z);
            boxes.push(box(RY.cx, RY.elev - 0.5, z + len * 0.5, RY.halfW * 2 + 22, 1.4, len + 0.5, MF.COL.taxi));
            boxes.push(box(RY.cx, RY.elev, z + len * 0.5, RY.halfW * 2, 1.5, len + 0.2, MF.COL.runway));
        }
        /* --- 中线虚线 --- */
        for (let z = -RY.halfL + 40; z < RY.halfL - 40; z += 90) {
            boxes.push(box(RY.cx, RY.elev + 0.9, z, 2.6, 0.6, 46, MF.COL.mark, 2600));
        }
        /* --- 两端入口标线（斑马条） --- */
        for (const end of [-1, 1]) {
            const z0 = end * (RY.halfL - 30);
            for (let k = -5; k <= 5; k++) {
                boxes.push(box(k * 4.2, RY.elev + 0.95, z0, 2.4, 0.6, 34, MF.COL.mark, 2600));
            }
            // 接地带方块
            for (let k = -3; k <= 3; k++) {
                boxes.push(box(k * 7.0, RY.elev + 0.95, z0 - end * 150, 3.0, 0.6, 26, MF.COL.mark, 2600));
            }
        }
        /* --- 跑道边灯 --- */
        for (let z = -RY.halfL; z <= RY.halfL; z += 150) {
            for (const s of [-1, 1]) {
                boxes.push(box(s * (RY.halfW + 9), RY.elev + 1.4, z, 2.2, 2.0, 2.2, MF.COL.amber, 2200));
            }
        }
        /* --- 进近灯：跑道北端外延 900m，帮助对准 --- */
        for (let i = 0; i < 12; i++) {
            boxes.push(box(0, RY.elev + 1.6, RY.halfL + 60 + i * 78, 3.0, 3.0, 3.0, MF.COL.mark, 2600));
        }
        for (let i = 0; i < 12; i++) {
            for (const s of [-1, 1]) {
                boxes.push(box(s * 16, RY.elev + 1.3, RY.halfL + 90 + i * 78, 2.0, 2.4, 2.0, MF.COL.amber, 2400));
            }
        }
        /* --- 停机坪 + 航站楼 + 塔台 + 机库 --- */
        boxes.push(box(150, RY.elev - 0.1, 760, 190, 1.3, 240, MF.COL.taxi, 3000));
        boxes.push(box(215, 12, 760, 90, 24, 190, MF.COL.planeWhite, 3200));
        boxes.push(box(215, 25.5, 760, 96, 3, 196, MF.COL.planeBlue, 3200));
        // 塔台
        boxes.push(box(300, 16, 520, 14, 30, 14, MF.COL.planeShade, 2600));
        boxes.push(box(300, 33, 520, 24, 6, 24, MF.COL.planeWindow, 2600));
        boxes.push(box(300, 37, 520, 26, 2.4, 26, MF.COL.planeWhite, 2600));
        // 机库
        boxes.push(box(320, 9, 980, 74, 18, 100, MF.COL.planeShade, 3000));
        boxes.push(box(320, 18.6, 980, 78, 3, 104, MF.COL.metal, 3000));
        /* --- 树林：跑道东侧成片，西侧靠海少量 --- */
        const treeAt = (tx, tz) => {
            const h = 8 + Math.floor(rng() * 5);
            boxes.push(box(tx, h * 0.5, tz, 2.2, h, 2.2, MF.COL.trunk, 2000));
            const w = 9 + rng() * 4;
            boxes.push(box(tx, h + w * 0.28, tz, w, w * 0.55, w, rng() > 0.5 ? MF.COL.tree : MF.COL.treeLight, 2000));
            boxes.push(box(tx, h + w * 0.62, tz, w * 0.62, w * 0.36, w * 0.62, MF.COL.treeLight, 2000));
        };
        for (let i = 0; i < 62; i++) {
            const tx = 180 + rng() * 1600;
            const tz = -900 + rng() * 3900;
            if (Math.abs(tz - 760) < 260 && tx < 420)
                continue; // 让开航站楼
            treeAt(tx, tz);
        }
        for (let i = 0; i < 34; i++) {
            const tx = -300 - rng() * 470;
            const tz = -1100 + rng() * 3700;
            treeAt(tx, tz);
        }
        /* --- 远处丘陵，撑起天际线 --- */
        for (let i = 0; i < 14; i++) {
            const hx = -1800 + rng() * 4200;
            const hz = 2600 + rng() * 1800;
            boxes.push(box(hx, 24 + rng() * 30, hz, 520 + rng() * 500, 60 + rng() * 90, 420 + rng() * 400, rng() > 0.5 ? MF.COL.hill : MF.COL.hillFar, 6200));
        }
        for (let i = 0; i < 8; i++) {
            const hx = -2600 + rng() * 3600;
            const hz = -3200 - rng() * 1200;
            boxes.push(box(hx, 22, hz, 600 + rng() * 400, 55 + rng() * 60, 500 + rng() * 300, MF.COL.hillFar, 6200));
        }
        /* --- 方块云：3~5 块拼一朵，成层分布 --- */
        const cloudAt = (cx, cy, cz, scale) => {
            const n = 3 + Math.floor(rng() * 3);
            for (let i = 0; i < n; i++) {
                const ox = (rng() - 0.5) * 90 * scale;
                const oz = (rng() - 0.5) * 70 * scale;
                const oy = (rng() - 0.5) * 16 * scale;
                const w = (46 + rng() * 46) * scale;
                const h = (20 + rng() * 16) * scale;
                const d = (40 + rng() * 40) * scale;
                boxes.push(box(cx + ox, cy + oy, cz + oz, w, h, d, rng() > 0.35 ? MF.COL.cloud : MF.COL.cloudShade, 7000, true));
            }
        };
        for (let i = 0; i < 26; i++) {
            const cx = -3000 + rng() * 6200;
            const cz = -3800 + rng() * 7600;
            const cy = 430 + rng() * 320;
            // 进近走廊与跑道上空留白，避免云糊住镜头
            if (Math.abs(cx) < 320 && cz > 560)
                continue;
            if (Math.abs(cx) < 260 && Math.abs(cz) < 900)
                continue;
            cloudAt(cx, cy, cz, 0.9 + rng() * 0.9);
        }
        /* --- 金色导航环 --- */
        const ringCfg = MF.WORLD_CFG.ring;
        const ringBoxes = [];
        for (let i = 0; i < ringCfg.segs; i++) {
            const a = (i / ringCfg.segs) * Math.PI * 2;
            ringBoxes.push({
                cx: ringCfg.x + Math.cos(a) * ringCfg.radius,
                cy: ringCfg.y + Math.sin(a) * ringCfg.radius,
                cz: ringCfg.z,
                hx: 4.2, hy: 7.5, hz: 4.2,
                color: MF.COL.gold,
                rotZ: MF.rad2deg(a) + 90,
                noFog: false,
            });
        }
        // 环的上下两个挂点，增加识别度
        ringBoxes.push(box(ringCfg.x, ringCfg.y + ringCfg.radius + 14, ringCfg.z, 6, 12, 6, MF.COL.goldHot));
        ringBoxes.push(box(ringCfg.x, ringCfg.y - ringCfg.radius - 14, ringCfg.z, 6, 12, 6, MF.COL.goldHot));
        return {
            boxes,
            ringBoxes,
            ring: { x: ringCfg.x, y: ringCfg.y, z: ringCfg.z, radius: ringCfg.radius },
        };
    }
    MF.buildWorld = buildWorld;
    /** 判断是否在跑道面上 */
    function onRunwaySurface(x, z) {
        return Math.abs(x - MF.RUNWAY.cx) <= MF.RUNWAY.halfW &&
            Math.abs(z - MF.RUNWAY.cz) <= MF.RUNWAY.halfL;
    }
    MF.onRunwaySurface = onRunwaySurface;
    /** 地面高度（当前是平地 + 跑道抬升） */
    function groundHeight(x, z) {
        if (x < MF.WORLD_CFG.coastX) {
            return 0.2; // 海面
        }
        if (onRunwaySurface(x, z)) {
            return MF.RUNWAY.elev + 0.75; // 跑道表面
        }
        return 0.4; // 草地
    }
    MF.groundHeight = groundHeight;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * plane.ts — 飞机状态、飞行物理、着陆判定、体素机体建模
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    function createPlane() {
        const s = MF.WORLD_CFG.spawn;
        return {
            x: s.x, y: s.y, z: s.z,
            speed: s.speed,
            vy: 0,
            heading: s.heading,
            pitch: 0,
            roll: 0,
            yawRate: 0,
            throttle: s.throttle,
            fuel: MF.PLANE_CFG.fuelMax,
            damage: 0,
            gear: 0,
            gearTarget: 0,
            status: "FLYING",
            onGround: false,
            engineOut: false,
            agl: s.y,
            touchdown: null,
            touchTimer: 0,
            flightTime: 0,
            distanceTravelled: 0,
        };
    }
    MF.createPlane = createPlane;
    /** 前向单位向量（仅水平） */
    function forwardXZ(heading) {
        const r = MF.deg2rad(heading);
        return { x: Math.sin(r), z: -Math.cos(r) };
    }
    MF.forwardXZ = forwardXZ;
    function updatePlane(p, input, dt) {
        if (p.status !== "FLYING")
            return;
        p.flightTime += dt;
        if (p.touchTimer > 0) {
            p.touchTimer -= dt;
            if (p.touchTimer <= 0)
                p.touchdown = null;
        }
        const cfg = MF.PLANE_CFG;
        /* ---------- 起落架动画 ---------- */
        const gearDelta = dt / cfg.gearTime;
        if (p.gear < p.gearTarget)
            p.gear = Math.min(p.gearTarget, p.gear + gearDelta);
        else if (p.gear > p.gearTarget)
            p.gear = Math.max(p.gearTarget, p.gear - gearDelta);
        /* ---------- 油门：独立通道，平滑积分 ---------- */
        p.throttle = MF.clamp(p.throttle + input.throttle * cfg.throttleRate * dt, 0, 1);
        /* ---------- 燃油 ---------- */
        if (p.engineOut) {
            // 没油了，推力为 0
        }
        else {
            p.fuel -= (cfg.fuelBase + cfg.fuelPerThrottle * p.throttle) * dt;
            if (p.fuel <= 0) {
                p.fuel = 0;
                p.engineOut = true;
            }
        }
        const thrustLevel = p.engineOut ? 0 : p.throttle;
        /* ---------- 操纵面：俯仰、滚转、方向舵 ---------- */
        const dmgFactor = 1 - MF.clamp(p.damage / 100, 0, 0.65); // 损伤削弱操纵
        const stallFactor = p.speed < cfg.stallSpeed ? 0.45 : 1;
        const targetPitch = input.pitch * cfg.pitchMax * stallFactor;
        p.pitch += (targetPitch - p.pitch) * MF.damp(dt, cfg.pitchRate) * dmgFactor;
        const targetRoll = input.roll * cfg.rollMax * dmgFactor;
        p.roll += (targetRoll - p.roll) * MF.damp(dt, cfg.rollRate);
        /* ---------- 速度：推力 - 阻力 - 爬升代价 ---------- */
        const drag = cfg.dragK * p.speed * p.speed + cfg.dragC;
        const climbCost = 9.81 * Math.sin(MF.deg2rad(p.pitch)) * 0.85;
        const overspeedPenalty = p.speed > cfg.maxSpeed ? 4.5 : 0;
        p.speed += ((thrustLevel * cfg.maxThrust) - drag - climbCost - overspeedPenalty) * dt;
        p.speed = MF.clamp(p.speed, 0, 130);
        /* ---------- 航向：坡度产生协调转弯 ---------- */
        const bankRad = MF.deg2rad(p.roll) * 0.82;
        const turnRate = (9.81 * Math.tan(bankRad) / Math.max(p.speed, 34)) *
            MF.rad2deg(1) * cfg.turnGain;
        p.yawRate = turnRate + input.yaw * 6;
        p.heading = MF.normDeg(p.heading + p.yawRate * dt);
        /* ---------- 垂直速度：俯仰决定升降，失速下沉 ---------- */
        let climb = Math.tan(MF.deg2rad(p.pitch)) * p.speed;
        if (p.speed < cfg.stallSpeed) {
            climb -= (cfg.stallSpeed - p.speed) * 1.7;
        }
        // 低空地面效应，着陆更可控
        const gH = MF.groundHeight(p.x, p.z);
        p.agl = p.y - gH;
        if (p.agl < 90)
            climb -= (90 - p.agl) * 0.012;
        p.vy = climb - 1.2;
        p.y += p.vy * dt;
        /* ---------- 水平位移 ---------- */
        const f = forwardXZ(p.heading);
        const step = p.speed * dt;
        p.x += f.x * step;
        p.z += f.z * step;
        p.distanceTravelled += step;
        /* ---------- 接地检测与着陆判定 ---------- */
        const contactY = gH + (p.gear > 0.5 ? cfg.contactGear : cfg.contactBelly);
        if (p.y <= contactY) {
            p.y = contactY;
            evaluateTouchdown(p, gH, dt);
        }
    }
    MF.updatePlane = updatePlane;
    function evaluateTouchdown(p, groundY, dt) {
        if (p.onGround) {
            // 已经在地面上：继续减速滑跑
            p.speed = Math.max(0, p.speed - 14 * dt - 1);
            const f = forwardXZ(p.heading);
            p.x += f.x * p.speed * dt;
            p.z += f.z * p.speed * dt;
            p.vy = 0;
            return;
        }
        const sink = Math.max(0, -p.vy);
        const onRwy = MF.onRunwaySurface(p.x, p.z);
        const overWater = p.x < MF.WORLD_CFG.coastX;
        const aligned = Math.abs(MF.angleDiff(p.heading, MF.RUNWAY.heading)) < 22;
        p.onGround = true;
        p.vy = 0;
        let kind = "HARD";
        let msg = "";
        if (overWater) {
            kind = "CRASH";
            msg = "DITCHED IN THE SEA · PRESS R";
            p.damage = 100;
            p.status = "CRASHED";
        }
        else if (!onRwy) {
            kind = "OFFRUNWAY";
            msg = "OFF RUNWAY, HULL DAMAGED";
            p.damage = Math.min(100, p.damage + 32);
            p.status = p.damage >= 100 ? "CRASHED" : "LANDED";
            if (p.speed > 72 || sink > 8) {
                p.status = "CRASHED";
                msg = "RAN OFF RUNWAY · PRESS R";
                p.damage = 100;
            }
        }
        else if (p.gear < 0.9) {
            kind = "BELLY";
            msg = "GEAR UP · BELLY SCRAPE";
            p.damage = Math.min(100, p.damage + 48);
            p.status = p.speed > 68 ? "CRASHED" : "LANDED";
            if (p.status === "CRASHED")
                msg = "BELLY LANDING BREAKUP · PRESS R";
        }
        else if (sink <= 4.0 && Math.abs(p.roll) < 13 && p.speed < 90 && aligned) {
            kind = "PERFECT";
            msg = "SMOOTH LANDING · PERFECT TOUCHDOWN";
            p.status = "LANDED";
            p.damage = Math.min(100, p.damage + 1);
        }
        else if (sink <= 9.5) {
            kind = "HARD";
            msg = "HARD LANDING · HULL DAMAGED";
            p.damage = Math.min(100, p.damage + 12 + (sink - 4) * 3.2);
            p.status = p.damage >= 100 ? "CRASHED" : "LANDED";
        }
        else {
            kind = "CRASH";
            msg = "SINK RATE TOO HIGH · CRASHED";
            p.damage = 100;
            p.status = "CRASHED";
        }
        p.speed = Math.min(p.speed, 92);
        p.touchdown = { kind, sinkRate: sink, message: msg };
        p.touchTimer = 6;
    }
    /* ---------------------------------------------------------------
     * 机体建模：白色体素客机，大居中舷窗、双发动机、可收放起落架
     * 局部坐标：X 右 / Y 上 / Z 后，机头在 -Z
     * ------------------------------------------------------------- */
    function planeBoxes(p) {
        const out = [];
        const rot = MF.eulerMat(p.pitch, -p.heading, p.roll);
        const cosP = Math.cos(MF.deg2rad(p.pitch));
        const put = (lx, ly, lz, sx, sy, sz, color) => {
            const w = MF.applyMat(rot, MF.v3(lx, ly, lz));
            out.push({
                cx: p.x + w.x, cy: p.y + w.y, cz: p.z + w.z,
                hx: sx * 0.5, hy: sy * 0.5, hz: sz * 0.5,
                color,
                rotX: p.pitch, rotY: -p.heading, rotZ: p.roll,
            });
        };
        /* 机身：长筒身 + 收窄机头，客机比例 */
        put(0, 0, 0, 5.6, 5.2, 40, MF.COL.planeWhite);
        put(0, -0.15, -21.6, 4.8, 4.8, 4.4, MF.COL.planeWhite);
        put(0, -0.35, -24.8, 3.4, 3.4, 3.2, MF.COL.planeWhite);
        put(0, -0.5, -26.9, 2.1, 2.1, 1.6, MF.COL.planeShade);
        /* 雷达罩 + 机头驾驶舱玻璃 */
        put(0, -0.2, -27.9, 1.6, 1.6, 1.2, MF.COL.planeDark);
        put(0, 1.25, -23.6, 4.0, 1.5, 3.6, MF.COL.planeWindow);
        put(0, 1.95, -22.2, 3.2, 1.0, 2.0, MF.COL.planeWindow);
        /* 大居中舷窗带（两侧） */
        for (const s of [-1, 1]) {
            put(s * 2.83, 0.6, 0, 0.24, 1.7, 33, MF.COL.planeWindow);
            // 舱门
            put(s * 2.86, -0.3, -14, 0.22, 3.2, 2.2, MF.COL.planeShade);
            put(s * 2.88, -0.3, 12, 0.22, 3.2, 2.2, MF.COL.planeShade);
        }
        /* 蓝色腰线 + 浅灰分色带 + 机腹 */
        put(0, -1.25, 0, 5.66, 0.55, 38, "#dbe4ee");
        put(0, -2.0, 0, 5.7, 1.2, 39, MF.COL.planeBlue);
        put(0, -1.55, -21.2, 4.9, 0.9, 4.6, MF.COL.planeBlue);
        put(0, -2.75, 0, 4.8, 0.9, 33, MF.COL.planeShade);
        /* 主翼（下单翼方块） */
        put(0, -0.75, 1, 36, 1.0, 7.6, MF.COL.planeWing);
        put(0, -1.15, 1, 34, 0.7, 6.4, MF.COL.planeShade);
        for (const s of [-1, 1]) {
            // 前缘金属条
            put(s * 8.6, -0.72, -2.6, 17.6, 0.55, 0.9, MF.COL.metal);
            // 翼梢小翼
            put(s * 18.2, 0.85, 1.6, 0.8, 3.2, 4.0, MF.COL.planeBlue);
            // 航行灯
            put(s * 18.6, -0.35, -0.9, 1.2, 1.0, 1.2, s > 0 ? MF.COL.green : MF.COL.red);
        }
        /* 尾锥 + 平尾 + 垂尾 */
        put(0, 0.2, 21.2, 4.4, 3.6, 4.0, MF.COL.planeWhite);
        put(0, 0.15, 23.0, 2.6, 2.4, 2.0, MF.COL.planeShade);
        put(0, 0.9, 20.6, 13.5, 0.8, 4.0, MF.COL.planeWing);
        put(0, 3.5, 20.9, 1.0, 5.4, 5.0, MF.COL.planeBlue);
        put(0, 6.9, 21.3, 0.9, 2.0, 3.4, MF.COL.planeBlue);
        put(0, 8.1, 21.8, 0.8, 1.0, 2.0, MF.COL.planeBlueDark);
        /* 两台发动机 */
        for (const s of [-1, 1]) {
            put(s * 9.2, -2.7, -0.2, 3.8, 3.6, 8.6, MF.COL.planeWhite);
            put(s * 9.2, -2.7, -4.5, 3.6, 3.4, 1.2, MF.COL.metal);
            put(s * 9.2, -2.7, -5.1, 2.6, 2.4, 0.5, MF.COL.planeDark);
            put(s * 9.2, -2.7, 4.2, 3.0, 2.8, 1.0, MF.COL.planeShade);
            // 挂架
            put(s * 9.2, -1.3, -0.2, 1.2, 2.2, 3.6, MF.COL.planeWing);
        }
        /* 起落架：放下时伸出，收起时缩回机身 */
        const g = MF.clamp(p.gear, 0, 1);
        if (g > 0.08) {
            const drop = g;
            // 前起落架
            put(0, -3.3 * drop - 0.4, -18.5, 0.7, 3.4 * drop, 0.7, MF.COL.gear);
            put(0, -5.1 * drop - 0.4, -18.5, 1.7, 1.7, 1.7, MF.COL.tire);
            for (const s of [-1, 1]) {
                // 主起落架
                put(s * 3.5, -3.4 * drop - 0.4, 2.5, 0.8, 3.6 * drop, 0.8, MF.COL.gear);
                put(s * 3.5, -5.1 * drop - 0.4, 2.5, 1.9, 1.9, 2.4, MF.COL.tire);
                put(s * 3.5, -3.4 * drop - 0.4, 2.5, 2.6, 0.7, 1.6, MF.COL.planeShade);
            }
        }
        /* 垂直尾翼根部的公司色块，视觉收尾 */
        put(0, -2.55, 17.5, 4.4, 0.7, 6.0, MF.COL.planeBlueDark);
        return out;
    }
    MF.planeBoxes = planeBoxes;
    /** 机头位置（驾驶舱相机用） */
    function cockpitAnchor(p) {
        const rot = MF.eulerMat(p.pitch, -p.heading, p.roll);
        const local = MF.v3(0, 1.75, -23.8);
        const w = MF.applyMat(rot, local);
        return MF.v3(p.x + w.x, p.y + w.y, p.z + w.z);
    }
    MF.cockpitAnchor = cockpitAnchor;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * camera.ts — 追尾第三人称 / 驾驶舱第一人称
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    class CameraRig {
        constructor() {
            this.view = "chase";
            this.state = { x: 0, y: 120, z: 300, yaw: 0, pitch: 0, roll: 0, fov: MF.FOV_DEG };
            this.cx = 0;
            this.cy = 0;
            this.cz = 0;
            this.cyaw = 0;
            this.cpitch = 0;
            this.croll = 0;
            this.initialised = false;
            /** 撞击/失速时的抖动强度 */
            this.shake = 0;
        }
        toggle() {
            this.view = this.view === "chase" ? "cockpit" : "chase";
            this.initialised = false;
        }
        snap() { this.initialised = false; }
        update(dt, p, force = false) {
            const f = MF.forwardXZ(p.heading);
            let tx, ty, tz;
            let tyaw, tpitch, troll;
            if (this.view === "chase") {
                const back = 44, up = 15, side = 11;
                const rgt = { x: Math.cos(MF.deg2rad(p.heading)), z: Math.sin(MF.deg2rad(p.heading)) };
                // 轻微 3/4 侧面，机身长度、舷窗、发动机都露出来
                tx = p.x - f.x * back + rgt.x * side;
                ty = p.y + up - Math.sin(MF.deg2rad(p.pitch)) * 12;
                tz = p.z - f.z * back + rgt.z * side;
                // 让机体落在画面正中：水平偏角 = atan(侧移 / 后移)
                tyaw = p.heading - MF.rad2deg(Math.atan2(side, back));
                tpitch = p.pitch - MF.rad2deg(Math.atan2(up * 0.86, Math.sqrt(back * back + side * side)));
                troll = p.roll * 0.32;
            }
            else {
                const anchor = MF.cockpitAnchor(p);
                tx = anchor.x;
                ty = anchor.y;
                tz = anchor.z;
                tyaw = p.heading;
                tpitch = p.pitch;
                troll = p.roll * 0.92;
            }
            if (!this.initialised || force) {
                this.cx = tx;
                this.cy = ty;
                this.cz = tz;
                this.cyaw = tyaw;
                this.cpitch = tpitch;
                this.croll = troll;
                this.initialised = true;
            }
            else {
                const posK = this.view === "chase" ? MF.damp(dt, 6.5) : 1;
                const rotK = this.view === "chase" ? MF.damp(dt, 5.5) : MF.damp(dt, 14);
                this.cx = MF.lerp(this.cx, tx, posK);
                this.cy = MF.lerp(this.cy, ty, posK);
                this.cz = MF.lerp(this.cz, tz, posK);
                this.cyaw = MF.normDeg(this.cyaw + MF.angleDiff(tyaw, this.cyaw) * rotK);
                this.cpitch = MF.lerp(this.cpitch, tpitch, rotK);
                this.croll = MF.lerp(this.croll, troll, rotK);
            }
            // 抖动
            let jx = 0, jy = 0, jr = 0;
            const turbulence = p.speed < MF.PLANE_CFG.stallSpeed ? 1 : 0;
            const dmgShake = p.damage > 55 ? (p.damage - 55) / 45 : 0;
            this.shake = Math.max(turbulence * 0.7, dmgShake * 0.8);
            if (this.shake > 0.01) {
                const t = performance.now() / 1000;
                jx = Math.sin(t * 21.3) * this.shake * 0.55;
                jy = Math.cos(t * 17.7) * this.shake * 0.75;
                jr = Math.sin(t * 12.9) * this.shake * 0.9;
            }
            this.state = {
                x: this.cx,
                y: this.cy + jy,
                z: this.cz,
                yaw: this.cyaw,
                pitch: this.cpitch + jx,
                roll: this.croll + jr,
                fov: this.view === "chase" ? MF.FOV_DEG : MF.FOV_DEG + 6,
            };
        }
    }
    MF.CameraRig = CameraRig;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * controls.ts — 键盘输入：油门、俯仰、滚转、方向舵、视角、起落架
 * 输入做衰减平滑，保证"CONTROLS"手感
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    class Controls {
        constructor() {
            this.keys = {};
            /** 上升沿事件回调 */
            this.onToggleView = null;
            this.onToggleGear = null;
            this.onRestart = null;
            this.onPause = null;
            this.throttleAxis = 0;
        }
        attach(target) {
            target.addEventListener("keydown", (e) => {
                const code = e.code;
                if (this.isGameKey(code))
                    e.preventDefault();
                if (this.keys[code])
                    return; // 忽略系统重复
                this.keys[code] = true;
                if (code === "KeyC")
                    this.onToggleView && this.onToggleView();
                if (code === "KeyG")
                    this.onToggleGear && this.onToggleGear();
                if (code === "KeyR")
                    this.onRestart && this.onRestart();
                if (code === "KeyP" || code === "Escape")
                    this.onPause && this.onPause();
            });
            target.addEventListener("keyup", (e) => {
                this.keys[e.code] = false;
            });
            target.addEventListener("blur", () => {
                this.keys = {};
            });
        }
        isGameKey(code) {
            return [
                "KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE",
                "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
                "KeyC", "KeyG", "KeyR", "Space",
            ].indexOf(code) >= 0;
        }
        /** 读取当前轴输入（-1..1），带一点缓入缓出 */
        read() {
            const k = this.keys;
            const left = k["KeyA"] || k["ArrowLeft"] ? 1 : 0;
            const right = k["KeyD"] || k["ArrowRight"] ? 1 : 0;
            const up = k["ArrowUp"] ? 1 : 0;
            const down = k["ArrowDown"] ? 1 : 0;
            const thrUp = k["KeyW"] ? 1 : 0;
            const thrDown = k["KeyS"] ? 1 : 0;
            const yawL = k["KeyQ"] ? 1 : 0;
            const yawR = k["KeyE"] ? 1 : 0;
            return {
                throttle: thrUp - thrDown,
                pitch: up - down,
                roll: right - left,
                yaw: yawR - yawL,
            };
        }
        get throttleHold() { return this.throttleAxis; }
    }
    MF.Controls = Controls;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * mission.ts — 任务流程：穿环导航 → 进近对正 → 着陆评分
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    class Mission {
        constructor() {
            this.state = {
                phase: "NAV",
                score: 0,
                ringPassed: false,
                message: "MISSION START: FLY TO THE GOLD RING",
                messageTimer: 4,
                ringDistance: 0,
                runwayDistance: 0,
                timeLeftHint: "",
                criteria: [],
            };
        }
        reset() {
            this.state = {
                phase: "NAV",
                score: 0,
                ringPassed: false,
                message: "MISSION START: FLY TO THE GOLD RING",
                messageTimer: 4,
                ringDistance: 0,
                runwayDistance: 0,
                timeLeftHint: "",
                criteria: [],
            };
        }
        update(dt, p, ring) {
            const s = this.state;
            if (s.messageTimer > 0)
                s.messageTimer -= dt;
            const dx = p.x - ring.x, dy = p.y - ring.y, dz = p.z - ring.z;
            s.ringDistance = Math.sqrt(dx * dx + dy * dy + dz * dz);
            s.runwayDistance = Math.sqrt(p.x * p.x + p.z * p.z);
            if (s.phase === "NAV") {
                s.criteria = [
                    "1. THREAD THE GOLD RING",
                    "2. LINE UP RUNWAY HDG 000",
                    "3. GEAR DOWN, LAND SOFTLY",
                ];
                if (s.ringDistance < ring.radius * 1.15) {
                    s.ringPassed = true;
                    s.phase = "APPROACH";
                    s.score += 250;
                    s.message = "RING CLEARED! LINE UP FOR APPROACH";
                    s.messageTimer = 4.5;
                }
                else if (p.status !== "FLYING") {
                    // 没穿环就直接接地/坠毁：同样结算，但拿不到导航奖励
                    if (p.status === "LANDED") {
                        s.phase = "LANDED";
                        s.score += 400 + Math.round(p.fuel * 2) - Math.round(p.damage * 4);
                        s.message = "LANDED · RING NOT CLEARED";
                    }
                    else {
                        s.phase = "CRASHED";
                        s.score = Math.round(s.score * 0.2);
                        s.message = "MISSION FAILED · PRESS R";
                    }
                    s.messageTimer = 999;
                }
            }
            else if (s.phase === "APPROACH") {
                s.criteria = [
                    "SPEED <= 90 M/S   SINK <= 4 M/S",
                    "BANK <= 13 DEG    HDG ERROR <= 22 DEG",
                    "GEAR MUST BE DOWN (G)",
                ];
                if (p.status === "LANDED") {
                    const perfect = p.touchdown && p.touchdown.kind === "PERFECT";
                    s.phase = "LANDED";
                    s.score += perfect ? 1000 : 600;
                    s.score += Math.max(0, Math.round(300 - p.flightTime * 1.5));
                    s.score += Math.round(p.fuel * 2);
                    s.score -= Math.round(p.damage * 4);
                    s.message = perfect ? "MISSION COMPLETE · PERFECT LANDING" : "MISSION COMPLETE · LANDED WITH DAMAGE";
                    s.messageTimer = 999;
                }
                else if (p.status === "CRASHED") {
                    s.phase = "CRASHED";
                    s.score = Math.round(s.score * 0.2);
                    s.message = "MISSION FAILED · PRESS R";
                    s.messageTimer = 999;
                }
            }
        }
        /** 屏幕上的进度提示 */
        get objective() {
            return objectiveText(this.state);
        }
    }
    MF.Mission = Mission;
    /** HUD 用：把任务状态转成一行目标文案 */
    function objectiveText(s) {
        if (s.phase === "NAV")
            return "FLY TO THE GOLD RING  " + Math.round(s.ringDistance) + " m";
        if (s.phase === "APPROACH")
            return "FINAL APPROACH · RUNWAY " + Math.round(s.runwayDistance) + " m";
        if (s.phase === "LANDED")
            return "LANDED · SCORE " + s.score;
        return "CRASHED · PRESS R";
    }
    MF.objectiveText = objectiveText;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * hud.ts — HUD 与驾驶舱仪表
 * 追尾视角：轻量 HUD（SPD/ALT/HDG + 目标环指示）
 * 驾驶舱视角：大尺寸点亮仪表（空速表、姿态仪、高度表、地形屏）
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    function roundRect(ctx, x, y, w, h, r) {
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
    class Hud {
        constructor(ctx, w, h) {
            this.ctx = ctx;
            this.W = w;
            this.H = h;
        }
        draw(p, m, view, rnd, ring) {
            // 先画座舱框架，HUD 文字才不会被压住
            if (view === "cockpit")
                this.drawCockpitFrame();
            this.drawHeadingTape(p, view);
            this.drawMissionCard(m);
            if (view === "cockpit")
                this.drawPanel(p, ring);
            else
                this.drawChaseBlocks(p);
            this.drawWarnings(p, m);
            this.drawRingMarker(p, rnd, ring, view);
            this.drawTouchBanner(p);
            this.drawHelp(view);
        }
        /* ---------------- 顶部航向带 ---------------- */
        drawHeadingTape(p, view) {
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
                const sx = x + w / 2 + MF.angleDiff(deg, hdg) * pxPerDeg;
                if (sx < x + 6 || sx > x + w - 6)
                    continue;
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
            ctx.fillText(String(Math.round(((p.heading % 360) + 360) % 360)).padStart(3, "0"), this.W / 2, y + h + 19);
        }
        /* ---------------- 任务卡 ---------------- */
        drawMissionCard(m) {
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
            ctx.fillText(MF.objectiveText(m), x + 16, y + 72);
            if (m.criteria.length) {
                ctx.fillStyle = "rgba(160,205,235,0.9)";
                ctx.font = FONT_TINY;
                ctx.fillText(m.criteria[0], x + 16, y + 96);
            }
        }
        /* ---------------- 追尾视角 HUD ---------------- */
        drawChaseBlocks(p) {
            const ctx = this.ctx;
            this.block(30, this.H - 186, 186, 74, "SPD", Math.round(p.speed * 1.944) + "", "KT");
            this.block(30, this.H - 102, 186, 74, "ALT", Math.round(p.agl) + "", "M AGL");
            const rx = this.W - 232;
            this.bar(rx, this.H - 186, 202, "FUEL", p.fuel / MF.PLANE_CFG.fuelMax, p.fuel < 18 ? MF.COL.red : "#4fc3f7");
            this.bar(rx, this.H - 134, 202, "DMG", p.damage / MF.PLANE_CFG.damageMax, p.damage > 65 ? MF.COL.red : MF.COL.amber);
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
        block(x, y, w, h, label, value, unit) {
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
        bar(x, y, w, label, ratio, color) {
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
            roundRect(ctx, x + 58, y + 9, Math.max(2, (w - 72) * MF.clamp(ratio, 0, 1)), 12, 6);
            ctx.fill();
            ctx.fillStyle = "#e8f6ff";
            ctx.font = FONT_SMALL;
            ctx.textAlign = "right";
            ctx.fillText(Math.round(MF.clamp(ratio, 0, 1) * 100) + "%", x + w - 12, y + 32);
        }
        /* ---------------- 驾驶舱框架 ---------------- */
        drawCockpitFrame() {
            const ctx = this.ctx;
            ctx.save();
            // 左右 A 柱：上宽下窄，只覆盖风挡区域
            ctx.fillStyle = "rgba(13,20,29,0.96)";
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(58, 0);
            ctx.lineTo(14, 470);
            ctx.lineTo(0, 470);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(this.W, 0);
            ctx.lineTo(this.W - 58, 0);
            ctx.lineTo(this.W - 14, 470);
            ctx.lineTo(this.W, 470);
            ctx.closePath();
            ctx.fill();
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
            ctx.moveTo(58, 10);
            ctx.lineTo(this.W - 58, 10);
            ctx.lineTo(this.W - 14, 470);
            ctx.lineTo(14, 470);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
        /* ---------------- 驾驶舱大仪表 ---------------- */
        drawPanel(p, ring) {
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
        dialBase(cx, cy, r, label) {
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
        drawASI(p) {
            const ctx = this.ctx;
            const { cx, cy, r } = PANEL.asi;
            this.dialBase(cx, cy, r, "AIRSPEED KT");
            const kt = p.speed * 1.944;
            ctx.save();
            ctx.translate(cx, cy);
            const arc = (v0, v1, color, w) => {
                ctx.strokeStyle = color;
                ctx.lineWidth = w;
                ctx.beginPath();
                ctx.arc(0, 0, r - 10, MF.deg2rad(-210 + (v0 / 260) * 240), MF.deg2rad(-210 + (v1 / 260) * 240));
                ctx.stroke();
            };
            arc(60, 220, "rgba(80,210,140,0.85)", 5);
            arc(220, 250, "rgba(255,196,60,0.85)", 5);
            arc(250, 260, "rgba(226,74,65,0.9)", 5);
            for (let v = 0; v <= 260; v += 20) {
                const a = MF.deg2rad(-210 + (v / 260) * 240);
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
            const a = MF.deg2rad(-210 + MF.clamp(kt / 260, 0, 1) * 240);
            ctx.strokeStyle = "#ffd166";
            ctx.lineWidth = 3.6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (r - 24), Math.sin(a) * (r - 24));
            ctx.stroke();
            ctx.restore();
            this.digitalWindow(cx, cy + r * 0.46, 74, String(Math.round(kt)));
        }
        drawALT(p) {
            const ctx = this.ctx;
            const { cx, cy, r } = PANEL.alt;
            this.dialBase(cx, cy, r, "ALTITUDE M");
            ctx.save();
            ctx.translate(cx, cy);
            for (let v = 0; v <= 10; v++) {
                const a = MF.deg2rad(-210 + (v / 10) * 240);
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
            const a = MF.deg2rad(-210 + frac * 240);
            ctx.strokeStyle = "#ffd166";
            ctx.lineWidth = 3.6;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (r - 23), Math.sin(a) * (r - 23));
            ctx.stroke();
            ctx.restore();
            this.digitalWindow(cx, cy + r * 0.46, 78, String(Math.round(p.agl)));
            // 升降速度带
            const vs = MF.clamp(p.vy / 12, -1, 1);
            const bx = cx + r + 12, by = cy - 34, bh = 68;
            ctx.fillStyle = "rgba(255,255,255,0.14)";
            roundRect(ctx, bx, by, 9, bh, 4);
            ctx.fill();
            const fillH = Math.abs(vs) * bh * 0.5;
            ctx.fillStyle = p.vy >= 0 ? "#3fc46d" : "#e34a41";
            roundRect(ctx, bx, p.vy >= 0 ? cy - fillH : cy, 9, Math.max(2, fillH), 4);
            ctx.fill();
        }
        digitalWindow(cx, cy, w, text) {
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
        drawADI(p) {
            const ctx = this.ctx;
            const { cx, cy, r } = PANEL.adi;
            ctx.save();
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.clip();
            ctx.translate(cx, cy);
            ctx.rotate(MF.deg2rad(-p.roll));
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
                if (d === 0)
                    continue;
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
                const a = MF.deg2rad(-90 + b);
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
            ctx.moveTo(cx - 40, cy);
            ctx.lineTo(cx - 14, cy);
            ctx.moveTo(cx + 14, cy);
            ctx.lineTo(cx + 40, cy);
            ctx.moveTo(cx, cy - 7);
            ctx.lineTo(cx, cy + 7);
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
        drawTerrain(p, ring) {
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
            const mapX = (wx) => T.x + T.w / 2 + (wx / 3400) * (T.w / 2);
            const mapY = (wz) => T.y + T.h / 2 + ((wz - p.z) / 2400) * (T.h / 2);
            ctx.fillStyle = "rgba(20,80,130,0.6)";
            ctx.fillRect(T.x, T.y, mapX(MF.WORLD_CFG.coastX) - T.x, T.h);
            ctx.fillStyle = "rgba(150,135,80,0.55)";
            ctx.fillRect(mapX(MF.WORLD_CFG.coastX), T.y, mapX(MF.WORLD_CFG.coastX + MF.WORLD_CFG.beachW) - mapX(MF.WORLD_CFG.coastX), T.h);
            ctx.fillStyle = "rgba(130,230,175,0.95)";
            ctx.fillRect(mapX(-MF.RUNWAY.halfW), mapY(-MF.RUNWAY.halfL), Math.max(2, mapX(MF.RUNWAY.halfW) - mapX(-MF.RUNWAY.halfW)), Math.max(3, mapY(MF.RUNWAY.halfL) - mapY(-MF.RUNWAY.halfL)));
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
            ctx.rotate(MF.deg2rad(p.heading));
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
        drawThrottle(p) {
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
        drawGearLights(p) {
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
        drawPanelMeters(p) {
            const ctx = this.ctx;
            const x = 936, w = 168;
            const rows = [
                {
                    label: "FUEL", v: p.fuel / MF.PLANE_CFG.fuelMax,
                    color: p.fuel < 18 ? MF.COL.red : "#4fc3f7", y: 682,
                    text: Math.round(p.fuel) + "%",
                },
                {
                    label: "DMG", v: p.damage / MF.PLANE_CFG.damageMax,
                    color: p.damage > 65 ? MF.COL.red : MF.COL.amber, y: 702,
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
                roundRect(ctx, x + 34, r.y - 4, Math.max(2, (w - 66) * MF.clamp(r.v, 0, 1)), 8, 4);
                ctx.fill();
                ctx.fillStyle = "rgba(210,235,250,0.8)";
                ctx.textAlign = "right";
                ctx.fillText(r.text, x + w, r.y);
            }
        }
        /* ---------------- 告警灯 ---------------- */
        drawWarnings(p, m) {
            const list = [];
            if (p.speed < MF.PLANE_CFG.stallSpeed)
                list.push({ text: "STALL", color: MF.COL.red });
            if (p.engineOut)
                list.push({ text: "ENGINE OUT", color: MF.COL.red });
            if (p.fuel < 18 && !p.engineOut)
                list.push({ text: "FUEL LOW", color: MF.COL.amber });
            if (p.damage > 60)
                list.push({ text: "DAMAGE", color: MF.COL.amber });
            if (m.phase === "APPROACH" && p.gear < 0.9)
                list.push({ text: "GEAR UP", color: MF.COL.amber });
            if (p.agl < 140 && p.vy < -9 && p.status === "FLYING")
                list.push({ text: "SINK RATE", color: MF.COL.red });
            if (p.pitch < -12)
                list.push({ text: "NOSE DOWN", color: MF.COL.amber });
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
        drawRingTag(dist) {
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
        drawRingMarker(p, rnd, ring, view) {
            const ctx = this.ctx;
            // 已经飞过目标环就不再提示
            const fw = MF.forwardXZ(p.heading);
            if ((ring.x - p.x) * fw.x + (ring.z - p.z) * fw.z < 0)
                return;
            const proj = rnd.project(ring.x, ring.y, ring.z);
            const dist = Math.round(Math.sqrt((p.x - ring.x) ** 2 + (p.y - ring.y) ** 2 + (p.z - ring.z) ** 2));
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
            }
            else {
                const cx = this.W / 2, cy = (minY + maxY) / 2;
                let dx = 0, dy = 0;
                if (proj) {
                    dx = proj.x - cx;
                    dy = proj.y - cy;
                }
                else {
                    const f = MF.forwardXZ(p.heading);
                    const rx = (ring.x - p.x), rz = (ring.z - p.z);
                    const fwd = rx * f.x + rz * f.z;
                    const right = rx * (-f.z) + rz * (f.x);
                    dx = right;
                    dy = -fwd;
                }
                if (Math.abs(dx) < 1 && Math.abs(dy) < 1)
                    dy = 1;
                const a = Math.atan2(dy, dx);
                const rad = Math.min(this.W, this.H) * 0.34;
                const px = MF.clamp(cx + Math.cos(a) * rad, 50, this.W - 50);
                const py = MF.clamp(cy + Math.sin(a) * rad * 0.75, minY + 20, maxY - 20);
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
        drawTouchBanner(p) {
            if (!p.touchdown || p.touchTimer <= 0)
                return;
            const ctx = this.ctx;
            const t = p.touchdown;
            const good = t.kind === "PERFECT";
            const bad = t.kind === "CRASH";
            ctx.save();
            ctx.globalAlpha = MF.clamp(p.touchTimer, 0, 1);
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
        drawHelp(view) {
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
    MF.Hud = Hud;
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * vendor/makefun-game.ts
 * ---------------------------------------------------------------
 * ⚠ 占位文件（PLACEHOLDER）
 *
 * 比赛要求 vendor/makefun-game.ts 保持主办方下发的原始内容。
 * 由于本地没有该原始文件，这里只提供一份「接口等价」的最小外壳，
 * 让仓库能独立编译、独立离线运行。
 *
 * 拿到官方文件后：直接覆盖本文件，并只需检查 main.ts 里的
 * bindVendorHost() 一处适配。
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    var Vendor;
    (function (Vendor) {
        /** 官方 SDK 的入口签名占位 */
        function initSDK(opts) {
            const container = opts.container ||
                document.getElementById("game-root") ||
                document.body;
            let canvas = container.querySelector("canvas");
            if (!canvas) {
                canvas = document.createElement("canvas");
                container.appendChild(canvas);
            }
            canvas.width = opts.width;
            canvas.height = opts.height;
            // 尺寸交给页面 CSS 控制，避免把 16:9 拉变形
            canvas.style.display = "block";
            return {
                canvas,
                onFrame(cb) {
                    let prev = 0;
                    const tick = (ts) => {
                        const dt = prev ? Math.min(0.05, (ts - prev) / 1000) : 1 / 60;
                        prev = ts;
                        cb(dt);
                        requestAnimationFrame(tick);
                    };
                    requestAnimationFrame(tick);
                },
            };
        }
        Vendor.initSDK = initSDK;
    })(Vendor = MF.Vendor || (MF.Vendor = {}));
})(MF || (MF = {}));
/* ---------------------------------------------------------------
 * main.ts — 入口：装配世界 / 飞机 / 相机 / HUD，跑主循环
 * 只有这里直接接触 vendor SDK。
 * ------------------------------------------------------------- */
var MF;
(function (MF) {
    let G = null;
    function bindVendorHost() {
        /* 唯一的 SDK 适配点：官方文件若有不同签名，只改这一处 */
        return MF.Vendor.initSDK({ width: MF.VIEW_W, height: MF.VIEW_H });
    }
    function boot() {
        const host = bindVendorHost();
        const ctx = host.canvas.getContext("2d");
        if (!ctx)
            throw new Error("NO 2D CONTEXT");
        const world = MF.buildWorld();
        const controls = new MF.Controls();
        const game = {
            host,
            ctx,
            renderer: new MF.Renderer(ctx, MF.VIEW_W, MF.VIEW_H),
            world,
            plane: MF.createPlane(),
            cam: new MF.CameraRig(),
            mission: new MF.Mission(),
            controls,
            hud: new MF.Hud(ctx, MF.VIEW_W, MF.VIEW_H),
            paused: false,
            frozen: false,
            time: 0,
        };
        G = game;
        controls.onToggleView = () => {
            game.cam.toggle();
            game.cam.update(0, game.plane, true);
        };
        controls.onToggleGear = () => {
            const p = game.plane;
            if (p.status !== "FLYING")
                return;
            p.gearTarget = p.gearTarget > 0.5 ? 0 : 1;
        };
        controls.onRestart = () => resetGame(game);
        controls.onPause = () => { game.paused = !game.paused; };
        controls.attach(window);
        game.cam.update(0, game.plane, true);
        host.onFrame((dt) => {
            if (!game.paused)
                step(game, dt);
            render(game);
        });
        installDevHooks(game);
    }
    MF.boot = boot;
    function resetGame(g) {
        g.plane = MF.createPlane();
        g.mission.reset();
        g.cam.view = "chase";
        g.cam.snap();
        g.cam.update(0, g.plane, true);
        g.paused = false;
        g.frozen = false;
        g.time = 0;
    }
    function step(g, dt) {
        if (g.frozen) {
            g.cam.update(dt, g.plane);
            return;
        }
        if (g.plane.status === "FLYING") {
            const input = g.controls.read();
            MF.updatePlane(g.plane, input, dt);
        }
        else {
            // 落地/坠毁后仍允许滑跑减速
            MF.updatePlane(g.plane, { throttle: 0, pitch: 0, roll: 0, yaw: 0 }, dt);
        }
        g.mission.update(dt, g.plane, g.world.ring);
        g.cam.update(dt, g.plane);
        g.time += dt;
    }
    function render(g) {
        const rnd = g.renderer;
        rnd.begin(g.cam.state);
        rnd.drawSky(g.time);
        // 目标环脉动发光
        const pulse = 0.5 + 0.5 * Math.sin(g.time * 3.2);
        for (let i = 0; i < g.world.ringBoxes.length; i++) {
            g.world.ringBoxes[i].color = pulse > 0.55 ? MF.COL.goldHot : MF.COL.gold;
        }
        for (let i = 0; i < g.world.boxes.length; i++)
            rnd.drawBox(g.world.boxes[i]);
        for (let i = 0; i < g.world.ringBoxes.length; i++)
            rnd.drawBox(g.world.ringBoxes[i]);
        if (g.cam.view === "chase") {
            const parts = MF.planeBoxes(g.plane);
            for (let i = 0; i < parts.length; i++)
                rnd.drawBox(parts[i]);
        }
        rnd.flush();
        // 机体在地面的投影：给出高度参照，降落时更容易判断离地高度
        if (g.cam.view === "chase" && g.plane.agl > 3 && g.plane.status !== "LANDED") {
            const gy = MF.groundHeight(g.plane.x, g.plane.z);
            const sp = rnd.project(g.plane.x, gy + 0.4, g.plane.z);
            if (sp) {
                const k = 554 / Math.max(sp.z, 1);
                const alpha = MF.clamp(0.5 * (1 - g.plane.agl / 620), 0, 0.5);
                const ctx = g.ctx;
                ctx.save();
                ctx.fillStyle = "rgba(18,42,24," + alpha.toFixed(3) + ")";
                ctx.beginPath();
                ctx.ellipse(sp.x, sp.y, 22 * k, 9 * k, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
            }
        }
        g.hud.draw(g.plane, g.mission.state, g.cam.view, rnd, g.world.ring);
        if (g.paused) {
            const ctx = g.ctx;
            ctx.fillStyle = "rgba(4,10,18,0.55)";
            ctx.fillRect(0, 0, MF.VIEW_W, MF.VIEW_H);
            ctx.fillStyle = "#f4fbff";
            ctx.font = "bold 42px 'Segoe UI', system-ui, Arial, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("PAUSED  ·  PRESS P", MF.VIEW_W / 2, MF.VIEW_H / 2);
        }
    }
    /* ---------------------------------------------------------------
     * 开发/截屏钩子：仅用于本地出图，不影响玩法
     * ------------------------------------------------------------- */
    function installDevHooks(g) {
        const api = {
            view: (v) => {
                g.cam.view = v;
                g.cam.snap();
                g.cam.update(0, g.plane, true);
            },
            pose: (o) => {
                const p = g.plane;
                if (o.x !== undefined)
                    p.x = o.x;
                if (o.y !== undefined)
                    p.y = o.y;
                if (o.z !== undefined)
                    p.z = o.z;
                if (o.heading !== undefined)
                    p.heading = o.heading;
                if (o.pitch !== undefined)
                    p.pitch = o.pitch;
                if (o.roll !== undefined)
                    p.roll = o.roll;
                if (o.speed !== undefined)
                    p.speed = o.speed;
                if (o.throttle !== undefined)
                    p.throttle = o.throttle;
                if (o.fuel !== undefined)
                    p.fuel = o.fuel;
                if (o.damage !== undefined)
                    p.damage = o.damage;
                if (o.gear !== undefined) {
                    p.gear = o.gear;
                    p.gearTarget = o.gear;
                }
                if (o.vy !== undefined)
                    p.vy = o.vy;
                p.agl = p.y - MF.groundHeight(p.x, p.z);
                p.status = "FLYING";
                p.onGround = false;
                g.cam.snap();
                g.cam.update(0, p, true);
            },
            phase: (ph) => { g.mission.state.phase = ph; },
            freeze: (v) => { g.frozen = v; },
            banner: (kind, msg, sink) => {
                g.plane.touchdown = { kind, sinkRate: sink, message: msg };
                g.plane.touchTimer = 6;
            },
            time: (t) => { g.time = t; },
            step: (dt, n) => {
                for (let i = 0; i < (n || 1); i++)
                    step(g, dt);
            },
            render: () => render(g),
            stats: () => ({
                boxes: g.renderer.drawnBoxes,
                faces: g.renderer.faceCount,
            }),
        };
        window.MF_DEV = api;
        window.MF_GAME = g;
    }
})(MF || (MF = {}));
/* 启动 */
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => MF.boot());
}
else {
    MF.boot();
}
