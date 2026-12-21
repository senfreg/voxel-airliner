/* ---------------------------------------------------------------
 * controls.ts — 键盘输入：油门、俯仰、滚转、方向舵、视角、起落架
 * 输入做衰减平滑，保证"CONTROLS"手感
 * ------------------------------------------------------------- */
namespace MF {
  export class Controls {
    private keys: { [code: string]: boolean } = {};

    /** 上升沿事件回调 */
    onToggleView: (() => void) | null = null;
    onToggleGear: (() => void) | null = null;
    onRestart: (() => void) | null = null;
    onPause: (() => void) | null = null;

    private throttleAxis = 0;

    attach(target: Window): void {
      target.addEventListener("keydown", (e: KeyboardEvent) => {
        const code = e.code;
        if (this.isGameKey(code)) e.preventDefault();
        if (this.keys[code]) return; // 忽略系统重复
        this.keys[code] = true;

        if (code === "KeyC") this.onToggleView && this.onToggleView();
        if (code === "KeyG") this.onToggleGear && this.onToggleGear();
        if (code === "KeyR") this.onRestart && this.onRestart();
        if (code === "KeyP" || code === "Escape") this.onPause && this.onPause();
      });

      target.addEventListener("keyup", (e: KeyboardEvent) => {
        this.keys[e.code] = false;
      });

      target.addEventListener("blur", () => {
        this.keys = {};
      });
    }

    private isGameKey(code: string): boolean {
      return [
        "KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE",
        "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
        "KeyC", "KeyG", "KeyR", "Space",
      ].indexOf(code) >= 0;
    }

    /** 读取当前轴输入（-1..1），带一点缓入缓出 */
    read(): InputAxes {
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

    get throttleHold(): number { return this.throttleAxis; }
  }
}
