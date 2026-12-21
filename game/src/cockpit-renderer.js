// FlightGame/HUD/cockpit-renderer.js - pilot seat body: stepped voxel glareshield and
// a full dark instrument panel like the reference: attitude ball, two big green/orange
// dials, centre digital stack, side stacks, radar, yoke and throttle quadrant.
function dial(ctx, x, y, r, label, frac, color) {
  ctx.fillStyle = '#05090d'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#454f59'; ctx.lineWidth = 8; ctx.stroke();
  ctx.strokeStyle = '#232a31'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(x, y, r - 9, 0, 7); ctx.stroke();
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 20, major = i % 2 === 0;
    ctx.strokeStyle = i > 16 ? '#ff5a3c' : i > 12 ? '#ffb84d' : '#46ff8a';
    ctx.lineWidth = major ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * (major ? 0.74 : 0.82), y + Math.sin(a) * r * (major ? 0.74 : 0.82));
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); ctx.stroke();
    if (major) {
      ctx.fillStyle = '#c9ffd9'; ctx.font = '900 17px monospace'; ctx.textAlign = 'center';
      ctx.fillText(String(i / 2), x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6 + 6);
    }
  }
  const a = Math.PI * 0.75 + Math.min(1, Math.max(0, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * r * 0.18, y - Math.sin(a) * r * 0.18);
  ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
  ctx.fillStyle = '#e8f1f7'; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#33475c'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#bff3ff'; ctx.font = '900 21px Arial'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r + 30);
}
function digital(ctx, x, y, w, lines, rowH) {
  const rh = rowH || 38, h = 22 + lines.length * rh;
  ctx.fillStyle = '#04120a'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2c5f43'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  ctx.font = '900 26px monospace';
  lines.forEach((ln, i) => {
    ctx.fillStyle = ln[2] || '#46ff8a'; ctx.textAlign = 'left';
    ctx.fillText(ln[0], x + 15, y + 36 + i * rh);
    ctx.textAlign = 'right'; ctx.fillText(ln[1], x + w - 15, y + 36 + i * rh);
  });
  return h;
}
function panelScrews(ctx, x, y, w, h) {
  ctx.fillStyle = '#59636e';
  for (const [sx, sy] of [[x + 10, y + 10], [x + w - 10, y + 10], [x + 10, y + h - 10], [x + w - 10, y + h - 10]]) {
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, 7); ctx.fill();
  }
}
function drawCockpit(ctx, s) {
  // Windshield side pillars framing the sky, mountains and runway ahead.
  vpoly(ctx, [[0, 720], [0, 120], [86, 210], [168, 430], [196, 720]], '#1d232a');
  vpoly(ctx, [[1280, 720], [1280, 120], [1194, 210], [1112, 430], [1084, 720]], '#1d232a');
  vpoly(ctx, [[0, 120], [86, 210], [104, 196], [34, 96]], '#2c343d');
  vpoly(ctx, [[1280, 120], [1194, 210], [1176, 196], [1246, 96]], '#2c343d');

  // Stepped voxel glareshield silhouette, rising to the centre like the reference.
  const top = [[90, 720], [90, 400], [170, 400], [170, 352], [290, 352], [290, 306],
    [430, 306], [430, 262], [850, 262], [850, 306], [990, 306], [990, 352],
    [1110, 352], [1110, 400], [1190, 400], [1190, 720]];
  vpoly(ctx, top, '#20262d');
  // Voxel block texture across the panel face.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i < top.length; i++) ctx.lineTo(top[i][0], top[i][1]);
  ctx.closePath(); ctx.clip();
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 30; col++) {
      if ((row + col) % 3) continue;
      ctx.fillStyle = (row + col) % 2 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.16)';
      ctx.fillRect(90 + col * 38, 262 + row * 38, 36, 36);
    }
  }
  ctx.restore();
  // Glareshield top lip catching the light.
  ctx.fillStyle = '#39434d';
  ctx.fillRect(430, 262, 420, 22); ctx.fillRect(290, 306, 140, 20); ctx.fillRect(850, 306, 140, 20);
  ctx.fillRect(170, 352, 120, 18); ctx.fillRect(990, 352, 120, 18);
  // Inner instrument board.
  ctx.fillStyle = '#161c22'; ctx.fillRect(128, 302, 1024, 408);
  ctx.strokeStyle = '#39434d'; ctx.lineWidth = 3; ctx.strokeRect(128, 302, 1024, 408);
  panelScrews(ctx, 128, 302, 1024, 408);

  // Attitude ball: blue over brown, pitch ladder, fixed yellow aircraft symbol.
  ctx.save(); ctx.beginPath(); ctx.arc(272, 452, 92, 0, 7); ctx.clip();
  ctx.translate(272, 452); ctx.rotate(-s.bank * 0.35); ctx.translate(-272, -452);
  ctx.fillStyle = '#2f9df0'; ctx.fillRect(160, 340, 224, 112);
  ctx.fillStyle = '#9a6224'; ctx.fillRect(160, 452, 224, 112);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(172, 452); ctx.lineTo(372, 452); ctx.stroke();
  ctx.lineWidth = 3;
  for (const dy of [-44, -22, 22, 44]) {
    ctx.beginPath(); ctx.moveTo(240, 452 + dy); ctx.lineTo(304, 452 + dy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#454f59'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(272, 452, 92, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#ffe36e'; ctx.lineWidth = 8; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(210, 452); ctx.lineTo(256, 452); ctx.lineTo(272, 470);
  ctx.lineTo(288, 452); ctx.lineTo(334, 452); ctx.stroke();
  ctx.fillStyle = '#bff3ff'; ctx.font = '900 21px Arial'; ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', 272, 578);

  // Two big lit dials flanking the centre stack.
  dial(ctx, 462, 452, 92, 'THROTTLE', s.thr, '#46ff8a');
  dial(ctx, 822, 452, 92, 'AIRSPEED', s.spd / 320, '#ffb84d');

  // Centre digital stack: throttle / fuel / hull / heading / altitude.
  digital(ctx, 560, 326, 164, [
    ['THR', Math.round(s.thr * 100) + '%'], ['FUEL', Math.round(s.fuel) + '%'],
    ['HULL', Math.round(s.hull) + '%', '#ffb84d'],
    ['HDG', String(Math.round(s.hdg)).padStart(3, '0') + '°'],
    ['ALT', Math.round(s.alt) + 'm']
  ], 46);

  // Left stack and warning lamp.
  digital(ctx, 156, 596, 224, [
    ['THR', Math.round(s.thr * 100) + '%'], ['FUEL', Math.round(s.fuel) + '%']
  ], 36);
  ctx.fillStyle = s.fuel < 25 ? '#ff5a3c' : '#6e2a1e';
  ctx.fillRect(156, 326, 56, 40);
  ctx.strokeStyle = '#39434d'; ctx.lineWidth = 3; ctx.strokeRect(156, 326, 56, 40);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 26px Arial'; ctx.fillText('!', 184, 356);
  // Switch rows under the attitude ball.
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#46ff8a' : i % 3 === 1 ? '#ffe36e' : '#39434d';
    ctx.fillRect(404 + i * 34, 584, 22, 14);
  }

  // Radar scope right of the airspeed dial, sweeping with time.
  ctx.fillStyle = '#04120a'; ctx.beginPath(); ctx.arc(1012, 452, 84, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2c5f43'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = 'rgba(70,255,138,.55)'; ctx.lineWidth = 2;
  for (const r of [28, 56, 80]) { ctx.beginPath(); ctx.arc(1012, 452, r, 0, 7); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(932, 452); ctx.lineTo(1092, 452);
  ctx.moveTo(1012, 372); ctx.lineTo(1012, 532); ctx.stroke();
  const sweep = s.time * 1.7;
  ctx.strokeStyle = '#46ff8a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(1012, 452);
  ctx.lineTo(1012 + Math.cos(sweep) * 80, 452 + Math.sin(sweep) * 80); ctx.stroke();
  ctx.fillStyle = '#ffe36e';
  ctx.beginPath(); ctx.arc(1046, 414, 8, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(974, 490, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#bff3ff'; ctx.font = '900 21px Arial'; ctx.fillText('RADAR', 1012, 578);
  digital(ctx, 912, 612, 212, [['TARGET', 'RWY']], 36);

  // Bottom giant readouts: ALT / SPD / HDG.
  const readouts = [
    ['ALT', Math.round(s.alt) + ' m'], ['SPD', Math.round(s.spd) + ' km/h'],
    ['HDG', String(Math.round(s.hdg)).padStart(3, '0') + '°']
  ];
  readouts.forEach((r, i) => {
    const x = 390 + i * 182;
    ctx.fillStyle = '#04120a'; ctx.fillRect(x, 618, 170, 52);
    ctx.strokeStyle = '#2c5f43'; ctx.lineWidth = 3; ctx.strokeRect(x, 618, 170, 52);
    ctx.fillStyle = '#46ff8a'; ctx.font = '900 24px monospace'; ctx.textAlign = 'center';
    ctx.fillText(r[0] + ' ' + r[1], x + 85, 652);
  });

  // Yoke column and W-shaped wheel in front of the pilot, tilting with bank.
  ctx.save(); ctx.translate(640, 720); ctx.rotate(s.bank * 0.3); ctx.translate(-640, -720);
  ctx.fillStyle = '#0d1116'; ctx.fillRect(620, 682, 40, 38);
  ctx.strokeStyle = '#0d1116'; ctx.lineWidth = 30; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(556, 722); ctx.quadraticCurveTo(640, 682, 724, 722); ctx.stroke();
  ctx.strokeStyle = '#2c343d'; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(556, 716); ctx.quadraticCurveTo(640, 676, 724, 716); ctx.stroke();
  ctx.fillStyle = '#1d232a'; ctx.fillRect(604, 694, 72, 26);
  ctx.fillStyle = '#46ff8a'; ctx.beginPath(); ctx.arc(640, 707, 8, 0, 7); ctx.fill();
  ctx.restore();

  // Throttle quadrant right of the yoke, lever position follows throttle.
  ctx.fillStyle = '#11161c'; ctx.fillRect(1104, 420, 40, 150);
  ctx.strokeStyle = '#39434d'; ctx.lineWidth = 3; ctx.strokeRect(1104, 420, 40, 150);
  ctx.strokeStyle = '#59636e'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(1124, 560); ctx.lineTo(1124, 432); ctx.stroke();
  const leverY = 552 - s.thr * 104;
  ctx.fillStyle = '#e8f1f7'; ctx.fillRect(1108, leverY - 10, 32, 20);
  ctx.fillStyle = '#ff8a2a'; ctx.fillRect(1108, leverY - 10, 32, 7);
}
