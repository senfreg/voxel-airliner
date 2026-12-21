// FlightGame/HUD/hud.js - title, filled mission card, radar and giant ALT/SPD/HDG.
function gauge(ctx, x, y, r, label, val, unit) {
  ctx.fillStyle = 'rgba(5,42,68,.9)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7ee7ff'; ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = '#bff3ff'; ctx.font = '900 19px Arial'; ctx.textAlign = 'center';
  ctx.fillText(label, x, y - r * 0.4);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 36px Arial'; ctx.fillText(val, x, y + 16);
  ctx.font = '900 16px Arial'; ctx.fillStyle = '#8ee6ff'; ctx.fillText(unit, x, y + r * 0.6);
}
function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = '#d7e6f0'; ctx.fillRect(x, y, w, 14);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.min(1, Math.max(0, frac)), 14);
}
function drawTitle(ctx) {
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,60,110,.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#ffffff'; ctx.font = '900 58px Arial';
  ctx.fillText(CFG.title, 640, 66);
  ctx.font = '900 27px Arial'; ctx.fillStyle = '#ffe9a8';
  ctx.fillText(CFG.subtitle, 640, 106);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
}
function drawMissionCard(ctx, s) {
  const r = CFG.routes[s.route];
  const x = 888, w = 368; // card fully inside the 1280 frame, text never clipped
  ctx.fillStyle = 'rgba(255,255,255,.96)'; ctx.fillRect(x, 122, w, 218);
  ctx.fillStyle = '#ff8a2a'; ctx.fillRect(x, 122, w, 14);
  ctx.strokeStyle = '#12344d'; ctx.lineWidth = 3; ctx.strokeRect(x, 122, w, 218);
  ctx.textAlign = 'left'; ctx.fillStyle = '#12344d';
  ctx.font = '900 23px Arial'; ctx.fillText('MISSION ' + (s.mission + 1) + ' / 3 · ' + MISSIONS[s.mission].name, x + 20, 164);
  ctx.font = '900 27px Arial'; ctx.fillStyle = '#1677c8'; ctx.fillText(r.name, x + 20, 198);
  ctx.font = 'bold 18px Arial'; ctx.fillStyle = '#12344d'; ctx.fillText(r.task, x + 20, 228);
  ctx.font = '900 24px Arial';
  ctx.fillText('RINGS  ' + s.rings + ' / 36', x + 20, 262);
  bar(ctx, x + 20, 272, w - 40, s.rings / 36, '#ffcf2e');
  ctx.fillText('FUEL  ' + Math.round(s.fuel) + '%', x + 20, 308);
  bar(ctx, x + 166, 296, w - 186, s.fuel / 100, '#35c463');
  ctx.fillText('SCORE  ' + s.score + '   NEXT 240m', x + 20, 334);

}
function drawRadar(ctx, s) {
  ctx.fillStyle = 'rgba(4,48,78,.55)'; ctx.fillRect(24, 128, 148, 148);
  ctx.strokeStyle = '#bff3ff'; ctx.lineWidth = 3; ctx.strokeRect(24, 128, 148, 148);
  ctx.beginPath(); ctx.arc(98, 202, 62, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.arc(98, 202, 36, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(36, 202); ctx.lineTo(160, 202); ctx.moveTo(98, 140); ctx.lineTo(98, 264); ctx.stroke();
  ctx.fillStyle = '#ffe36e'; ctx.beginPath(); ctx.arc(122, 174, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath();
  ctx.moveTo(98, 184); ctx.lineTo(110, 214); ctx.lineTo(98, 207); ctx.lineTo(86, 214); ctx.closePath(); ctx.fill();
  ctx.font = '900 19px Arial'; ctx.textAlign = 'center'; ctx.fillText('HDG ' + String(Math.round(s.hdg)).padStart(3, '0') + '°', 98, 270);
}
function drawHUD(ctx, s, view) {
  if (view === 'cockpit') return; // cockpit panel carries its own ALT/SPD/HDG readouts
  drawTitle(ctx);
  if (mode === 'start') return;
  if (mode !== 'landed') drawMissionCard(ctx, s);
  drawRadar(ctx, s);
  gauge(ctx, 330, 640, 60, 'ALT', Math.round(s.alt), 'M');
  gauge(ctx, 485, 646, 54, 'SPD', Math.round(s.spd), 'KM/H');
  gauge(ctx, 625, 646, 54, 'HDG', String(Math.round(s.hdg)).padStart(3, '0') + '°', '');
  gauge(ctx, 1185, 640, 60, 'FUEL', Math.round(s.fuel), '%');
  gauge(ctx, 1045, 646, 54, 'HULL', Math.round(s.hull), '%');
  ctx.fillStyle = 'rgba(4,48,78,.9)'; ctx.fillRect(706, 660, 210, 42);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 19px Arial'; ctx.textAlign = 'center';
  ctx.fillText('C CAMERA · G GEAR ' + (s.gearDown ? '▼ DOWN' : '▲ UP'), 811, 688);
}
