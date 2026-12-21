// FlightGame/Terrain/terrain-renderer.js - voxel coast: stepped mountains, sea, runway, pine forest.
function box(ctx, x, y, w, h, c1, c2) {
  ctx.fillStyle = c2;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.16, y - h * 0.24);
  ctx.lineTo(x + w * 1.16, y - h * 0.24); ctx.lineTo(x + w, y); ctx.fill();
  ctx.fillStyle = c1; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(x + w * 0.74, y, w * 0.26, h);
}
function poly(ctx, pts, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
function blockCloud(ctx, x, y, s) {
  box(ctx, x, y, 150 * s, 34 * s, '#ffffff', '#f4faff');
  box(ctx, x + 34 * s, y - 30 * s, 96 * s, 34 * s, '#ffffff', '#ffffff');
  box(ctx, x + 96 * s, y - 12 * s, 82 * s, 28 * s, '#f7fcff', '#ffffff');
}
function pine(ctx, x, y, h) {
  ctx.fillStyle = '#7a4a21'; ctx.fillRect(x - 3, y - h * 0.3, 7, h * 0.3);
  box(ctx, x - h * 0.34, y - h, h * 0.68, h * 0.42, '#1e9e4a', '#35c463');
  box(ctx, x - h * 0.24, y - h * 1.22, h * 0.48, h * 0.34, '#27b557', '#45d977');
}
function drawMountains(ctx) {
  // Stepped voxel hills on the left, like the reference.
  const rows = [
    [0, 330, 470, 190, '#8a6a3b'], [0, 300, 390, 170, '#7c5c33'], [40, 268, 300, 150, '#96743f'],
    [110, 238, 220, 130, '#84663a'], [180, 214, 150, 110, '#9a7a45']
  ];
  for (const [x, y, w, h, c] of rows) box(ctx, x, y, w, h, c, '#a8844e');
  for (let i = 0; i < 46; i++) {
    const x = (i * 67) % 470, y = 250 + (i * 41) % 190;
    box(ctx, x, y, 34, 16, i % 3 ? '#5da244' : '#79bd4f', '#8fd45e');
  }
  for (let i = 0; i < 16; i++) pine(ctx, 30 + (i * 83) % 430, 360 + (i * 53) % 130, 34 + (i % 4) * 9);
}
function drawSeaAndFields(ctx, s) {
  // Sea on the right with sandy coast.
  poly(ctx, [[820, 300], [1280, 262], [1280, 520], [980, 560], [860, 430]], '#1298cf');
  poly(ctx, [[860, 430], [980, 560], [1280, 520], [1280, 560], [1010, 600], [900, 480]], '#f2dd9a');
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 20; i++) ctx.fillRect(900 + (i * 71) % 360, 300 + (i * 37) % 190, 52, 5);
  // Green voxel fields across the bottom.
  poly(ctx, [[0, 470], [860, 430], [1010, 600], [1280, 560], [1280, 720], [0, 720]], '#69c84a');
  for (let i = 0; i < 26; i++) {
    const x = (i * 113) % 1240, y = 500 + (i * 47) % 200;
    box(ctx, x, y, 92, 26, i % 2 ? '#7ed957' : '#58b843', '#93e06b');
  }
  for (let i = 0; i < 34; i++) {
    const x = (i * 97 + 30) % 1260, y = 520 + (i * 61) % 185;
    if (x > 430 && x < 850 && y > 540) continue;
    pine(ctx, x, y, 30 + (i % 5) * 10);
  }
}
function drawCoverRunway(ctx) {
  // Cover only: one runway in perspective from the lower-left foreground converging
  // to its far end at (1185,423). The plane's nose (750,487), the gold ring centre
  // (965,455) and that far end lie on a single heading line, so the aircraft is
  // visibly flying along the runway direction, through the ring, toward its end.
  poly(ctx, [[120, 720], [1150, 423], [1220, 423], [620, 720]], '#3d4652');
  poly(ctx, [[120, 720], [1150, 423], [1185, 423], [370, 720]], '#454f5c');
  // White edge lines converging with the strip.
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(132, 720); ctx.lineTo(1154, 426); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(608, 720); ctx.lineTo(1216, 426); ctx.stroke();
  // Centreline dashes shrinking toward the far end, along (370,720) -> (1185,423).
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const t = 0.06 + i * 0.115;
    const x = 370 + 815 * t, y = 720 - 297 * t, w = 34 - t * 26, h = 10 - t * 6;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.371);
    ctx.fillRect(-w / 2, -h / 2, w, h); ctx.restore();
  }
  // Threshold bars across the near end.
  for (let i = 0; i < 6; i++) ctx.fillRect(185 + i * 62, 676, 34, 30);
  // Far-end bar where the heading line terminates.
  ctx.fillRect(1150, 418, 70, 7);
  // Gold ring threaded on the heading line between nose and runway end.
  ctx.strokeStyle = '#ffcf2e'; ctx.lineWidth = 15;
  ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 30;
  ctx.beginPath(); ctx.arc(965, 455, 64, 0, 7); ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(965, 455, 79, 0, 7); ctx.stroke();
}
function drawRunway(ctx, s, landed) {
  if (s.ringAim && !landed) { drawCoverRunway(ctx); return; }
  // Twin runway strips converging to the horizon, centre target.
  const topY = landed ? 330 : 302, botY = 720;
  poly(ctx, [[150, botY], [520, topY], [585, topY], [430, botY]], '#3d4652');
  poly(ctx, [[560, botY], [650, topY], [715, topY], [860, botY]], '#454f5c');
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
  for (let i = 0; i < 7; i++) {
    const t = i / 7, y = topY + 26 + t * (botY - topY - 40), w = 8 + t * 30;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(552 - t * 215 - w / 2, y, w, 6 + t * 12);
    ctx.fillRect(682 + t * 28 - w / 2, y, w, 6 + t * 12);
  }
  // Threshold bars near the bottom.
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) { ctx.fillRect(205 + i * 34, 668, 18, 34); ctx.fillRect(600 + i * 38, 668, 20, 34); }
  // Gold target ring ahead, big and glowing (the cover draws its own in
  // drawCoverRunway, on the nose-to-runway-end heading line).
  if (!landed) {
    const rx = 640, ry = 258, rr = 88;
    ctx.strokeStyle = '#ffcf2e'; ctx.lineWidth = 16;
    ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(rx, ry, rr, 0, 7); ctx.stroke();
    ctx.shadowBlur = 0; ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(rx, ry, rr + 16, 0, 7); ctx.stroke();
  }
}
function drawWorld(ctx, s, w, scene) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#1f8fe8'); g.addColorStop(0.55, '#63bdf5'); g.addColorStop(1, '#cdefff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
  blockCloud(ctx, 60, 150, 1.15); blockCloud(ctx, 930, 96, 1.35);
  blockCloud(ctx, 1080, 210, 0.85); blockCloud(ctx, 300, 92, 0.7);
  blockCloud(ctx, -40, 280, 0.9); blockCloud(ctx, 760, 150, 0.62);
  drawMountains(ctx);
  drawSeaAndFields(ctx, s);
  drawRunway(ctx, s, scene === 'landed');
}
