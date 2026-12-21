/* ---------------------------------------------------------------
 * main.ts — 入口：装配世界 / 飞机 / 相机 / HUD，跑主循环
 * 只有这里直接接触 vendor SDK。
 * ------------------------------------------------------------- */
namespace MF {
  interface GameContext {
    host: MF.Vendor.GameHost;
    ctx: CanvasRenderingContext2D;
    renderer: Renderer;
    world: World;
    plane: PlaneState;
    cam: CameraRig;
    mission: Mission;
    controls: Controls;
    hud: Hud;
    paused: boolean;
    frozen: boolean;
    time: number;
  }

  let G: GameContext | null = null;

  function bindVendorHost(): MF.Vendor.GameHost {
    /* 唯一的 SDK 适配点：官方文件若有不同签名，只改这一处 */
    return MF.Vendor.initSDK({ width: VIEW_W, height: VIEW_H });
  }

  export function boot(): void {
    const host = bindVendorHost();
    const ctx = host.canvas.getContext("2d");
    if (!ctx) throw new Error("NO 2D CONTEXT");

    const world = buildWorld();
    const controls = new Controls();

    const game: GameContext = {
      host,
      ctx,
      renderer: new Renderer(ctx, VIEW_W, VIEW_H),
      world,
      plane: createPlane(),
      cam: new CameraRig(),
      mission: new Mission(),
      controls,
      hud: new Hud(ctx, VIEW_W, VIEW_H),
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
      if (p.status !== "FLYING") return;
      p.gearTarget = p.gearTarget > 0.5 ? 0 : 1;
    };
    controls.onRestart = () => resetGame(game);
    controls.onPause = () => { game.paused = !game.paused; };

    controls.attach(window);
    game.cam.update(0, game.plane, true);

    host.onFrame((dt: number) => {
      if (!game.paused) step(game, dt);
      render(game);
    });

    installDevHooks(game);
  }

  function resetGame(g: GameContext): void {
    g.plane = createPlane();
    g.mission.reset();
    g.cam.view = "chase";
    g.cam.snap();
    g.cam.update(0, g.plane, true);
    g.paused = false;
    g.frozen = false;
    g.time = 0;
  }

  function step(g: GameContext, dt: number): void {
    if (g.frozen) { g.cam.update(dt, g.plane); return; }
    if (g.plane.status === "FLYING") {
      const input = g.controls.read();
      updatePlane(g.plane, input, dt);
    } else {
      // 落地/坠毁后仍允许滑跑减速
      updatePlane(g.plane, { throttle: 0, pitch: 0, roll: 0, yaw: 0 }, dt);
    }
    g.mission.update(dt, g.plane, g.world.ring);
    g.cam.update(dt, g.plane);
    g.time += dt;
  }

  function render(g: GameContext): void {
    const rnd = g.renderer;
    rnd.begin(g.cam.state);
    rnd.drawSky(g.time);

    // 目标环脉动发光
    const pulse = 0.5 + 0.5 * Math.sin(g.time * 3.2);
    for (let i = 0; i < g.world.ringBoxes.length; i++) {
      g.world.ringBoxes[i].color = pulse > 0.55 ? COL.goldHot : COL.gold;
    }

    for (let i = 0; i < g.world.boxes.length; i++) rnd.drawBox(g.world.boxes[i]);
    for (let i = 0; i < g.world.ringBoxes.length; i++) rnd.drawBox(g.world.ringBoxes[i]);

    if (g.cam.view === "chase") {
      const parts = planeBoxes(g.plane);
      for (let i = 0; i < parts.length; i++) rnd.drawBox(parts[i]);
    }

    rnd.flush();

    // 机体在地面的投影：给出高度参照，降落时更容易判断离地高度
    if (g.cam.view === "chase" && g.plane.agl > 3 && g.plane.status !== "LANDED") {
      const gy = groundHeight(g.plane.x, g.plane.z);
      const sp = rnd.project(g.plane.x, gy + 0.4, g.plane.z);
      if (sp) {
        const k = 554 / Math.max(sp.z, 1);
        const alpha = clamp(0.5 * (1 - g.plane.agl / 620), 0, 0.5);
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
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = "#f4fbff";
      ctx.font = "bold 42px 'Segoe UI', system-ui, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("PAUSED  ·  PRESS P", VIEW_W / 2, VIEW_H / 2);
    }
  }

  /* ---------------------------------------------------------------
   * 开发/截屏钩子：仅用于本地出图，不影响玩法
   * ------------------------------------------------------------- */
  function installDevHooks(g: GameContext): void {
    const api = {
      view: (v: ViewMode) => {
        g.cam.view = v;
        g.cam.snap();
        g.cam.update(0, g.plane, true);
      },
      pose: (o: {
        x?: number; y?: number; z?: number; heading?: number;
        pitch?: number; roll?: number; speed?: number;
        throttle?: number; fuel?: number; damage?: number;
        gear?: number; vy?: number;
      }) => {
        const p = g.plane;
        if (o.x !== undefined) p.x = o.x;
        if (o.y !== undefined) p.y = o.y;
        if (o.z !== undefined) p.z = o.z;
        if (o.heading !== undefined) p.heading = o.heading;
        if (o.pitch !== undefined) p.pitch = o.pitch;
        if (o.roll !== undefined) p.roll = o.roll;
        if (o.speed !== undefined) p.speed = o.speed;
        if (o.throttle !== undefined) p.throttle = o.throttle;
        if (o.fuel !== undefined) p.fuel = o.fuel;
        if (o.damage !== undefined) p.damage = o.damage;
        if (o.gear !== undefined) { p.gear = o.gear; p.gearTarget = o.gear; }
        if (o.vy !== undefined) p.vy = o.vy;
        p.agl = p.y - groundHeight(p.x, p.z);
        p.status = "FLYING";
        p.onGround = false;
        g.cam.snap();
        g.cam.update(0, p, true);
      },
      phase: (ph: Phase) => { g.mission.state.phase = ph; },
      freeze: (v: boolean) => { g.frozen = v; },
      banner: (kind: TouchKind, msg: string, sink: number) => {
        g.plane.touchdown = { kind, sinkRate: sink, message: msg };
        g.plane.touchTimer = 6;
      },
      time: (t: number) => { g.time = t; },
      step: (dt: number, n: number) => {
        for (let i = 0; i < (n || 1); i++) step(g, dt);
      },
      render: () => render(g),
      stats: () => ({
        boxes: g.renderer.drawnBoxes,
        faces: g.renderer.faceCount,
      }),
    };
    (window as any).MF_DEV = api;
    (window as any).MF_GAME = g;
  }
}

/* 启动 */
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => MF.boot());
} else {
  MF.boot();
}
