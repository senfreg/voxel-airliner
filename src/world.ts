/* ---------------------------------------------------------------
 * world.ts — 场景生成
 * 明亮日间体素世界：草地、沙滩、海面、跑道、方块云、树林、
 * 远处丘陵、金色导航环、跑道灯。全部静态，构建一次。
 * ------------------------------------------------------------- */
namespace MF {
  export interface World {
    boxes: Box[];
    ringBoxes: Box[];
    ring: { x: number; y: number; z: number; radius: number };
  }

  function box(cx: number, cy: number, cz: number,
               sx: number, sy: number, sz: number,
               color: string, far?: number, soft?: boolean): Box {
    return {
      cx, cy, cz,
      hx: sx * 0.5, hy: sy * 0.5, hz: sz * 0.5,
      color, far, soft,
    };
  }

  export function buildWorld(): World {
    const rng = makeRng(20261221);
    const boxes: Box[] = [];
    const G = WORLD_CFG.groundSize;
    const RY = RUNWAY;

    /* --- 海面 + 沙滩：切成网格，保证雾化有层次 --- */
    const seaRight = WORLD_CFG.coastX - WORLD_CFG.beachW * 0.5;
    const seaLeft = -8600;
    const oceanTile = 1500;
    let col = 0;
    for (let x0 = seaRight - oceanTile; x0 > seaLeft; x0 -= oceanTile) {
      for (let iz = -3; iz < 3; iz++) {
        const cxz = iz * oceanTile + oceanTile * 0.5;
        const wave = ((col + iz * 3) % 5 === 0);
        boxes.push(box(x0 + oceanTile * 0.5, 0, cxz, oceanTile + 2, 1.4, oceanTile + 2,
          wave ? "#3aa0e2" : COL.sea, 9000));
      }
      col++;
    }

    /* 近岸深水带：切成短段，避免超长面片在近平面裁剪时拉出细条 */
    for (let iz = -3; iz < 3; iz++) {
      for (let k = 0; k < 6; k++) {
        boxes.push(box(seaRight - 70, 0.1, iz * 1500 + k * 250 + 125,
          140, 1.6, 252, COL.seaDeep, 9000));
      }
    }

    /* 沙滩带 */
    for (let iz = -6; iz < 6; iz++) {
      for (let k = 0; k < 4; k++) {
        boxes.push(box(WORLD_CFG.coastX + WORLD_CFG.beachW * 0.5 - 10, 0.3,
          iz * 750 + k * 188 + 94, WORLD_CFG.beachW + 40, 1.4, 190, COL.sand, 9000));
      }
    }

    /* --- 草地：体素地块网格，交错两种绿 --- */
    const tile = 1000;
    const landX0 = WORLD_CFG.coastX + WORLD_CFG.beachW - 20;
    for (let ix = 0; ix < 6; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        const cxx = landX0 + ix * tile + tile * 0.5;
        const czz = iz * tile + tile * 0.5;
        const col = (ix + iz) % 2 === 0 ? COL.grass : COL.grassDark;
        boxes.push(box(cxx, -0.6, czz, tile + 2, 2.0, tile + 2, col));
      }
    }

    /* --- 田垄色块：打破纯绿，做出体素农场地貌 --- */
    const fieldCols = [COL.grassLight, "#8fd06f", "#c9d98a", "#7cbf62", "#d6cf8e"];
    for (let i = 0; i < 72; i++) {
      const fx = -420 + rng() * 3600;
      const fz = -2400 + rng() * 5900;
      if (Math.abs(fx) < 150) continue;          // 让开跑道
      if (fx < landX0 + 30) continue;            // 让开沙滩
      if (Math.abs(fz - 760) < 240 && fx < 460) continue; // 让开航站楼
      const w = 180 + rng() * 320;
      const d = 180 + rng() * 320;
      boxes.push(box(fx, 0.5, fz, w, 0.35, d,
        fieldCols[Math.floor(rng() * fieldCols.length)], 4200));
    }

    /* --- 跑道主体 + 道肩：沿 Z 切段，保证画家算法的遮挡关系正确 --- */
    const RW_SEG = 150;
    for (let z = -RY.halfL - 30; z < RY.halfL + 30; z += RW_SEG) {
      const len = Math.min(RW_SEG, RY.halfL + 30 - z);
      boxes.push(box(RY.cx, RY.elev - 0.5, z + len * 0.5,
        RY.halfW * 2 + 22, 1.4, len + 0.5, COL.taxi));
      boxes.push(box(RY.cx, RY.elev, z + len * 0.5,
        RY.halfW * 2, 1.5, len + 0.2, COL.runway));
    }

    /* --- 中线虚线 --- */
    for (let z = -RY.halfL + 40; z < RY.halfL - 40; z += 90) {
      boxes.push(box(RY.cx, RY.elev + 0.9, z, 2.6, 0.6, 46, COL.mark, 2600));
    }

    /* --- 两端入口标线（斑马条） --- */
    for (const end of [-1, 1]) {
      const z0 = end * (RY.halfL - 30);
      for (let k = -5; k <= 5; k++) {
        boxes.push(box(k * 4.2, RY.elev + 0.95, z0, 2.4, 0.6, 34, COL.mark, 2600));
      }
      // 接地带方块
      for (let k = -3; k <= 3; k++) {
        boxes.push(box(k * 7.0, RY.elev + 0.95, z0 - end * 150, 3.0, 0.6, 26, COL.mark, 2600));
      }
    }

    /* --- 跑道边灯 --- */
    for (let z = -RY.halfL; z <= RY.halfL; z += 150) {
      for (const s of [-1, 1]) {
        boxes.push(box(s * (RY.halfW + 9), RY.elev + 1.4, z, 2.2, 2.0, 2.2, COL.amber, 2200));
      }
    }

    /* --- 进近灯：跑道北端外延 900m，帮助对准 --- */
    for (let i = 0; i < 12; i++) {
      boxes.push(box(0, RY.elev + 1.6, RY.halfL + 60 + i * 78, 3.0, 3.0, 3.0, COL.mark, 2600));
    }
    for (let i = 0; i < 12; i++) {
      for (const s of [-1, 1]) {
        boxes.push(box(s * 16, RY.elev + 1.3, RY.halfL + 90 + i * 78, 2.0, 2.4, 2.0, COL.amber, 2400));
      }
    }

    /* --- 停机坪 + 航站楼 + 塔台 + 机库 --- */
    boxes.push(box(150, RY.elev - 0.1, 760, 190, 1.3, 240, COL.taxi, 3000));
    boxes.push(box(215, 12, 760, 90, 24, 190, COL.planeWhite, 3200));
    boxes.push(box(215, 25.5, 760, 96, 3, 196, COL.planeBlue, 3200));
    // 塔台
    boxes.push(box(300, 16, 520, 14, 30, 14, COL.planeShade, 2600));
    boxes.push(box(300, 33, 520, 24, 6, 24, COL.planeWindow, 2600));
    boxes.push(box(300, 37, 520, 26, 2.4, 26, COL.planeWhite, 2600));
    // 机库
    boxes.push(box(320, 9, 980, 74, 18, 100, COL.planeShade, 3000));
    boxes.push(box(320, 18.6, 980, 78, 3, 104, COL.metal, 3000));

    /* --- 树林：跑道东侧成片，西侧靠海少量 --- */
    const treeAt = (tx: number, tz: number) => {
      const h = 8 + Math.floor(rng() * 5);
      boxes.push(box(tx, h * 0.5, tz, 2.2, h, 2.2, COL.trunk, 2000));
      const w = 9 + rng() * 4;
      boxes.push(box(tx, h + w * 0.28, tz, w, w * 0.55, w,
        rng() > 0.5 ? COL.tree : COL.treeLight, 2000));
      boxes.push(box(tx, h + w * 0.62, tz, w * 0.62, w * 0.36, w * 0.62, COL.treeLight, 2000));
    };

    for (let i = 0; i < 62; i++) {
      const tx = 180 + rng() * 1600;
      const tz = -900 + rng() * 3900;
      if (Math.abs(tz - 760) < 260 && tx < 420) continue; // 让开航站楼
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
      boxes.push(box(hx, 24 + rng() * 30, hz, 520 + rng() * 500, 60 + rng() * 90, 420 + rng() * 400,
        rng() > 0.5 ? COL.hill : COL.hillFar, 6200));
    }
    for (let i = 0; i < 8; i++) {
      const hx = -2600 + rng() * 3600;
      const hz = -3200 - rng() * 1200;
      boxes.push(box(hx, 22, hz, 600 + rng() * 400, 55 + rng() * 60, 500 + rng() * 300,
        COL.hillFar, 6200));
    }

    /* --- 方块云：3~5 块拼一朵，成层分布 --- */
    const cloudAt = (cx: number, cy: number, cz: number, scale: number) => {
      const n = 3 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        const ox = (rng() - 0.5) * 90 * scale;
        const oz = (rng() - 0.5) * 70 * scale;
        const oy = (rng() - 0.5) * 16 * scale;
        const w = (46 + rng() * 46) * scale;
        const h = (20 + rng() * 16) * scale;
        const d = (40 + rng() * 40) * scale;
        boxes.push(box(cx + ox, cy + oy, cz + oz, w, h, d,
          rng() > 0.35 ? COL.cloud : COL.cloudShade, 7000, true));
      }
    };

    for (let i = 0; i < 26; i++) {
      const cx = -3000 + rng() * 6200;
      const cz = -3800 + rng() * 7600;
      const cy = 430 + rng() * 320;
      // 进近走廊与跑道上空留白，避免云糊住镜头
      if (Math.abs(cx) < 320 && cz > 560) continue;
      if (Math.abs(cx) < 260 && Math.abs(cz) < 900) continue;
      cloudAt(cx, cy, cz, 0.9 + rng() * 0.9);
    }

    /* --- 金色导航环 --- */
    const ringCfg = WORLD_CFG.ring;
    const ringBoxes: Box[] = [];
    for (let i = 0; i < ringCfg.segs; i++) {
      const a = (i / ringCfg.segs) * Math.PI * 2;
      ringBoxes.push({
        cx: ringCfg.x + Math.cos(a) * ringCfg.radius,
        cy: ringCfg.y + Math.sin(a) * ringCfg.radius,
        cz: ringCfg.z,
        hx: 4.2, hy: 7.5, hz: 4.2,
        color: COL.gold,
        rotZ: rad2deg(a) + 90,
        noFog: false,
      });
    }
    // 环的上下两个挂点，增加识别度
    ringBoxes.push(box(ringCfg.x, ringCfg.y + ringCfg.radius + 14, ringCfg.z, 6, 12, 6, COL.goldHot));
    ringBoxes.push(box(ringCfg.x, ringCfg.y - ringCfg.radius - 14, ringCfg.z, 6, 12, 6, COL.goldHot));

    return {
      boxes,
      ringBoxes,
      ring: { x: ringCfg.x, y: ringCfg.y, z: ringCfg.z, radius: ringCfg.radius },
    };
  }

  /** 判断是否在跑道面上 */
  export function onRunwaySurface(x: number, z: number): boolean {
    return Math.abs(x - RUNWAY.cx) <= RUNWAY.halfW &&
           Math.abs(z - RUNWAY.cz) <= RUNWAY.halfL;
  }

  /** 地面高度（当前是平地 + 跑道抬升） */
  export function groundHeight(x: number, z: number): number {
    if (x < WORLD_CFG.coastX) {
      return 0.2; // 海面
    }
    if (onRunwaySurface(x, z)) {
      return RUNWAY.elev + 0.75; // 跑道表面
    }
    return 0.4; // 草地
  }
}
