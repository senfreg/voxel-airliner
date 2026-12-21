// FlightGame/Aircraft/plane-renderer.js - voxel airliner body, front three-quarter chase view.
// Replicates the reference aircraft itself: stepped white fuselage, blue cheatline, a long
// row of cabin windows, outlined doors, black cockpit panes, swept voxel wings, a tall
// stepped tail fin, big fan engines with visible blades, and landing gear down.
function vpoly(ctx, pts, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function vline(ctx, pts, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
}
// A row of little voxel cubes along a segment: the stepped block edge of the reference.
function voxelEdge(ctx, x1, y1, x2, y2, n, size, c1, c2) {
  for (let i = 0; i < n; i++) {
    const t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    ctx.fillStyle = i % 2 ? c1 : c2;
    ctx.fillRect(x, y, size, size * 0.72);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillRect(x, y, size, size * 0.22);
  }
}
function drawEngine(ctx, cx, cy, rx, ry) {
  // Pylon up to the wing.
  vpoly(ctx, [[cx - rx * 0.28, cy - ry * 0.72], [cx + rx * 0.42, cy - ry * 1.28],
    [cx + rx * 0.72, cy - ry * 1.2], [cx + rx * 0.4, cy - ry * 0.6]], '#e8f1f7');
  // Stepped nacelle rings, widest at the intake lip.
  const rings = [[1.0, '#ffffff'], [0.93, '#eef5fa'], [0.86, '#e2edf5'], [0.79, '#d5e5f0']];
  for (const [k, c] of rings) {
    ctx.fillStyle = c; ctx.beginPath();
    ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(90,130,160,.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.42, rx * 0.8, ry * 0.5, 0, 0, Math.PI); ctx.fill();
  // Black intake, radial fan blades, spinner hub.
  ctx.fillStyle = '#0b1620'; ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.72, ry * 0.72, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7d99ad'; ctx.lineWidth = Math.max(2, rx * 0.045);
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rx * 0.14, cy + Math.sin(a) * ry * 0.14);
    ctx.lineTo(cx + Math.cos(a + 0.42) * rx * 0.68, cy + Math.sin(a + 0.42) * ry * 0.68);
    ctx.stroke();
  }
  ctx.fillStyle = '#c9d9e6'; ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.17, ry * 0.17, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5d7d94'; ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.07, ry * 0.07, 0, 0, 7); ctx.fill();
}
function drawGear(ctx, x, yTop, yWheel, r, twin) {
  ctx.strokeStyle = '#46586a'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(x, yTop); ctx.lineTo(x, yWheel - r * 0.4); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x, yTop + 14); ctx.lineTo(x + r * 1.15, yWheel - r * 0.7); ctx.stroke();
  ctx.fillStyle = '#8fa9bc'; ctx.fillRect(x - 7, yTop + 22, 14, 26);
  const offs = twin ? [-r * 0.78, r * 0.78] : [0];
  for (const o of offs) {
    ctx.fillStyle = '#101418'; ctx.beginPath(); ctx.arc(x + o, yWheel, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#39434c'; ctx.beginPath(); ctx.arc(x + o, yWheel, r * 0.52, 0, 7); ctx.fill();
    ctx.fillStyle = '#aebfcc'; ctx.beginPath(); ctx.arc(x + o, yWheel, r * 0.2, 0, 7); ctx.fill();
  }
}
function drawPlane(ctx, s, landed) {
  ctx.save();
  ctx.translate(0, landed ? 26 : 0);
  if (s.ringAim) {
    // Cover composition: smaller, lower-left, nose pitched up so the fuselage axis
    // points up-right through the gold ring centre (965,455) and on to the far end
    // of the runway (1185,423) - one heading line for nose, ring and runway end.
    // Nose lands at ~(750,487), tail at ~(249,559): axis slope matches that line.
    ctx.translate(460, 520); ctx.rotate(-0.37); ctx.scale(0.66, 0.66); ctx.translate(-650, -400);
  }
  ctx.translate(650, 400); ctx.rotate(s.bank * 0.045); ctx.translate(-650, -400);
  // Soft shadow far below.
  ctx.fillStyle = 'rgba(0,60,90,.18)';
  ctx.beginPath(); ctx.ellipse(640, 648, 430, 30, 0, 0, 7); ctx.fill();

  // Far horizontal stabilisers, stepped voxel slabs.
  vpoly(ctx, [[372, 292], [118, 262], [92, 280], [348, 330]], '#eef5fa');
  vpoly(ctx, [[392, 282], [566, 238], [588, 256], [424, 312]], '#f7fbff');
  voxelEdge(ctx, 118, 258, 360, 288, 12, 20, '#ffffff', '#e3eef6');

  // Far wing sweeping up to the right, orange winglet tip.
  vpoly(ctx, [[700, 392], [1086, 282], [1112, 300], [1118, 330], [770, 452]], '#f4f9fd');
  vpoly(ctx, [[700, 392], [1086, 282], [1096, 306], [742, 430]], '#ffffff');
  for (let i = 0; i < 7; i++) {
    const t = i / 7;
    vline(ctx, [[712 + t * 360, 398 - t * 104], [768 + t * 330, 446 - t * 112]], 'rgba(140,175,200,.55)', 3);
  }
  ctx.fillStyle = '#ff8a2a'; ctx.fillRect(1096, 272, 18, 34);

  // Tall stepped tail fin with pale inner panel.
  vpoly(ctx, [[322, 330], [348, 210], [366, 128], [408, 118], [438, 210], [472, 330]], '#ffffff');
  vpoly(ctx, [[352, 318], [374, 214], [386, 152], [404, 150], [426, 222], [446, 318]], '#dcebf5');
  voxelEdge(ctx, 344, 300, 364, 132, 10, 17, '#ffffff', '#e6f0f7');
  voxelEdge(ctx, 408, 120, 462, 322, 10, 15, '#f2f8fc', '#dbe9f3');

  // Fuselage: bright voxel top deck, then the shaded side the windows sit on.
  vpoly(ctx, [[322, 282], [520, 318], [790, 368], [962, 412], [1046, 462],
    [986, 478], [700, 424], [430, 356], [338, 330]], '#ffffff');
  vpoly(ctx, [[338, 330], [430, 356], [700, 424], [986, 478], [1078, 512],
    [1052, 562], [958, 574], [700, 522], [478, 452], [362, 388]], '#f1f7fb');
  // Belly shading band.
  vpoly(ctx, [[478, 452], [700, 522], [958, 574], [1052, 562], [1010, 584],
    [760, 552], [540, 486], [420, 420]], '#d9e8f2');
  // Stepped voxel seams across the top deck.
  for (let i = 0; i < 9; i++) {
    const t = i / 9, x = 400 + t * 540, y = 306 + t * 104;
    vline(ctx, [[x, y], [x + 34, y + 44]], 'rgba(150,185,210,.5)', 3);
  }
  voxelEdge(ctx, 340, 276, 950, 402, 26, 21, '#ffffff', '#eef5fa');
  // Roof antennas and orange beacon, as on the reference.
  ctx.fillStyle = '#dfeaf3';
  ctx.fillRect(612, 330, 10, 20); ctx.fillRect(806, 378, 9, 17);
  ctx.fillStyle = '#ff7a1a'; ctx.fillRect(694, 356, 13, 9);
  // APU tail cone.
  vpoly(ctx, [[322, 300], [362, 330], [362, 388], [330, 356]], '#e6f0f7');
  ctx.fillStyle = '#33475c'; ctx.fillRect(330, 338, 14, 20);

  // Blue cheatline running the whole side, under the windows to the nose.
  vline(ctx, [[392, 372], [640, 432], [900, 486], [1036, 518]], '#0f74c9', 11);
  vline(ctx, [[392, 366], [640, 426], [900, 480], [1036, 512]], '#57b6f2', 3);

  // Long row of cabin windows, growing toward the nose (perspective).
  for (let i = 0; i < 30; i++) {
    const t = i / 29;
    if (t > 0.36 && t < 0.43) continue; // rear door gap
    if (t > 0.82) continue;             // front door gap
    const x = 424 + t * 500, y = 350 + t * 104, w = 7 + t * 5, h = 13 + t * 7;
    ctx.fillStyle = '#1b2c3d';
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + w, y + 2); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h - 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(160,215,255,.75)'; ctx.fillRect(x + 1, y + 2, w - 2, 3);
  }
  // Outlined passenger doors with small windows and handles.
  for (const [dx, dy, dw, dh] of [[612, 398, 34, 74], [902, 452, 40, 86]]) {
    ctx.strokeStyle = '#8fb0c6'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(dx, dy); ctx.lineTo(dx + dw, dy + 8); ctx.lineTo(dx + dw, dy + dh);
    ctx.lineTo(dx, dy + dh - 8); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#1b2c3d'; ctx.fillRect(dx + dw * 0.34, dy + 14, 11, 15);
    ctx.fillStyle = '#ff7a1a'; ctx.fillRect(dx + dw - 9, dy + dh * 0.46, 6, 12);
  }

  // Stepped voxel nose: stacked bands closing to the radome.
  const noseBands = [
    [962, 420, 92, 26, '#ffffff'], [978, 446, 96, 26, '#f6fbfe'],
    [992, 472, 92, 26, '#eef5fa'], [1000, 498, 84, 26, '#e4eff7'],
    [1002, 524, 72, 24, '#d9e8f2']
  ];
  for (const [x, y, w, h, c] of noseBands) {
    ctx.fillStyle = c; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(120,160,190,.35)'; ctx.fillRect(x, y + h - 4, w, 4);
  }
  // Black cockpit panes with white mullions, wrapped on the nose.
  const panes = [
    [[946, 438], [972, 444], [970, 472], [944, 464]],
    [[978, 446], [1006, 452], [1004, 482], [976, 474]],
    [[1012, 454], [1040, 462], [1036, 490], [1010, 484]],
    [[1044, 464], [1064, 474], [1058, 498], [1040, 492]]
  ];
  for (const p of panes) {
    vpoly(ctx, p, '#101c28');
    vpoly(ctx, [[p[0][0] + 3, p[0][1] + 3], [p[1][0] - 4, p[1][1] + 3],
      [p[1][0] - 8, p[1][1] + 11], [p[0][0] + 3, p[0][1] + 9]], 'rgba(140,200,240,.5)');
  }
  // Small orange-outlined nose hatch, like the reference.
  ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 3; ctx.strokeRect(1018, 522, 24, 24);
  ctx.fillStyle = '#8fb0c6'; ctx.fillRect(1027, 531, 7, 7);

  // Near wing in the foreground: broad stepped slab with flap segments.
  vpoly(ctx, [[668, 448], [300, 402], [36, 382], [18, 404], [30, 438],
    [330, 486], [612, 534]], '#fbfdff');
  vpoly(ctx, [[668, 448], [300, 402], [36, 382], [44, 404], [340, 448], [640, 492]], '#ffffff');
  for (let i = 0; i < 8; i++) {
    const t = i / 8, x = 70 + t * 540;
    vline(ctx, [[x, 392 + t * 52], [x + 26, 440 + t * 72]], 'rgba(140,175,200,.6)', 3);
  }
  voxelEdge(ctx, 40, 376, 640, 442, 22, 24, '#ffffff', '#e8f2f9');
  ctx.fillStyle = '#ff8a2a'; ctx.fillRect(14, 380, 20, 30);
  // Wing root fairing blending into the belly.
  vpoly(ctx, [[560, 470], [720, 500], [760, 548], [620, 560], [540, 520]], '#eef5fa');

  // Engines: big near fan under the foreground wing, far fan peeking aft.
  drawEngine(ctx, 828, 538, 46, 50);
  drawEngine(ctx, 300, 522, 76, 84);

  // Landing gear down: nose twin wheels and two main bogies.
  drawGear(ctx, 968, 566, 648, 21, true);
  drawGear(ctx, 596, 540, 626, 24, true);
  drawGear(ctx, 688, 552, 620, 19, false);
  ctx.restore();
}
