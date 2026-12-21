/* ---------------------------------------------------------------
 * math.ts — 向量、角度、欧拉旋转矩阵、可复现随机数
 * ------------------------------------------------------------- */
namespace MF {
  export interface Vec3 { x: number; y: number; z: number; }

  export function v3(x = 0, y = 0, z = 0): Vec3 { return { x, y, z }; }

  export function clamp(v: number, lo: number, hi: number): number {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  export function lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  }

  /** 帧率无关的平滑插值系数 */
  export function damp(dt: number, rate: number): number {
    return 1 - Math.exp(-rate * dt);
  }

  export function deg2rad(d: number): number { return d * Math.PI / 180; }
  export function rad2deg(r: number): number { return r * 180 / Math.PI; }

  /** 角度归一化到 [-180, 180) */
  export function normDeg(a: number): number {
    let r = a % 360;
    if (r >= 180) r -= 360;
    if (r < -180) r += 360;
    return r;
  }

  /** 两个角度之间的最短差值 */
  export function angleDiff(a: number, b: number): number {
    return normDeg(a - b);
  }

  /** 3x3 行主序矩阵 */
  export type Mat3 = number[];

  export function mat3Mul(a: Mat3, b: Mat3): Mat3 {
    const o: Mat3 = new Array(9);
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

  /** 欧拉角（度）→ 矩阵，顺序：先滚转 Z，再俯仰 X，最后偏航 Y */
  export function eulerMat(rotX: number, rotY: number, rotZ: number): Mat3 {
    const cx = Math.cos(deg2rad(rotX)), sx = Math.sin(deg2rad(rotX));
    const cy = Math.cos(deg2rad(rotY)), sy = Math.sin(deg2rad(rotY));
    const cz = Math.cos(deg2rad(rotZ)), sz = Math.sin(deg2rad(rotZ));

    const mx: Mat3 = [1, 0, 0, 0, cx, -sx, 0, sx, cx];
    const my: Mat3 = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
    const mz: Mat3 = [cz, -sz, 0, sz, cz, 0, 0, 0, 1];

    return mat3Mul(my, mat3Mul(mx, mz));
  }

  export function applyMat(m: Mat3, v: Vec3): Vec3 {
    return {
      x: m[0] * v.x + m[1] * v.y + m[2] * v.z,
      y: m[3] * v.x + m[4] * v.y + m[5] * v.z,
      z: m[6] * v.x + m[7] * v.y + m[8] * v.z,
    };
  }

  /** 可复现伪随机（世界生成用，保证截图一致） */
  export function makeRng(seed: number): () => number {
    let a = seed >>> 0;
    return function (): number {
      a += 0x6D2B79F5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** 十六进制颜色 → [r,g,b] */
  export function hexToRgb(hex: string): number[] {
    const h = hex.replace("#", "");
    return [
      parseInt(h.substring(0, 2), 16),
      parseInt(h.substring(2, 4), 16),
      parseInt(h.substring(4, 6), 16),
    ];
  }

  export function rgbToCss(r: number, g: number, b: number): string {
    return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
  }
}
