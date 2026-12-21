/* ---------------------------------------------------------------
 * camera.ts — 追尾第三人称 / 驾驶舱第一人称
 * ------------------------------------------------------------- */
namespace MF {
  export type ViewMode = "chase" | "cockpit";

  export class CameraRig {
    view: ViewMode = "chase";
    state: CamState = { x: 0, y: 120, z: 300, yaw: 0, pitch: 0, roll: 0, fov: FOV_DEG };

    private cx = 0; private cy = 0; private cz = 0;
    private cyaw = 0; private cpitch = 0; private croll = 0;
    private initialised = false;
    /** 撞击/失速时的抖动强度 */
    shake = 0;

    toggle(): void {
      this.view = this.view === "chase" ? "cockpit" : "chase";
      this.initialised = false;
    }

    snap(): void { this.initialised = false; }

    update(dt: number, p: PlaneState, force = false): void {
      const f = forwardXZ(p.heading);

      let tx: number, ty: number, tz: number;
      let tyaw: number, tpitch: number, troll: number;

      if (this.view === "chase") {
        const back = 44, up = 15, side = 11;
        const rgt = { x: Math.cos(deg2rad(p.heading)), z: Math.sin(deg2rad(p.heading)) };
        // 轻微 3/4 侧面，机身长度、舷窗、发动机都露出来
        tx = p.x - f.x * back + rgt.x * side;
        ty = p.y + up - Math.sin(deg2rad(p.pitch)) * 12;
        tz = p.z - f.z * back + rgt.z * side;
        // 让机体落在画面正中：水平偏角 = atan(侧移 / 后移)
        tyaw = p.heading - rad2deg(Math.atan2(side, back));
        tpitch = p.pitch - rad2deg(Math.atan2(up * 0.86, Math.sqrt(back * back + side * side)));
        troll = p.roll * 0.32;
      } else {
        const anchor = cockpitAnchor(p);
        tx = anchor.x;
        ty = anchor.y;
        tz = anchor.z;
        tyaw = p.heading;
        tpitch = p.pitch;
        troll = p.roll * 0.92;
      }

      if (!this.initialised || force) {
        this.cx = tx; this.cy = ty; this.cz = tz;
        this.cyaw = tyaw; this.cpitch = tpitch; this.croll = troll;
        this.initialised = true;
      } else {
        const posK = this.view === "chase" ? damp(dt, 6.5) : 1;
        const rotK = this.view === "chase" ? damp(dt, 5.5) : damp(dt, 14);

        this.cx = lerp(this.cx, tx, posK);
        this.cy = lerp(this.cy, ty, posK);
        this.cz = lerp(this.cz, tz, posK);
        this.cyaw = normDeg(this.cyaw + angleDiff(tyaw, this.cyaw) * rotK);
        this.cpitch = lerp(this.cpitch, tpitch, rotK);
        this.croll = lerp(this.croll, troll, rotK);
      }

      // 抖动
      let jx = 0, jy = 0, jr = 0;
      const turbulence = p.speed < PLANE_CFG.stallSpeed ? 1 : 0;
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
        fov: this.view === "chase" ? FOV_DEG : FOV_DEG + 6,
      };
    }
  }
}
