
// RAWIAnimationController: يمزج طبقات الفم والعين والرأس واليدين والجسم والمشاعر
(function () {
  // للذراع اليمنى بالشاشة، وتُعكس للأخرى: [x, y, اتجاه الأصابع x, y, امتداد: إبهام، سبابة، وسطى، بنصر]
  const POSE = {
    rest:[96,262, -.35,1, [.25,.25,.3,.25]],
    open:[188,190, .9,.25, [.9,.9,1,.9]],
    explain:[142,184, .35,-1, [.8,.7,.75,.6]],
    point:[112,172, -.35,-1, [.1,1.15,0,0]],
    count:[186,112, .05,-1, [.1,1,0,0]],
    surprise:[182,96, .3,-1, [1,1,1.05,1]],
    show:[190,158, 1,-.35, [.9,.9,.95,.85]],
    think:[52,122, -.6,-1, [.3,.9,0,0]],
    chest:[14,190, -1,-.25, [.4,.6,.65,.55]],
    wave:[178,86, .15,-1, [1,1,1,1]],
    shrug:[176,212, .75,-.7, [1,.8,.85,.7]],
    clap:[24,184, -.6,-.8, [.4,.8,.85,.7]],
    cheek:[92,92, -.2,-1, [.5,.7,.7,.6]],
    thumb:[150,140,.1,-1,[1.1,0,0,0]], fist:[110,150,-.2,-1,[.2,0,0,0]], halt:[125,125,0,-1,[1,1,1,1]], big:[228,150,1,-.5,[1,1,1,1]],
    small:[66,168,-.8,-.5,[.8,.7,0,0]], heart:[28,172,-1,-.5,[.5,.8,.8,.7]], hush:[20,72,-.1,-1,[.1,1.1,0,0]], temple:[108,42,-.7,-1,[.1,1,0,0]],
    peace:[162,112,.1,-1,[.1,1,1,0]], up:[150,44,0,-1,[.2,1.15,0,0]], offer:[150,214,.8,-.1,[.9,.9,.9,.8]], chin:[38,120,-.8,-1,[.6,.8,.1,0]]
  };
  const GESTURE = {
    rest:['rest','rest'], open:['open','open'], explain_one:['rest','explain'], explain_both:['explain','explain'],
    point:['rest','point'], count:['rest','count'], surprise:['surprise','surprise'], show:['show','rest'],
    think:['rest','think'], chest:['rest','chest'], wave:['rest','wave'], shrug:['shrug','shrug'],
    clap:['clap','clap'], cheeks:['cheek','cheek'], thumb:['rest','thumb'], fist:['rest','fist'], halt:['rest','halt'], big:['big','big'], small:['rest','small'], heart:['rest','heart'], hush:['rest','hush'], temple:['rest','temple'], peace:['rest','peace'], up:['rest','up'], offer:['offer','offer'], chin:['rest','chin']
  };
  // [ابتسامة, رفع الحاجب, ميل الحاجب, ظهور الحاجب, فتحة العين, جفن, ميل الجفن]
  const EMOTION = {
    idle:[0,0,0,0,1,0,0], listening:[.02,.03,0,0,1.02,0,0], thinking:[0,.04,.1,1,1,.18,0], happy:[.12,.05,0,.7,1,0,0],
    sad:[-.1,.02,.3,1,1,.28,.25], surprised:[0,.12,0,1,1.14,0,0], serious:[-.02,-.04,-.24,1,1,.3,-.22],
    laughing:[.14,.06,0,.6,1,0,0], explaining:[.03,.04,0,.55,1,0,0], storytelling:[.04,.02,0,0,1,0,0],
    angry:[-.07,-.07,-.42,1,1,.34,-.34], scared:[-.04,.11,.3,1,1.16,0,0], excited:[.15,.1,0,.8,1.1,0,0],
    wink:[.12,.05,0,.6,1,0,0], shy:[.06,.03,.12,.8,.95,.2,0], confused:[-.03,.05,.1,1,1,.1,0], sleepy:[0,-.01,0,.4,1,.55,0],
    proud:[.1,.04,-.08,.7,.95,.25,0], worried:[-.06,.07,.34,1,1.05,.05,.1], amazed:[.09,.13,.05,1,1.18,0,0], curious:[.03,.09,.14,1,1.08,0,0],
    dreamy:[.08,.04,.1,.6,.9,.4,0], determined:[.02,-.03,-.3,1,1,.18,-.15], smirk:[.09,.02,-.14,.9,.9,.3,-.1], cry:[-.12,.04,.38,1,.9,.45,.3],
    disgust:[-.08,-.03,-.2,1,.9,.4,-.1], bored:[-.02,-.01,.02,.6,.95,.42,0], hopeful:[.1,.07,.2,.9,1.08,0,0], warm:[.11,.02,.05,.4,.98,.12,0]
  };
  const EXTRA = {happy:{blush:.6}, excited:{blush:.8}, shy:{blush:1}, sad:{tear:1}, scared:{sweat:1}, confused:{question:1}, surprised:{bang:1}, wink:{blush:.5}, amazed:{bang:1}, cry:{tear:1}, worried:{sweat:.7}, curious:{question:.6}, warm:{blush:.4}};
  const HEAD = {none:[0,0,0], nod:[.12,0,0], forward:[.3,0,0], back:[-.25,0,0], tilt:[0,0,.09], think:[-.3,.5,.08]};  // [pitch, turn, rot]

  class RAWIAnimationController {
    constructor() {
      this.t = 0; this.blinkAt = 1.5; this.sacAt = 1; this.sac = [0,0];
      this.emo = EMOTION.idle.slice(); this.headNow = [0,0,0]; this.look = [0,0]; this.extra = {blush:0,tear:0,sweat:0,question:0,bang:0}; this.idleAt = 6;
      this.mouth = {open:0,width:1,round:0,teeth:0,smile:0};
      this.hands = [1,-1].map(s => ({s, x:POSE.rest[0]*s, y:POSE.rest[1], dx:POSE.rest[2]*s, dy:1, ext:POSE.rest[4].slice(), pose:'rest'}));
      this.setState('idle');
    }
    cue({emotion='idle', gesture='rest', head='none'}) {
      this.emotion = EMOTION[emotion] ? emotion : 'idle';
      this.headName = HEAD[head] ? head : 'none';
      const g = GESTURE[gesture] || GESTURE.rest;
      this.hands.forEach((h,i) => h.pose = g[i]);
      this.cueTime = this.t;
    }
    setState(state) {
      const map = {listening:{emotion:'listening',head:'tilt'}, thinking:{emotion:'thinking',gesture:'think',head:'think'}};
      this.cue(map[state] || {});
    }
    emergencyStop() { this.setState('idle'); }

    update(dt, lip) {
      this.t += dt; const t = this.t;
      for (const n in this.extra) this.extra[n] += (((EXTRA[this.emotion]||{})[n]||0) - this.extra[n]) * (1 - Math.exp(-7*dt));
      // حركات عفوية وقت السكون
      if (lip || this.emotion !== 'idle') this.idleAt = t + 6;
      else if (window.autoReact !== false && t > this.idleAt) { this.idleAt = t + 5 + Math.random()*4; this.sac = [Math.random() < .5 ? -10 : 10, 0]; this.sacAt = t + 1.1; this.glance = t + 1.2; }
      const k = rate => 1 - Math.exp(-rate*dt*(this.speed||1)), mix = (a,b,x) => a + (b-a)*x;
      this.emo = this.emo.map((v,i) => mix(v, EMOTION[this.emotion][i], k(8)));
      const [smile, browY, browTilt, browShow, open, lid, lidTilt] = this.emo;

      const laugh = this.emotion === 'laughing';
      const target = lip ? lip.v : [this.emotion === 'surprised' ? .5 : laugh ? .55+.25*Math.sin(t*14) : 0, laugh ? 1.5 : 1, this.emotion === 'surprised' ? 1 : 0, 0];
      const m = this.mouth;
      m.open = mix(m.open, target[0], k(28)); m.width = mix(m.width, target[1], k(22));
      m.round = mix(m.round, target[2], k(22)); m.teeth = mix(m.teeth, target[3], k(30)); m.smile = smile;

      if (t > this.sacAt) { this.sacAt = t + 1.2 + Math.random()*2.3; this.sac = Math.random() < .65 ? [0,0] : [(Math.random()-.5)*12, (Math.random()-.5)*7]; }
      const gaze = this.emotion === 'thinking' ? [10,-10] : this.sac;
      this.look = this.look.map((v,i) => mix(v, gaze[i], k(22)));
      let blink = 1;
      if (t > this.blinkAt) {
        const p = (t - this.blinkAt)/.17;
        if (p >= 1) this.blinkAt = t + 2 + Math.random()*3.8; else blink = Math.abs(p*2-1);
      }

      const h = HEAD[this.headName], speaking = !!lip, energy = lip ? lip.energy : 0;
      const goal = [h[0] + (this.headName === 'nod' && speaking ? Math.sin(t*5)*.14 : 0) + energy*.12,
                    h[1] + Math.sin(t*.43)*(speaking ? .16 : .05) + (t < this.glance ? Math.sign(this.sac[0])*.22 : 0), h[2] + Math.sin(t*.67)*.018];
      this.headNow = this.headNow.map((v,i) => mix(v, goal[i], k(5)));
      const breath = Math.sin(t*1.7)*1.4;

      this.hands.forEach((hand,i) => {
        const age = t - this.cueTime;
        const name = speaking && age > 3.6 && this.emotion !== 'thinking' ? 'rest' : hand.pose;
        const p = POSE[name];
        const bob = name === 'rest' ? 0 : Math.sin(t*3 + i*1.7)*(speaking ? 5 : 1.5) - energy*8;
        let ext = p[4];
        let wx = 0;
        if (name === 'wave') wx = Math.sin(t*9)*24;
        if (name === 'clap') wx = Math.abs(Math.sin(t*8))*30;
        if (name === 'count') ext = [.1, 1, age > .9 ? 1 : 0, age > 1.8 ? 1 : 0];
        const a = k(7 - i);
        hand.x = mix(hand.x, (p[0]+wx)*hand.s, name === 'wave' || name === 'clap' ? k(20) : a); hand.y = mix(hand.y, p[1] + bob, a);
        hand.dx = mix(hand.dx, p[2]*hand.s, k(8)); hand.dy = mix(hand.dy, p[3], k(8));
        hand.ext = hand.ext.map((v,j) => mix(v, ext[j], k(11)));
      });

      return {
        mouth:m, extra:this.extra, time:t,
        eyes:{closed: blink < .35 || laugh, happy:laugh || this.emotion === 'wink', wink: this.emotion === 'wink', open: open*Math.max(.35, blink), look:this.look,
              pupil: this.emotion === 'surprised' ? .8 : 1, lid, tilt:lidTilt},
        brow:{y:browY, tilt:browTilt, show:browShow},
        head:{pitch:this.headNow[0], turn:this.headNow[1], rot:this.headNow[2], dx:this.headNow[1]*6, dy:this.headNow[0]*9 - breath*.6},
        breath, hands:this.hands
      };
    }
  }
  window.RAWIAnimationController = RAWIAnimationController;
})();
