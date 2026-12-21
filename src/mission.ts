/* ---------------------------------------------------------------
 * mission.ts — 任务流程：穿环导航 → 进近对正 → 着陆评分
 * ------------------------------------------------------------- */
namespace MF {
  export type Phase = "NAV" | "APPROACH" | "LANDED" | "CRASHED";

  export interface MissionState {
    phase: Phase;
    score: number;
    ringPassed: boolean;
    message: string;
    messageTimer: number;
    ringDistance: number;
    runwayDistance: number;
    timeLeftHint: string;
    criteria: string[];
  }

  export class Mission {
    state: MissionState = {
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

    reset(): void {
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

    update(dt: number, p: PlaneState, ring: { x: number; y: number; z: number; radius: number }): void {
      const s = this.state;
      if (s.messageTimer > 0) s.messageTimer -= dt;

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
        } else if (p.status !== "FLYING") {
          // 没穿环就直接接地/坠毁：同样结算，但拿不到导航奖励
          if (p.status === "LANDED") {
            s.phase = "LANDED";
            s.score += 400 + Math.round(p.fuel * 2) - Math.round(p.damage * 4);
            s.message = "LANDED · RING NOT CLEARED";
          } else {
            s.phase = "CRASHED";
            s.score = Math.round(s.score * 0.2);
            s.message = "MISSION FAILED · PRESS R";
          }
          s.messageTimer = 999;
        }
      } else if (s.phase === "APPROACH") {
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
        } else if (p.status === "CRASHED") {
          s.phase = "CRASHED";
          s.score = Math.round(s.score * 0.2);
          s.message = "MISSION FAILED · PRESS R";
          s.messageTimer = 999;
        }
      }
    }

    /** 屏幕上的进度提示 */
    get objective(): string {
      return objectiveText(this.state);
    }
  }

  /** HUD 用：把任务状态转成一行目标文案 */
  export function objectiveText(s: MissionState): string {
    if (s.phase === "NAV") return "FLY TO THE GOLD RING  " + Math.round(s.ringDistance) + " m";
    if (s.phase === "APPROACH") return "FINAL APPROACH · RUNWAY " + Math.round(s.runwayDistance) + " m";
    if (s.phase === "LANDED") return "LANDED · SCORE " + s.score;
    return "CRASHED · PRESS R";
  }
}
