
// راوي: رسم فيكتور بإحداثيات الصورة المرجعية، الأصل في مركز الرأس
(function () {
  const INK = '#111', OL = 9;
  const mul = (hex, tint) => '#' + [0,1,2].map(i => Math.round(parseInt(hex.substr(1+i*2,2),16) * ((tint>>(16-i*8))&255)/255).toString(16).padStart(2,'0')).join('');
  const colors = tint => ({skin:mul('#fde9b0',tint), shirt:mul('#66bff0',tint), white:mul('#ffffff',tint), mouth:mul('#6e2029',tint), tongue:mul('#e8737f',tint)});

  const paint = (g, fill, line = OL) => { if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
  const lineTo = (g, pts, w, color) => {
    g.beginPath(); g.moveTo(pts[0], pts[1]);
    if (pts.length === 4) g.lineTo(pts[2], pts[3]); else g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]);
    g.strokeStyle = color; g.lineWidth = w; g.stroke();
  };

  function torsoPath(g, s) {
    const b = s.breath;
    g.beginPath();
    g.moveTo(-34, 116);
    g.bezierCurveTo(-66, 122, -82-b, 138, -84-b, 170);
    g.bezierCurveTo(-88-b, 215, -90-b, 262, -88, 288);
    g.quadraticCurveTo(0, 298, 88, 288);
    g.bezierCurveTo(90+b, 262, 88+b, 215, 84+b, 170);
    g.bezierCurveTo(82+b, 138, 66, 122, 34, 116);
    g.closePath();
  }

  const quad = (p0,p1,p2,u) => (1-u)*(1-u)*p0 + 2*(1-u)*u*p1 + u*u*p2;
  function geom(h, side) {
    const sx = side*64, sy = 148, wx = h.x, wy = h.y, ex = (sx+wx)/2 + side*38, ey = (sy+wy)/2 + 30, u = .4;
    const mx = sx + (ex-sx)*u, my = sy + (ey-sy)*u, end = [quad(sx,ex,wx,u), quad(sy,ey,wy,u)];
    return {sx, sy, wx, wy, curve:[sx,sy,ex,ey,wx,wy], end, mx, my, tube:[sx-side*6, sy, mx, my, end[0], end[1]]};
  }
  function torso(g, s, c) {
    const sleeves = s.hands.map((h,i) => geom(h, i ? -1 : 1));
    torsoPath(g, s); paint(g, null, OL*1.8);
    g.lineCap = 'butt'; sleeves.forEach(a => lineTo(g, a.tube, 44 + OL*1.8, INK)); g.lineCap = 'round';
    torsoPath(g, s); paint(g, c.shirt, 0);
    g.lineCap = 'butt'; sleeves.forEach(a => lineTo(g, a.tube, 44, c.shirt)); g.lineCap = 'round';
    g.beginPath(); g.moveTo(-32, 115); g.bezierCurveTo(-26, 146, 22, 146, 30, 115); g.closePath(); paint(g, c.skin, 7);
  }

  function hand(g, h, side) {
    const t = h.dy < 0 ? side : -side;          // جهة الإبهام
    const parts = [];                            // كبسولات: [x1,y1,x2,y2,نصف القطر]
    const [th, ix, md, rg] = h.ext;
    parts.push([0,8, 0,17, 18]);
    parts.push([t*11,8, t*(17+th*14), 17+th*9, 7.5]);
    [[t*11,ix], [0,md], [-t*11,rg]].forEach(([x,e]) => parts.push([x,22, x*(1+e*.45), 27+e*23, 7]));
    return parts;
  }

  function arm(g, s, h, side, c) {
    const a = geom(h, side), {sx, sy, wx, wy, curve, end, mx, my, tube} = a;
    const rot = Math.atan2(-h.dx, h.dy), parts = hand(g, h, side);
    const inHand = fn => { g.save(); g.translate(wx, wy); g.rotate(rot); g.translate(0,-6); fn(); g.restore(); };
    // حدود الذراع والكف أولاً ثم اللون، فتطلع قطعة واحدة
    g.save(); g.beginPath(); g.rect(-700,-700,1400,1400); g.arc(sx, sy, 30, 0, 7); g.clip('evenodd'); g.lineCap = 'butt'; lineTo(g, curve, 25 + OL*1.6, INK); g.restore(); g.lineCap = 'round';
    inHand(() => parts.forEach(p => lineTo(g, p.slice(0,4), p[4]*2 + OL*1.6, INK)));
    g.save(); g.beginPath(); g.rect(-700,-700,1400,1400); g.arc(sx, sy, 30, 0, 7); g.clip('evenodd'); g.lineCap = 'butt'; lineTo(g, curve, 25, c.skin); g.restore(); g.lineCap = 'round';
    inHand(() => {
      parts.forEach(p => lineTo(g, p.slice(0,4), p[4]*2, c.skin));
      // فواصل الأصابع
      for (let i = 2; i < 4; i++) {
        const a = parts[i], b = parts[i+1];
        lineTo(g, [(a[0]+b[0])/2, 25, (a[2]+b[2])/2, Math.min(a[3], b[3])+2], 3.5, INK);
      }
    });
    g.lineCap = 'butt'; lineTo(g, tube, 44, c.shirt); g.lineCap = 'round';
    const len = Math.hypot(end[0]-mx, end[1]-my) || 1, nx = -(end[1]-my)/len, ny = (end[0]-mx)/len;
    lineTo(g, [end[0]+nx*25, end[1]+ny*25, end[0]-nx*25, end[1]-ny*25], OL, INK);
  }

  function eye(g, s, c, side) {
    const x = side*47, y = 1, r = 36, e = s.eyes;
    if (e.closed || (e.wink && side === 1)) {
      g.beginPath(); if (e.happy) g.arc(x, y+14, 29, Math.PI*1.18, Math.PI*1.82); else g.arc(x, y-16, 33, Math.PI*.2, Math.PI*.8);
      paint(g, null, 8); return;
    }
    g.save(); g.translate(x, y); g.scale(1, e.open);
    g.beginPath(); g.arc(0, 0, r, 0, 7); paint(g, c.white, 0);
    g.beginPath(); g.arc(e.look[0], e.look[1], 12.5*e.pupil, 0, 7); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(e.look[0]+4.5, e.look[1]-4.5, 3.6*e.pupil, 0, 7); g.fillStyle = '#fff'; g.fill();
    if (e.lid > .02) {                          // جفن علوي للحزن والجدية
      g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip();
      const ly = -r + e.lid*r*1.5, tilt = side*e.tilt*40;
      g.beginPath(); g.moveTo(-r-4, -r-4); g.lineTo(r+4, -r-4); g.lineTo(r+4, ly+tilt); g.lineTo(-r-4, ly-tilt); g.closePath(); paint(g, c.skin, 7); g.restore();
    }
    g.beginPath(); g.arc(0, 0, r, 0, 7); paint(g, null, 8);
    g.restore();
  }

  function mouth(g, s, c) {
    const m = s.mouth, w = 15*m.width*(1-.3*m.round) + m.open*9, h = m.open*34, y = 68, sm = m.smile*120*(1-m.round*.6);
    if (h < 3) { g.beginPath(); g.moveTo(-w-1, y - sm*.5); g.quadraticCurveTo(0, y + sm*.9, w+1, y - sm*.5); paint(g, null, 8); return; }
    const k = .45 + .45*m.round;                // استدارة الشفاه
    const path = () => {
      g.beginPath(); g.moveTo(-w, y - sm*.5);
      g.bezierCurveTo(-w*k, y - h*.3*m.round - 3 + sm*.3, w*k, y - h*.3*m.round - 3 + sm*.3, w, y - sm*.5);
      g.bezierCurveTo(w*(1+.2*m.round), y + h*.8, w*k*.8, y + h, 0, y + h);
      g.bezierCurveTo(-w*k*.8, y + h, -w*(1+.2*m.round), y + h*.8, -w, y - sm*.5); g.closePath();
    };
    path(); g.fillStyle = c.mouth; g.fill();
    g.save(); g.clip();
    if (h > 9) { g.beginPath(); g.ellipse(0, y+h+2, w*.75, h*.42, 0, 0, 7); g.fillStyle = c.tongue; g.fill(); }
    if (m.teeth > .25) { g.fillStyle = c.white; g.fillRect(-w, y-12, w*2, 12 + Math.min(h*.3, 8)*m.teeth); }
    g.restore(); path(); paint(g, null, 7);
  }

  function extras(g, s) {
    const f = s.extra, t = s.time;
    if (f.blush > .05) [-1,1].forEach(k => {
      g.globalAlpha = f.blush*.5; g.beginPath(); g.ellipse(k*82, 46, 21, 12, 0, 0, 7); g.fillStyle = '#ff7a7a'; g.fill();
      g.globalAlpha = f.blush; [-9,0,9].forEach(d => lineTo(g, [k*82+d+3, 40, k*82+d-3, 52], 3, '#d9534f')); g.globalAlpha = 1;
    });
    const drop = (x, y, r, a) => { g.globalAlpha = a; g.beginPath(); g.moveTo(x, y-r*1.9); g.quadraticCurveTo(x+r*1.3, y, x, y+r); g.quadraticCurveTo(x-r*1.3, y, x, y-r*1.9); paint(g, '#8fd3ff', 4); g.globalAlpha = 1; };
    if (f.tear > .1) { const p = (t*.45)%1; drop(-62, 42 + p*48, 8, f.tear*(1-p*.6)); }
    if (f.sweat > .1) drop(98, -52 + ((t*.7)%1)*16, 11, f.sweat);
  }
  function marks(g, s) {
    const f = s.extra, t = s.time;
    const word = (txt, x, y, a, color) => { if (a < .1) return; g.save(); g.globalAlpha = a; g.translate(x, y + Math.sin(t*4)*5); g.rotate(.14); g.font = '900 62px system-ui'; g.textAlign = 'center'; g.lineWidth = 11; g.strokeStyle = INK; g.strokeText(txt,0,0); g.fillStyle = color; g.fillText(txt,0,0); g.restore(); };
    word('؟', 150, -78, f.question, '#ffd257'); word('!', 148, -80, f.bang, '#ff6b5e');
  }
  function head(g, s, c) {
    g.save(); g.translate(s.head.dx, 110 + s.head.dy); g.rotate(s.head.rot); g.translate(0, -110);
    g.beginPath(); g.ellipse(0, 0, 130, 111, 0, 0, 7); paint(g, c.skin, 11);
    g.translate(s.head.turn*26, s.head.pitch*30);
    [-1,1].forEach(side => {
      eye(g, s, c, side);
      if (s.brow.show > .05) {
        const x = side*47, y = -52 - s.brow.y*150, t = side*s.brow.tilt*34;
        g.globalAlpha = Math.min(1, s.brow.show*1.4);
        g.beginPath(); g.moveTo(x-23, y+t*-1+3); g.quadraticCurveTo(x, y-9, x+23, y+t+3); paint(g, null, 8);
        g.globalAlpha = 1;
      }
    });
    mouth(g, s, c);
    extras(g, s);
    g.restore();
    marks(g, s);
  }

  const setup = g => { g.lineCap = 'round'; g.lineJoin = 'round'; };
  window.RawiCharacter = {
    colors,
    body(g, s, c) { setup(g); torso(g, s, c); head(g, s, c); },
    arms(g, s, c) { setup(g); arm(g, s, s.hands[0], 1, c); arm(g, s, s.hands[1], -1, c); }
  };
})();
