/* ---------------------------------------------------------------
 * plane.ts — 飞机状态、飞行物理、着陆判定、体素机体建模
 * ------------------------------------------------------------- */
namespace MF {
  export type FlightStatus = "FLYING" | "LANDED" | "CRASHED";
  export type TouchKind = "" | "PERFECT" | "HARD" | "BELLY" | "OFFRUNWAY" | "CRASH";

  export interface InputAxes {
    throttle: number; // -1..1 油门增减速率
    pitch: number;    // -1..1 正 = 抬头
    roll: number;     // -1..1 正 = 右坡度
    yaw: number;      // -1..1 方向舵
  }

  export interface TouchEvent {
    kind: TouchKind;
    sinkRate: number;
    message: string;
  }

  export interface PlaneState {
    x: number; y: number; z: number;
    speed: number;        // 前向空速 m/s
    vy: number;           // 垂直速度 m/s
    heading: number;      // 度，0 = 北
    pitch: number;        // 度
    roll: number;         // 度
    yawRate: number;
    throttle: number;     // 0..1
    fuel: number;
    damage: number;
    gear: number;         // 0..1 放下比例
    gearTarget: number;   // 0 或 1
    status: FlightStatus;
    onGround: boolean;
    engineOut: boolean;
    agl: number;          // 离地高度
    touchdown: TouchEvent | null;
    touchTimer: number;
    flightTime: number;
    distanceTravelled: number;
  }

  export function createPlane(): PlaneState {
    const s = WORLD_CFG.spawn;
    return {
      x: s.x, y: s.y, z: s.z,
      speed: s.speed,
      vy: 0,
      heading: s.heading,
      pitch: 0,
      roll: 0,
      yawRate: 0,
      throttle: s.throttle,
      fuel: PLANE_CFG.fuelMax,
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

  /** 前向单位向量（仅水平） */
  export function forwardXZ(heading: number): { x: number; z: number } {
    const r = deg2rad(heading);
    return { x: Math.sin(r), z: -Math.cos(r) };
  }

  export function updatePlane(p: PlaneState, input: InputAxes, dt: number): void {
    if (p.status !== "FLYING") return;

    p.flightTime += dt;
    if (p.touchTimer > 0) {
      p.touchTimer -= dt;
      if (p.touchTimer <= 0) p.touchdown = null;
    }

    const cfg = PLANE_CFG;

    /* ---------- 起落架动画 ---------- */
    const gearDelta = dt / cfg.gearTime;
    if (p.gear < p.gearTarget) p.gear = Math.min(p.gearTarget, p.gear + gearDelta);
    else if (p.gear > p.gearTarget) p.gear = Math.max(p.gearTarget, p.gear - gearDelta);

    /* ---------- 油门：独立通道，平滑积分 ---------- */
    p.throttle = clamp(p.throttle + input.throttle * cfg.throttleRate * dt, 0, 1);

    /* ---------- 燃油 ---------- */
    if (p.engineOut) {
      // 没油了，推力为 0
    } else {
      p.fuel -= (cfg.fuelBase + cfg.fuelPerThrottle * p.throttle) * dt;
      if (p.fuel <= 0) {
        p.fuel = 0;
        p.engineOut = true;
      }
    }
    const thrustLevel = p.engineOut ? 0 : p.throttle;

    /* ---------- 操纵面：俯仰、滚转、方向舵 ---------- */
    const dmgFactor = 1 - clamp(p.damage / 100, 0, 0.65); // 损伤削弱操纵
    const stallFactor = p.speed < cfg.stallSpeed ? 0.45 : 1;

    const targetPitch = input.pitch * cfg.pitchMax * stallFactor;
    p.pitch += (targetPitch - p.pitch) * damp(dt, cfg.pitchRate) * dmgFactor;

    const targetRoll = input.roll * cfg.rollMax * dmgFactor;
    p.roll += (targetRoll - p.roll) * damp(dt, cfg.rollRate);

    /* ---------- 速度：推力 - 阻力 - 爬升代价 ---------- */
    const drag = cfg.dragK * p.speed * p.speed + cfg.dragC;
    const climbCost = 9.81 * Math.sin(deg2rad(p.pitch)) * 0.85;
    const overspeedPenalty = p.speed > cfg.maxSpeed ? 4.5 : 0;
    p.speed += ((thrustLevel * cfg.maxThrust) - drag - climbCost - overspeedPenalty) * dt;
    p.speed = clamp(p.speed, 0, 130);

    /* ---------- 航向：坡度产生协调转弯 ---------- */
    const bankRad = deg2rad(p.roll) * 0.82;
    const turnRate = (9.81 * Math.tan(bankRad) / Math.max(p.speed, 34)) *
                     rad2deg(1) * cfg.turnGain;
    p.yawRate = turnRate + input.yaw * 6;
    p.heading = normDeg(p.heading + p.yawRate * dt);

    /* ---------- 垂直速度：俯仰决定升降，失速下沉 ---------- */
    let climb = Math.tan(deg2rad(p.pitch)) * p.speed;
    if (p.speed < cfg.stallSpeed) {
      climb -= (cfg.stallSpeed - p.speed) * 1.7;
    }
    // 低空地面效应，着陆更可控
    const gH = groundHeight(p.x, p.z);
    p.agl = p.y - gH;
    if (p.agl < 90) climb -= (90 - p.agl) * 0.012;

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

  function evaluateTouchdown(p: PlaneState, groundY: number, dt: number): void {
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
    const onRwy = onRunwaySurface(p.x, p.z);
    const overWater = p.x < WORLD_CFG.coastX;
    const aligned = Math.abs(angleDiff(p.heading, RUNWAY.heading)) < 22;

    p.onGround = true;
    p.vy = 0;

    let kind: TouchKind = "HARD";
    let msg = "";

    if (overWater) {
      kind = "CRASH";
      msg = "DITCHED IN THE SEA · PRESS R";
      p.damage = 100;
      p.status = "CRASHED";
    } else if (!onRwy) {
      kind = "OFFRUNWAY";
      msg = "OFF RUNWAY, HULL DAMAGED";
      p.damage = Math.min(100, p.damage + 32);
      p.status = p.damage >= 100 ? "CRASHED" : "LANDED";
      if (p.speed > 72 || sink > 8) {
        p.status = "CRASHED";
        msg = "RAN OFF RUNWAY · PRESS R";
        p.damage = 100;
      }
    } else if (p.gear < 0.9) {
      kind = "BELLY";
      msg = "GEAR UP · BELLY SCRAPE";
      p.damage = Math.min(100, p.damage + 48);
      p.status = p.speed > 68 ? "CRASHED" : "LANDED";
      if (p.status === "CRASHED") msg = "BELLY LANDING BREAKUP · PRESS R";
    } else if (sink <= 4.0 && Math.abs(p.roll) < 13 && p.speed < 90 && aligned) {
      kind = "PERFECT";
      msg = "SMOOTH LANDING · PERFECT TOUCHDOWN";
      p.status = "LANDED";
      p.damage = Math.min(100, p.damage + 1);
    } else if (sink <= 9.5) {
      kind = "HARD";
      msg = "HARD LANDING · HULL DAMAGED";
      p.damage = Math.min(100, p.damage + 12 + (sink - 4) * 3.2);
      p.status = p.damage >= 100 ? "CRASHED" : "LANDED";
    } else {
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
  export function planeBoxes(p: PlaneState): Box[] {
    const out: Box[] = [];
    const rot = eulerMat(p.pitch, -p.heading, p.roll);
    const cosP = Math.cos(deg2rad(p.pitch));

    const put = (lx: number, ly: number, lz: number,
                 sx: number, sy: number, sz: number, color: string) => {
      const w = applyMat(rot, v3(lx, ly, lz));
      out.push({
        cx: p.x + w.x, cy: p.y + w.y, cz: p.z + w.z,
        hx: sx * 0.5, hy: sy * 0.5, hz: sz * 0.5,
        color,
        rotX: p.pitch, rotY: -p.heading, rotZ: p.roll,
      });
    };

    /* 机身：长筒身 + 收窄机头，客机比例 */
    put(0, 0, 0, 5.6, 5.2, 40, COL.planeWhite);
    put(0, -0.15, -21.6, 4.8, 4.8, 4.4, COL.planeWhite);
    put(0, -0.35, -24.8, 3.4, 3.4, 3.2, COL.planeWhite);
    put(0, -0.5, -26.9, 2.1, 2.1, 1.6, COL.planeShade);

    /* 雷达罩 + 机头驾驶舱玻璃 */
    put(0, -0.2, -27.9, 1.6, 1.6, 1.2, COL.planeDark);
    put(0, 1.25, -23.6, 4.0, 1.5, 3.6, COL.planeWindow);
    put(0, 1.95, -22.2, 3.2, 1.0, 2.0, COL.planeWindow);

    /* 大居中舷窗带（两侧） */
    for (const s of [-1, 1]) {
      put(s * 2.83, 0.6, 0, 0.24, 1.7, 33, COL.planeWindow);
      // 舱门
      put(s * 2.86, -0.3, -14, 0.22, 3.2, 2.2, COL.planeShade);
      put(s * 2.88, -0.3, 12, 0.22, 3.2, 2.2, COL.planeShade);
    }

    /* 蓝色腰线 + 浅灰分色带 + 机腹 */
    put(0, -1.25, 0, 5.66, 0.55, 38, "#dbe4ee");
    put(0, -2.0, 0, 5.7, 1.2, 39, COL.planeBlue);
    put(0, -1.55, -21.2, 4.9, 0.9, 4.6, COL.planeBlue);
    put(0, -2.75, 0, 4.8, 0.9, 33, COL.planeShade);

    /* 主翼（下单翼方块） */
    put(0, -0.75, 1, 36, 1.0, 7.6, COL.planeWing);
    put(0, -1.15, 1, 34, 0.7, 6.4, COL.planeShade);
    for (const s of [-1, 1]) {
      // 前缘金属条
      put(s * 8.6, -0.72, -2.6, 17.6, 0.55, 0.9, COL.metal);
      // 翼梢小翼
      put(s * 18.2, 0.85, 1.6, 0.8, 3.2, 4.0, COL.planeBlue);
      // 航行灯
      put(s * 18.6, -0.35, -0.9, 1.2, 1.0, 1.2, s > 0 ? COL.green : COL.red);
    }

    /* 尾锥 + 平尾 + 垂尾 */
    put(0, 0.2, 21.2, 4.4, 3.6, 4.0, COL.planeWhite);
    put(0, 0.15, 23.0, 2.6, 2.4, 2.0, COL.planeShade);
    put(0, 0.9, 20.6, 13.5, 0.8, 4.0, COL.planeWing);
    put(0, 3.5, 20.9, 1.0, 5.4, 5.0, COL.planeBlue);
    put(0, 6.9, 21.3, 0.9, 2.0, 3.4, COL.planeBlue);
    put(0, 8.1, 21.8, 0.8, 1.0, 2.0, COL.planeBlueDark);

    /* 两台发动机 */
    for (const s of [-1, 1]) {
      put(s * 9.2, -2.7, -0.2, 3.8, 3.6, 8.6, COL.planeWhite);
      put(s * 9.2, -2.7, -4.5, 3.6, 3.4, 1.2, COL.metal);
      put(s * 9.2, -2.7, -5.1, 2.6, 2.4, 0.5, COL.planeDark);
      put(s * 9.2, -2.7, 4.2, 3.0, 2.8, 1.0, COL.planeShade);
      // 挂架
      put(s * 9.2, -1.3, -0.2, 1.2, 2.2, 3.6, COL.planeWing);
    }

    /* 起落架：放下时伸出，收起时缩回机身 */
    const g = clamp(p.gear, 0, 1);
    if (g > 0.08) {
      const drop = g;
      // 前起落架
      put(0, -3.3 * drop - 0.4, -18.5, 0.7, 3.4 * drop, 0.7, COL.gear);
      put(0, -5.1 * drop - 0.4, -18.5, 1.7, 1.7, 1.7, COL.tire);
      for (const s of [-1, 1]) {
        // 主起落架
        put(s * 3.5, -3.4 * drop - 0.4, 2.5, 0.8, 3.6 * drop, 0.8, COL.gear);
        put(s * 3.5, -5.1 * drop - 0.4, 2.5, 1.9, 1.9, 2.4, COL.tire);
        put(s * 3.5, -3.4 * drop - 0.4, 2.5, 2.6, 0.7, 1.6, COL.planeShade);
      }
    }

    /* 垂直尾翼根部的公司色块，视觉收尾 */
    put(0, -2.55, 17.5, 4.4, 0.7, 6.0, COL.planeBlueDark);

    return out;
  }

  /** 机头位置（驾驶舱相机用） */
  export function cockpitAnchor(p: PlaneState): Vec3 {
    const rot = eulerMat(p.pitch, -p.heading, p.roll);
    const local = v3(0, 1.75, -23.8);
    const w = applyMat(rot, local);
    return v3(p.x + w.x, p.y + w.y, p.z + w.z);
  }
}
