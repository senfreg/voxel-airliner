// FlightGame/Mission/screens.js - title with routes + source structure card, landing finale.
function drawStructureCard(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fillRect(916, 430, 324, 252);
  ctx.strokeStyle = '#12344d'; ctx.lineWidth = 3; ctx.strokeRect(916, 430, 324, 252);
  ctx.textAlign = 'left'; ctx.fillStyle = '#12344d';
  ctx.font = '900 28px Arial'; ctx.fillText('SOURCE STRUCTURE', 940, 472);
  ctx.font = '900 29px Arial'; ctx.fillText('FlightGame/', 940, 508);
  ctx.font = 'bold 19px Arial';
  CFG.structure.forEach((name, i) => {
    ctx.fillStyle = '#1677c8'; ctx.fillText('—  ' + name, 960, 538 + i * 19);
  });
}
function drawScreen(ctx, s, mode) {
  if (mode === 'play') return;
  if (mode === 'landed') {
    ctx.fillStyle = s.crashed ? 'rgba(140,20,20,.94)' : 'rgba(6,90,40,.92)'; ctx.fillRect(290, 128, 700, 118);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.strokeRect(290, 128, 700, 118);
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px Arial'; ctx.fillText(s.crashed ? '✕ ' + (s.verdict || 'CRASHED') : '✓ ' + (s.verdict || 'LANDED'), 640, 192);
    ctx.font = '900 30px Arial'; ctx.fillStyle = '#c9ffd9';
    ctx.fillText('36 / 36 RINGS · SCORE ' + s.score + (s.crashed ? ' · HULL LOST' : ' · BONUS +' + landingBonus(s)), 640, 232);
    return;
  }
  // Title: routes panel left, structure card right, world visible behind.
  ctx.fillStyle = 'rgba(4,48,78,.88)'; ctx.fillRect(40, 430, 830, 252);
  ctx.strokeStyle = '#7ee7ff'; ctx.lineWidth = 3; ctx.strokeRect(40, 430, 830, 252);
  ctx.textAlign = 'left'; ctx.fillStyle = '#ffe36e';
  ctx.font = '900 31px Arial'; ctx.fillText(CFG.tagline, 72, 468);
  CFG.routes.forEach((r, i) => {
    const y = 504 + i * 50;
    ctx.fillStyle = '#ffffff'; ctx.font = '900 29px Arial';
    ctx.fillText((i + 1) + '. ' + r.name + '  ·  ' + r.rings + ' RINGS', 72, y);
    ctx.font = 'bold 20px Arial'; ctx.fillStyle = '#bff3ff';
    ctx.fillText(r.task + '  ·  ' + r.reward, 72, y + 26);
  });
  ctx.fillStyle = '#ffffff'; ctx.font = '900 24px Arial';
  ctx.fillText(KEYS_HELP, 72, 668);
  drawStructureCard(ctx);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,60,110,.6)'; ctx.shadowBlur = 8;
  ctx.font = '900 40px Arial'; ctx.fillStyle = 'rgba(4,48,78,.9)'; ctx.fillRect(430, 382, 420, 52);
  ctx.fillStyle = '#ffffff'; ctx.fillText('PRESS ENTER TO FLY', 640, 418);
  ctx.shadowBlur = 0;
}
