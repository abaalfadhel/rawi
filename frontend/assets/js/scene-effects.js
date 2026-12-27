
// حركة المشاهد فوق صور الاستوديوهات (إحداثيات الصورة 1280×720)
(function () {
  const TAU = Math.PI*2, noise = (t,i) => Math.sin(t*7.3+i*2.1)*.6 + Math.sin(t*17.9+i*5.3)*.4;
  function glow(g, x, y, r, rgb, a) {
    const gr = g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,`rgba(${rgb},${Math.max(0,a)})`); gr.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(x-r,y-r,r*2,r*2);
  }
  const add = (g, fn) => { g.save(); g.globalCompositeOperation = 'lighter'; fn(); g.restore(); };
  function flame(g, x, y, s, t, i) {
    const sway = noise(t,i)*2.4*s, h = (17 + noise(t*1.3,i+3)*3)*s;
    const drop = (w, hh, color) => { g.beginPath(); g.moveTo(x-w, y+4*s); g.quadraticCurveTo(x-w, y-hh*.4, x+sway, y-hh); g.quadraticCurveTo(x+w, y-hh*.4, x+w, y+4*s); g.quadraticCurveTo(x, y+9*s, x-w, y+4*s); g.fillStyle = color; g.fill(); };
    drop(5.5*s, h, '#ff9a2e'); drop(3*s, h*.66, '#ffe27a');
    add(g, () => glow(g, x, y-5, 46*s, '255,160,60', .22 + .07*noise(t,i)));
  }
  function steam(g, x, y, t) {
    g.save(); g.lineCap = 'round';
    for (let i=0;i<3;i++) {
      const p = (t*.28 + i/3) % 1, yy = y - p*62, xx = x + (i-1)*9;
      g.strokeStyle = `rgba(255,250,240,${.5*Math.sin(p*Math.PI)})`; g.lineWidth = 3 + p*3;
      g.beginPath(); g.moveTo(xx + Math.sin(t*2+i)*4, yy);
      g.bezierCurveTo(xx-9+Math.sin(t*1.7+i)*6, yy-10, xx+11, yy-20, xx+Math.sin(t*2.3+i)*7, yy-32); g.stroke();
    }
    g.restore();
  }
  function pendulum(g, x, y, len, r, t, color) {
    const a = Math.sin(t*3)*.3, bx = x+Math.sin(a)*len, by = y+Math.cos(a)*len;
    g.strokeStyle = '#2a160a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x,y); g.lineTo(bx,by); g.stroke();
    g.beginPath(); g.arc(bx,by,r,0,TAU); g.fillStyle = color; g.fill(); g.stroke();
  }
  function stars(g, list, t) {
    add(g, () => list.forEach(([x,y],i) => { const a = Math.pow(.5+.5*Math.sin(t*2.2+i*1.9), 3); glow(g,x,y,7,'255,255,230',a); g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x-.7,y-4,1.4,8); g.fillRect(x-4,y-.7,8,1.4); }));
  }
  function motes(g, x0, y0, w, h, n, t, rgb) {
    add(g, () => { for (let i=0;i<n;i++) {
      const x = x0 + ((i*137.5 + t*(6+i%5)) % w), y = y0 + h - ((i*71.3 + t*(9+i%7)) % h);
      glow(g, x, y + Math.sin(t+i)*6, 3 + i%3, rgb, .25 + .2*Math.sin(t*2+i));
    } });
  }
  const twinkle = (g, st, t) => add(g, () => (st.bulbs||[]).forEach(([x,y],i) => {
    const a = .5 + .5*Math.sin(t*2.6 + i*2.4); glow(g, x, y, 10 + a*12, '255,190,80', .12 + a*.45);
  }));
  function cobweb(g, x, y, dx, dy, t) {
    g.save(); g.strokeStyle = 'rgba(220,220,235,.45)'; g.lineWidth = 1.2;
    const spoke = i => { const a = i/4*Math.PI/2, w = Math.sin(t*1.4+i)*4; return r => [x + dx*Math.cos(a)*r + w*r/100, y + dy*Math.sin(a)*r + Math.sin(t*1.1+i*2)*3*r/100]; };
    const s = [0,1,2,3,4].map(spoke);
    s.forEach(f => { g.beginPath(); g.moveTo(x,y); g.lineTo(...f(100)); g.stroke(); });
    [30,55,80].forEach(r => { g.beginPath(); g.moveTo(...s[0](r)); for (let i=1;i<5;i++) { const m = s[i](r*.82), e = s[i](r); g.quadraticCurveTo(m[0],m[1],e[0],e[1]); } g.stroke(); });
    g.restore();
  }
  function spider(g, x, y0, t) {
    const y = y0 + 45 + Math.sin(t*.55)*45, x2 = x + Math.sin(t*1.3)*5;
    g.save(); g.strokeStyle = 'rgba(220,220,235,.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x,y0); g.lineTo(x2,y); g.stroke();
    g.strokeStyle = g.fillStyle = '#0b0710'; g.lineWidth = 2;
    for (let s=-1;s<=1;s+=2) for (let i=0;i<4;i++) { const w = Math.sin(t*6+i)*2; g.beginPath(); g.moveTo(x2,y+4); g.quadraticCurveTo(x2+s*11, y-4+i*4, x2+s*15, y+1+i*5+w); g.stroke(); }
    g.beginPath(); g.ellipse(x2,y+6,7,9,0,0,TAU); g.fill(); g.fillStyle = '#ff5a5a'; g.fillRect(x2-3,y+11,2,2); g.fillRect(x2+1,y+11,2,2); g.restore();
  }
  function bars(g, x, y, w, h, t, seed, color) {
    g.fillStyle = '#eef6fb'; g.fillRect(x, y, w, h);
    const bw = w/7;
    for (let i=0;i<6;i++) { const v = .25 + .7*(.5+.5*Math.sin(t*1.5+i*1.3+seed)); g.fillStyle = color.at(i % color.length); g.fillRect(x+4+i*bw, y+h-v*h, bw*.62, v*h); }
  }

  const BACK = {
    stories(g, st, t) {
      stars(g, [[22,92],[50,112],[18,150],[96,170],[34,205],[60,85],[88,215]], t);
      const p = (t % 9)/.9; if (p < 1) add(g, () => { g.strokeStyle = `rgba(255,255,240,${1-p})`; g.lineWidth = 2; g.beginPath(); g.moveTo(100-p*80, 80+p*55); g.lineTo(114-p*80, 70+p*55); g.stroke(); });
      pendulum(g, 603, 148, 32, 9, t, '#e2b14a');
      twinkle(g, st, t);
      add(g, () => [[303,185],[369,112]].forEach(([x,y],i) => glow(g,x,y,70,'255,190,90', .2+.05*noise(t*.5,i))));
      motes(g, 120, 120, 420, 400, 22, t, '255,215,140');
    },
    adventure(g, st, t) {
      globe(g,84,108,48,t); compass(g,1120,322,15,15,t);
      twinkle(g, st, t);
      // نقطة تسافر على الخريطة ودبابيس تنبض
      g.save(); g.strokeStyle = 'rgba(150,60,40,.8)'; g.lineWidth = 2; g.setLineDash([7,7]); g.lineDashOffset = -t*16;
      const P = [[347,185],[500,168],[615,164],[690,215]];
      g.beginPath(); g.moveTo(...P[0]); g.bezierCurveTo(...P[1],...P[2],...P[3]); g.stroke(); g.restore();
      const u = (t*.12)%1, b = i => (1-u)**3*P[0][i] + 3*(1-u)**2*u*P[1][i] + 3*(1-u)*u*u*P[2][i] + u**3*P[3][i];
      g.beginPath(); g.arc(b(0),b(1),5,0,TAU); g.fillStyle = '#c0392b'; g.fill();
      [[347,185],[615,164],[690,215]].forEach(([x,y],i) => { const p = (t*.8+i/3)%1; g.strokeStyle = `rgba(192,57,43,${1-p})`; g.lineWidth = 2; g.beginPath(); g.arc(x,y,4+p*14,0,TAU); g.stroke(); });
      motes(g, 800, 120, 440, 440, 30, t, '255,220,150');
    },
    horror(g, st, t) {
      // غيوم أمام القمر وخفافيش وبرق داخل النافذة
      g.save(); g.beginPath(); g.moveTo(1188,420); g.lineTo(1188,185); g.quadraticCurveTo(1200,105,1275,80); g.lineTo(1275,425); g.closePath(); g.clip();
      for (let i=0;i<3;i++) { const x = 1140 + ((t*(9+i*4) + i*70) % 200), y = 140 + i*55; g.fillStyle = 'rgba(25,30,52,.55)'; g.beginPath(); g.ellipse(x,y,42,11,0,0,TAU); g.ellipse(x+22,y-7,26,11,0,0,TAU); g.fill(); }
      for (let i=0;i<2;i++) { const p = (t*.13 + i*.5)%1, x = 1300-p*160, y = 190+i*90+Math.sin(p*14)*14, f = Math.sin(t*14+i)*7;
        g.fillStyle = '#07060c'; g.beginPath(); g.moveTo(x,y); g.quadraticCurveTo(x-8,y-8-f,x-18,y-f); g.lineTo(x-8,y+2); g.lineTo(x,y+5); g.lineTo(x+8,y+2); g.lineTo(x+18,y-f); g.quadraticCurveTo(x+8,y-8-f,x,y); g.fill(); }
      const l = t % 7; if (l < .35 && (l*20|0)%2 === 0) add(g, () => { g.fillStyle = 'rgba(170,190,255,.55)'; g.fillRect(1185,80,95,345); });
      g.restore();
      ghost(g,t); castle(g,t); clock(g,t);
      cobweb(g, 134, 64, 1, 1, t); cobweb(g, 1146, 64, -1, 1, t+2);
      spider(g, 345, 62, t);
      pendulum(g, 763, 214, 30, 8, t*.8, '#8d7434');
      [[397,312],[872,272],[915,252]].forEach(([x,y],i) => flame(g, x, y, .7, t, i+1));
      // موجة الصوت على الشاشة
      g.save(); g.fillStyle = '#12363a'; g.fillRect(938,372,60,108); g.strokeStyle = '#67f0d0'; g.lineWidth = 1.5;
      [398,450].forEach((cy,r) => { g.beginPath(); for (let x=940;x<=996;x+=3) { const a = (Math.sin(x*.7+t*9+r)*Math.sin(x*.13+t*3))*19; g.moveTo(x,cy-a); g.lineTo(x,cy+a); } g.stroke(); });
      g.restore();
      add(g, () => { const a = .05+.035*Math.sin(t*2.4); g.lineWidth = 9;
        g.strokeStyle = `rgba(255,60,70,${a*3})`; g.beginPath(); g.moveTo(130,430); g.lineTo(130,60); g.lineTo(640,60); g.stroke();
        g.strokeStyle = `rgba(170,90,255,${(.13-a)*3})`; g.beginPath(); g.moveTo(640,60); g.lineTo(1150,60); g.lineTo(1150,430); g.stroke(); });
      for (let i=0;i<6;i++) glow(g, ((i*260 + t*22) % 1500) - 110, 545 + Math.sin(t*.6+i)*14, 120, '150,150,185', .13);
    },
    knowledge(g, st, t) {
      bars(g, 109, 355, 82, 47, t, 0, ['#4aa3df','#e8694f','#58b368']);
      bars(g, 295, 347, 68, 44, t, 2, ['#f2a93b','#4aa3df','#58b368']);
      // ذرة تدور
      g.save(); g.translate(437,366); g.fillStyle = '#eef6fb'; g.beginPath(); g.arc(0,0,23,0,TAU); g.fill(); g.strokeStyle = '#2d7fc1'; g.lineWidth = 1.5;
      for (let i=0;i<3;i++) { g.save(); g.rotate(i*Math.PI/3 + t*.5); g.beginPath(); g.ellipse(0,0,21,8,0,0,TAU); g.stroke(); g.fillStyle = '#e8694f'; g.beginPath(); g.arc(Math.cos(t*4+i*2)*21, Math.sin(t*4+i*2)*8, 3, 0, TAU); g.fill(); g.restore(); }
      g.restore();
      add(g, () => {
        glow(g,380,388,52,'255,220,90', .25+.2*Math.sin(t*2.5));
        const pulse = .5+.5*Math.sin(t*1.8);
        g.lineWidth = 6; g.strokeStyle = `rgba(90,210,255,${.12+pulse*.2})`;
        g.beginPath(); g.moveTo(320,6); g.lineTo(590,92); g.lineTo(1250,4); g.stroke();
        [[60,180],[300,160],[1150,170],[860,350],[1210,420]].forEach(([x,y],i) => glow(g,x,y,90,'80,200,255', .11*(.5+.5*Math.sin(t*1.4+i*1.7))));
      });
      globe(g,890,168,36,t); solar(g,t);
      flame(g, 969, 214, .55, t*2, 3);
      motes(g, 200, 80, 900, 380, 18, t, '140,220,255');
    }
  };

  const circ=(g,x,y,r,f,ry)=>{g.beginPath();g.ellipse(x,y,r,ry||r,0,0,TAU);g.fillStyle=f;g.fill();};
  const box=(g,x,y,w,h,f)=>{g.fillStyle=f;g.fillRect(x,y,w,h);};
  function globe(g,x,y,r,t){g.save();circ(g,x,y,r,'#5fa8d3');g.clip();
    const w=r*3.2;for(let k=-1;k<2;k++){const o=x+k*w+(t*7)%w;[[-40,-14,15,11],[-27,13,8,14],[4,-9,20,13],[10,15,9,11],[37,3,11,8]].forEach(([a,b,c,d])=>circ(g,o+a*r/40,y+b*r/40,c*r/40,'#6fae5c',d*r/40));}
    const s=g.createRadialGradient(x-r*.4,y-r*.4,r*.2,x,y,r);s.addColorStop(0,'rgba(255,255,255,.2)');s.addColorStop(1,'rgba(0,20,50,.45)');circ(g,x,y,r,s);g.restore();}
  function compass(g,x,y,rx,ry,t){g.save();g.translate(x,y);g.scale(1,ry/rx);circ(g,0,0,rx,'#f1e2bd');g.rotate(t*.45);
    [['#c0392b',-1],['#2c4a63',1]].forEach(([c,d])=>{g.beginPath();g.moveTo(-rx*.18,0);g.lineTo(0,d*rx*.88);g.lineTo(rx*.18,0);g.fillStyle=c;g.fill();});circ(g,0,0,3,'#8a6a2f');g.restore();}
  const MIC={"stories": [[[344.5, 438.9], [356.1, 426.4], [395.6, 400.0], [431.9, 377.6], [445.1, 378.2], [457.6, 386.2], [467.5, 404.3], [466.8, 418.5], [457.6, 427.7], [418.7, 453.7], [398.9, 468.6], [375.8, 481.8], [362.6, 481.1], [346.2, 455.4]], -0.6], "adventure": [[[438.0, 510.5], [444.6, 496.3], [463.4, 476.5], [492.4, 436.9], [508.9, 420.4], [524.7, 416.5], [537.3, 422.4], [546.5, 436.9], [545.2, 452.1], [531.3, 468.6], [508.3, 498.9], [482.5, 531.2], [470.0, 538.5], [456.8, 536.5], [441.7, 521.3]], -1.0], "horror": [[[685.6, 458.8], [693.5, 447.9], [706.1, 445.6], [717.3, 450.2], [736.4, 489.1], [748.3, 508.9], [762.1, 549.1], [757.5, 557.0], [736.4, 559.0], [728.5, 552.4], [712.0, 523.4], [700.1, 505.0], [687.3, 475.9]], 1.05], "knowledge": [[[307.1, 280.3], [315.1, 272.4], [326.3, 272.4], [372.4, 292.9], [404.7, 306.1], [427.8, 317.9], [431.1, 327.5], [428.5, 341.0], [418.6, 344.3], [402.1, 342.6], [350.0, 320.2], [320.3, 307.0], [308.8, 295.5]], 0.39]};
  function rgb(g,k,t){const [P,a]=MIC[k];
    const cx=P.reduce((s,p)=>s+p[0],0)/P.length, cy=P.reduce((s,p)=>s+p[1],0)/P.length;
    const u=P.map(p=>(p[0]-cx)*Math.cos(a)+(p[1]-cy)*Math.sin(a)), lo=Math.min(...u), len=Math.max(...u)-lo;
    add(g,()=>{g.beginPath();P.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath();g.clip();
      g.translate(cx,cy);g.rotate(a);const h=(t*18)%360, pulse=.5+.08*Math.sin(t*1.2);
      const gr=g.createLinearGradient(lo,0,lo+len,0);[0,.5,1].forEach((s,i)=>gr.addColorStop(s,`hsla(${(h+i*60)%360},90%,60%,.13)`));
      g.fillStyle=gr;g.fillRect(lo,-60,len,120);
      [.3,.52].forEach((f,i)=>{g.strokeStyle=`hsla(${(h+i*70)%360},95%,62%,${pulse})`;g.lineWidth=3.5;g.beginPath();g.ellipse(lo+len*f,0,8,36,0,-1.57,1.57);g.stroke();});});}
  function ghost(g,t){g.save();g.beginPath();g.rect(377,165,90,122);g.clip();
    const x=422+Math.sin(t*.45)*30,y=232+Math.sin(t*2)*2;g.globalAlpha=.65+.3*Math.sin(t*.9);g.fillStyle='#030305';
    circ(g,x,y-20,8,'#030305');g.beginPath();g.moveTo(x-7,y-13);g.quadraticCurveTo(x-18,y+14,x-13,y+40);for(let i=0;i<5;i++)g.lineTo(x-8+i*5,y+(i%2?40:31)+Math.sin(t*5+i)*2);g.quadraticCurveTo(x+17,y+10,x+7,y-13);g.fill();
    circ(g,x-3,y-21,1.4,'#dfe');circ(g,x+3,y-21,1.4,'#dfe');g.restore();}
  function castle(g,t){const c=t%320, sm=x=>x*x*(3-2*x);
    const on=Math.max(...[5,75,225].map(a=>{const d=c-a;return d<0||d>12?0:sm(Math.min(1,d/4,(12-d)/4));}));
    box(g,212,119,92,124,`rgba(0,0,8,${.5*(1-on)})`);add(g,()=>{box(g,212,119,92,124,`rgba(90,120,190,${.14*on})`);
    [[243,177],[257,163],[271,178],[244,200],[270,200],[257,221]].forEach(([x,y])=>{box(g,x-3,y-5,6,10,`rgba(255,200,80,${on})`);glow(g,x,y,13,'255,180,60',.6*on);});});}
  function clock(g,t){const x=765,y=165;g.save();circ(g,x,y,27,'#d9cbaa');g.translate(x,y);g.strokeStyle='#2a1d14';g.lineWidth=2;
    g.save();g.rotate(t*.12);for(let i=0;i<12;i++){g.rotate(TAU/12);if(i!==4&&i!==5){g.beginPath();g.moveTo(0,-23);g.lineTo(0,-18);g.stroke();}}g.restore();
    [[-t*.3,13,3],[-t*.8,20,2]].forEach(([a,l,w])=>{g.lineWidth=w;g.beginPath();g.moveTo(0,0);g.lineTo(Math.sin(a)*l,-Math.cos(a)*l);g.stroke();});
    g.lineWidth=1.3;g.beginPath();g.moveTo(-24,-12);g.lineTo(-8,-6);g.lineTo(-4,3);g.lineTo(9,9);g.lineTo(13,23);g.moveTo(-4,3);g.lineTo(-13,22);g.moveTo(-8,-6);g.lineTo(3,-26);g.stroke();g.restore();}
  function solar(g,t){g.save();box(g,612,168,73,121,'#1d2b4f');g.beginPath();g.rect(612,168,73,121);g.clip();g.translate(648,228);circ(g,0,0,8,'#ffc94a');
    [['#c9a27a',2.5,13,1.6],['#e8a35a',3,19,1.1],['#4aa3df',3.5,26,.8],['#d9604a',3,33,.6],['#d8b98a',5,42,.4],['#9fd0d8',4,52,.28]].forEach(([c,r,d,v],i)=>{g.strokeStyle='rgba(255,255,255,.25)';g.lineWidth=1;g.beginPath();g.ellipse(0,0,d*.66,d,0,0,TAU);g.stroke();const a=t*v+i*1.7;circ(g,Math.cos(a)*d*.66,Math.sin(a)*d,r,c);});g.restore();}
  function speaker(g,x,y,r,t){add(g,()=>{[0,1].forEach(i=>{const yy=y+i*r*2.2,h=(t*30+i*90)%360;g.strokeStyle=`hsla(${h},95%,60%,.75)`;g.lineWidth=3;g.beginPath();g.arc(x,yy,r*(1+.05*Math.sin(t*5)),0,TAU);g.stroke();});glow(g,x,y+r,r*4,'130,90,255',.12);});}
  const TOP={
    stories(g,t){rgb(g,'stories',t);},
    adventure(g,t){rgb(g,'adventure',t);compass(g,513,641,27,18,t);},
    horror(g,t){rgb(g,'horror',t);},
    knowledge(g,t){rgb(g,'knowledge',t);speaker(g,62,458,17,t);speaker(g,497,427,11,t);}
  };
  // مؤثرات فوق المكتب
  const DESK = {
    stories(g, st, t) { steam(g, 895, 522, t); flame(g, 218, 627, .7, t, 0); },
    adventure(g, st, t) { add(g, () => glow(g,1172,530,130,'255,170,70', .2+.08*noise(t,2))); flame(g, 1172, 528, .8, t, 4); },
    horror(g, st, t) { steam(g, 352, 525, t); flame(g, 902, 456, .7, t, 5); flame(g, 923, 546, 1.05, t, 6); },
    knowledge(g, st, t) { steam(g, 962, 537, t); add(g, () => glow(g,1040,372,75,'215,240,255', .2+.03*noise(t*.4,1))); }
  };
  window.RawiEffects = {back:(k,g,st,t) => BACK[k](g,st,t), desk:(k,g,st,t) => DESK[k](g,st,t), top:(k,g,t) => TOP[k](g,t)};
})();
