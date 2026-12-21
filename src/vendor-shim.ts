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
namespace MF.Vendor {
  export interface GameHost {
    canvas: HTMLCanvasElement;
    /** 注册每帧回调（缺省时游戏会退回 requestAnimationFrame） */
    onFrame(cb: (dt: number) => void): void;
  }

  export interface HostOptions {
    width: number;
    height: number;
    container?: HTMLElement | null;
  }

  /** 官方 SDK 的入口签名占位 */
  export function initSDK(opts: HostOptions): GameHost {
    const container = opts.container ||
      document.getElementById("game-root") ||
      document.body;

    let canvas = container.querySelector("canvas") as HTMLCanvasElement | null;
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
      onFrame(cb: (dt: number) => void): void {
        let prev = 0;
        const tick = (ts: number) => {
          const dt = prev ? Math.min(0.05, (ts - prev) / 1000) : 1 / 60;
          prev = ts;
          cb(dt);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
    };
  }
}
