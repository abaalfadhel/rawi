
// منطق خالص بلا رسم: الفيزيمات العربية ومخرج الحركة
(function (root) {
  // [فتحة, عرض, تدوير, أسنان]
  const VIS = {
    SIL:[0,1,0,0], AA:[1,1.05,0,0], EE:[.38,1.4,0,.5], OO:[.55,.68,1,0], WQ:[.28,.55,1,0],
    FV:[.16,1.05,0,1], MBP:[0,.9,0,0], TH:[.3,1.1,0,.8], L:[.5,1,0,.3], CH:[.35,.82,.6,.6], REST:[.3,1,0,0]
  };
  const MAP = {'ب':'MBP','م':'MBP','پ':'MBP','p':'MBP','b':'MBP','m':'MBP','ف':'FV','ڤ':'FV','f':'FV','v':'FV',
    'ا':'AA','أ':'AA','آ':'AA','إ':'EE','ى':'AA','\u064E':'AA','a':'AA','ي':'EE','\u0650':'EE','e':'EE','i':'EE',
    'و':'OO','ؤ':'OO','\u064F':'OO','o':'OO','u':'OO','w':'WQ','q':'WQ','ث':'TH','ذ':'TH','ظ':'TH','ل':'L','l':'L','ش':'CH','ج':'CH','چ':'CH'};
  const PAUSE = /[\s]/, STOP = /[.!؟?…\n]/, COMMA = /[،,؛:;]/, SILENT_MARK = /[\u0652\u0651\u064B-\u064D\u0640]/;
  const viseme = ch => (PAUSE.test(ch)||STOP.test(ch)||COMMA.test(ch)) ? 'SIL' : (MAP[ch.toLowerCase()] || 'REST');

  const RULES = [
    [/فجأ|مفاجأ|متوقع|صدم|!/, {emotion:'surprised',gesture:'surprise',head:'forward'}],
    [/حزن|حزين|بكى|دموع|مات|فقد|وحيد|للأسف/, {emotion:'sad',gesture:'chest',head:'tilt'}],
    [/ظلام|مظلم|غابة|خوف|رعب|غامض|شبح|همس/, {emotion:'serious',gesture:'explain_one',head:'forward'}],
    [/ضحك|هههه|مضحك/, {emotion:'laughing',gesture:'open',head:'back'}],
    [/فرح|سعيد|رائع|جميل|نجح|مبروك/, {emotion:'happy',gesture:'open',head:'nod'}],
    [/اولا|ثانيا|ثلاث|خطوات|اسباب/, {emotion:'explaining',gesture:'count',head:'nod'}],
    [/العلم|لان|يعني|السبب|مثلا|اكتشف|تعمل/, {emotion:'explaining',gesture:'explain_both',head:'nod'}],
    [/[؟?]|تخيل|هل /, {emotion:'storytelling',gesture:'show',head:'tilt'}]
  ];
  const plain = s => s.replace(/[\u064B-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا');
  function direct(sentence, index) {
    const p = plain(sentence);
    for (const [re, cue] of RULES) if (re.test(p)) return {...cue};
    const calm = ['rest','explain_one','rest','explain_both'];
    return {emotion:'storytelling', gesture:calm[index % calm.length], head:'nod'};
  }

  function fromText(text, speed = 1) {
    const frames = [], cues = []; let t = 0, start = true, n = 0;
    const chars = Array.from(text.trim());
    chars.forEach((ch, i) => {
      if (start && !PAUSE.test(ch) && !STOP.test(ch)) {
        const m = text.trim().slice(chars.slice(0,i).join('').length).match(/^[^.!؟?…\n]*[.!؟?…]*/);
        cues.push({t, ...direct(m ? m[0] : ch, n++)}); start = false;
      }
      if (SILENT_MARK.test(ch)) return;
      const dur = (STOP.test(ch) ? .42 : COMMA.test(ch) ? .25 : PAUSE.test(ch) ? .06 : .085) / speed;
      frames.push({t, dur, v: viseme(ch)}); t += dur;
      if (STOP.test(ch)) start = true;
    });
    return {frames, cues, duration: t};
  }

  // جاهزة لمرحلة ElevenLabs: استجابة alignment من endpoint ‏with-timestamps
  function fromAlignment(a) {
    const ch = a.characters, s = a.character_start_times_seconds, e = a.character_end_times_seconds;
    const frames = []; ch.forEach((c, i) => { if (!SILENT_MARK.test(c)) frames.push({t:s[i], dur:e[i]-s[i], v:viseme(c)}); });
    const cues = []; let from = 0, n = 0;
    ch.forEach((c, i) => {
      if (STOP.test(c) || i === ch.length-1) {
        const sent = ch.slice(from, i+1).join('');
        if (sent.trim()) cues.push({t:s[from], ...direct(sent, n++)});
        from = i+1;
      }
    });
    return {frames, cues, duration: e.length ? e[e.length-1] : 0};
  }
  const api = {VIS, viseme, direct, fromText, fromAlignment};
  if (typeof module !== 'undefined') module.exports = api; else root.RawiCore = api;
})(this);
