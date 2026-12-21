/* ---------------------------------------------------------------
 * constants.ts — 全局配置：画布、配色、飞机参数、世界尺寸
 * 所有可调数值集中在这里，方便手感调整。
 * ------------------------------------------------------------- */
namespace MF {
  /** 逻辑画布尺寸，截图固定 1280x720 */
  export const VIEW_W = 1280;
  export const VIEW_H = 720;

  /** 垂直视场角（度） */
  export const FOV_DEG = 66;
  export const NEAR_Z = 0.8;
  export const FOG_START = 900;
  export const FOG_END = 4000;

  /** 主光方向（只用于面片明暗，不做阴影） */
  export const SUN_DIR = { x: -0.42, y: 0.80, z: 0.43 };

  export const COL = {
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
  export const PLANE_CFG = {
    maxThrust: 15.5,      // 满油门加速度 m/s^2
    dragK: 0.00155,       // 二次阻力
    dragC: 0.55,          // 线性阻力
    stallSpeed: 27,       // 失速速度 m/s
    maxSpeed: 108,
    pitchMax: 19,         // 俯仰上限（度）
    rollMax: 34,          // 坡度上限（度）
    pitchRate: 3.4,       // 俯仰响应速率
    rollRate: 4.8,        // 滚转响应速率
    throttleRate: 0.42,   // 油门变化速率 /s
    fuelMax: 100,
    fuelBase: 0.05,       // 怠速油耗 /s
    fuelPerThrottle: 0.21,// 满油门额外油耗 /s
    damageMax: 100,
    turnGain: 2.05,       // 转弯增益
    gearTime: 2.2,        // 起落架收放秒数
    contactGear: 6.55,     // 起落架放下时的接地高度
    contactBelly: 3.5,    // 机腹接地高度
  };

  /** 跑道 / 世界布局 */
  export const RUNWAY = {
    cx: 0,
    cz: 0,
    halfW: 26,
    halfL: 1050,
    heading: 0,           // 0 = 正北（-Z），进近方向
    elev: 1.2,
  };

  export const WORLD_CFG = {
    groundSize: 9000,
    coastX: -820,         // 海岸线，向西是海
    beachW: 120,
    /** 金色目标环 */
    ring: { x: 0, y: 96, z: 1600, radius: 56, segs: 30 },
    /** 初始位置：跑道北侧 2.8km、高度 320m */
    spawn: { x: 0, y: 320, z: 2850, heading: 0, speed: 74, throttle: 0.62 },
  };
}
