
(function () {
  const $ = id => document.getElementById(id);
  const say = s => $('status').textContent = s;
  const stage = $('stage'), canvas = $('view'), g = canvas.getContext('2d');
  const rawi = new RAWIAnimationController();
  let key, studio, img, colors, mode = '16/9', rec = null;
  let pickedRemoteUrl = null;
  const images = {}, tiny = document.createElement('canvas'); tiny.width = 48; tiny.height = 27;

  function setStudio(k) {
    key = k; studio = STUDIOS[k]; colors = RawiCharacter.colors(studio.tint);
    img = images[k];
    if (!img) { img = images[k] = new Image(); img.onerror = () => say('ما تحمّلت صورة الاستوديو'); img.src = studio.img; }
    document.querySelectorAll('#studios button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
  }
  function resize() {
    if (rec) return;   // أبعاد التسجيل ثابتة
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const s = Math.min(1, 2160 / (Math.max(stage.clientWidth, stage.clientHeight)*dpr));
    canvas.width = Math.round(stage.clientWidth*dpr*s); canvas.height = Math.round(stage.clientHeight*dpr*s);
  }
  new ResizeObserver(resize).observe(stage);

  function draw(state, t) {
    if (!img.complete || !img.naturalWidth) return;
    const W = canvas.width, H = canvas.height, z = Math.min(W/1280, H/720), ox = (W-1280*z)/2, oy = (H-720*z)/2;
    g.setTransform(1,0,0,1,0,0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // السيت كله يبان، والفراغ يمتلئ بنسخة ضبابية منه
    if (ox > 1 || oy > 1) {
      tiny.getContext('2d').drawImage(img, 0, 0, 48, 27);
      const c = Math.max(W/48, H/27); g.drawImage(tiny, (W-48*c)/2, (H-27*c)/2, 48*c, 27*c);
      g.fillStyle = 'rgba(6,8,14,.55)'; g.fillRect(0,0,W,H);
      if (oy > H*.12) { g.textAlign = 'center'; g.font = `400 ${W*.11}px Lalezar, system-ui`; g.fillStyle = '#d6b36a'; g.fillText('راوي', W/2, oy*.6); g.font = `700 ${W*.042}px Tajawal, system-ui`; g.fillStyle = '#f4f6fa'; g.fillText(studio.name, W/2, oy*.6 + W*.075); }
    }
    g.save(); g.setTransform(z,0,0,z,ox,oy); g.beginPath(); g.rect(0,0,1280,720); g.clip();
    g.drawImage(img, 0, 0);
    RawiEffects.back(key, g, studio, t);
    const d = studio.desk;
    if (key === 'streamer') { const n = performance.now()/1000; state = {...state, hands:state.hands.map((h,i) => h.pose === 'rest' ? {...h, x:h.x + (i ? Math.sin(n*3)*9 : Math.sin(n*9)*4), y:h.y - 8 + Math.abs(Math.sin(n*11+i))*(i?2:8)} : h)}; }
    const person = fn => { g.save(); g.translate(studio.cx, d - 208); g.scale(.82,.82); fn(g, state, colors); g.restore(); };
    person(RawiCharacter.body);
    g.drawImage(img, 0, d, 1280, 720-d, 0, d, 1280, 720-d);
    RawiEffects.desk(key, g, studio, t);
    person(RawiCharacter.arms);
    studio.front.forEach(poly => {
      g.save(); g.beginPath(); poly.forEach((p,i) => i ? g.lineTo(p[0],p[1]) : g.moveTo(p[0],p[1])); g.closePath(); g.clip();
      g.drawImage(img, 0, 0); g.restore();
    });
    RawiEffects.top(key, g, t, state);
    g.restore();
  }

  // ===== الصوت والسكربت =====
  let play = null, paused = false, ctx = null, an = null, tap = null, wave, freq, fileReady = false;
  const media = document.createElement('video'); media.playsInline = true; media.preload = 'auto';
  const synth = window.speechSynthesis;
  function audio() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaElementSource(media);
    an = ctx.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .35;
    src.connect(an); an.connect(ctx.destination);
    tap = ctx.createMediaStreamDestination(); an.connect(tap);
    wave = new Float32Array(an.fftSize); freq = new Uint8Array(an.frequencyBinCount);
    return ctx;
  }
  function stop(msg, keepRec) {
    const was = play; play = null; paused = false;
    media.pause(); if (synth) synth.cancel();
    $('pause').textContent = 'توقف مؤقت'; rawi.emergencyStop(); say(msg || 'جاهز');
    if (was && !keepRec && rec) stopRec();
    else if (msg && msg.startsWith('خلص')) setTimeout(nextItem, 700);
  }
  const timeline = text => ({...RawiCore.fromText(text), time:0, i:0, c:0});
  function speakScript(recording) {
    const text = $('script').value.trim();
    if (!text) { say('اكتب سكربت أولاً.'); return false; }
    stop('', true);
    const arabic = synth && synth.getVoices().find(v => v.lang.toLowerCase().startsWith('ar'));
    if (!recording && $('voice').checked && arabic) {
      const parts = text.match(/[^.!؟?…\n]+[.!؟?…]*/g).map(s => s.trim()).filter(Boolean);
      const me = play = {kind:'tts', line:null};
      parts.forEach((part, n) => {
        const u = new SpeechSynthesisUtterance(part); u.voice = arabic; u.lang = arabic.lang;
        u.onstart = () => { if (play === me) me.line = timeline(part); };
        u.onend = () => { if (play === me) { me.line = null; if (n === parts.length-1) stop('خلص السكربت'); } };
        u.onerror = () => { if (play === me) stop('صوت الجهاز ما اشتغل. طفّي خيار الصوت وجرّب.'); };
        synth.speak(u);
      });
      say('يحچي بصوت الجهاز، والشفاه بتوقيت تقريبي');
    } else {
      play = {kind:'text', line:timeline(text)};
      say(recording ? 'تسجيل السكربت بدون صوت. للصوت استخدم مقطع صوتي.' : 'حركة صامتة: ماكو صوت عربي مفعّل');
    }
    return true;
  }
  async function playFile() {
    if (!fileReady) { say('اختر مقطع أولاً.'); return false; }
    stop('', true);
    try {
      await audio().resume(); media.currentTime = 0; await media.play();
      play = {kind:'audio', quiet:1, n:0, cueAt:0, time:0}; say('راوي يحچي المقطع');
      return true;
    } catch (e) { say('ما اشتغل المقطع. جرّب MP3 أو MP4.'); return false; }
  }
  media.onended = () => stop('خلص المقطع');
  media.onerror = () => { fileReady = false; stop('هذا الملف ما يدعمه المتصفح.'); };
  $('file').onchange = $('file2').onchange = ev => {
    const f = ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    stop(); if (media.src) URL.revokeObjectURL(media.src);
    media.src = URL.createObjectURL(f); fileReady = true; playFile();
  };
  let tab = 't-script';
  const start = recording => tab === 't-script' ? speakScript(recording) : playFile();
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
    tab = b.dataset.tab;
    document.querySelectorAll('#tabs button').forEach(o => o.setAttribute('aria-pressed', o === b));
    document.querySelectorAll('.pane').forEach(p => p.hidden = p.id !== tab);
  });
  document.querySelector('#tabs button').click();
  $('speak').onclick = () => speakScript(false);
  $('play').onclick = () => {
    if (location.pathname.includes('control') && window.rawiSend) {
      const text=$('script').value.trim();
      if (tab === 't-yt' && $('ytUrl').value) {
        const m=$('ytUrl').value.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
        if (m) window.rawiSend({type:'youtube',videoId:m[1]});
      } else if (tab === 't-script' && text) {
        window.rawiSend({type:'ttsText',text});
      } else if (tab === 't-audio' && pickedRemoteUrl) {
        window.rawiSend({type:'media',url:pickedRemoteUrl});
      }
      say('أُرسل أمر التشغيل لشاشة العرض');
      return;
    }
    start(false);
  };
  $('halt').onclick = () => {
    if (location.pathname.includes('control') && window.rawiSend) window.rawiSend({type:'stop'});
    else stop('توقف');
  };
  $('pause').onclick = () => {
    if (location.pathname.includes('control') && window.rawiSend) {
      window.controlPaused = !window.controlPaused;
      window.rawiSend({type:window.controlPaused?'pause':'resume'});
      $('pause').textContent = window.controlPaused?'استمرار':'توقف مؤقت';
      return;
    }
    if (!play) return;
    paused = !paused; const mr = rec && rec.recorder; if (mr && mr.pause) { if (paused && mr.state === 'recording') mr.pause(); else if (!paused && mr.state === 'paused') mr.resume(); } $('pause').textContent = paused ? 'استمرار' : 'توقف مؤقت';
    if (play.kind === 'audio') paused ? media.pause() : media.play();
    if (play.kind === 'tts') paused ? synth.pause() : synth.resume();
    if (rec) paused ? rec.recorder.pause() : rec.recorder.resume();
  };

  const FAMILY={storytelling:['storytelling','warm','curious','explaining','happy','dreamy','hopeful','smirk'],
    happy:['happy','excited','warm','proud','wink','hopeful'], scared:['scared','worried','surprised','serious','amazed'],
    sad:['sad','worried','warm','dreamy','cry'], serious:['serious','determined','explaining','curious'], surprised:['surprised','amazed','curious','excited']};
  const MOVES=['explain_one','open','explain_both','show','point','up','offer','small','big','count','heart','temple','thumb','fist','halt','chin','shrug','rest'];
  let mood='storytelling', nextBeat=0, lastMove='';
  function setAuto(on) {
    window.autoReact = on; $('autoBtn').textContent = on ? 'إيقاف التفاعل التلقائي' : 'تشغيل التفاعل التلقائي';
    if (!on) rawi.cue({});
  }
  $('autoBtn').onclick = () => { const on = window.autoReact === false; setAuto(on); if (window.rawiSend) window.rawiSend({type:'auto', on}); };
  function perform(now, base) {
    if (base) mood = FAMILY[base] ? base : 'storytelling';
    if (window.autoReact === false) return;
    if (now < nextBeat && now > nextBeat-4) return;
    const speed=[2.2,1,.55][Math.random()*3|0], list=FAMILY[mood];
    let m; do m=MOVES[Math.random()*MOVES.length|0]; while(m===lastMove); lastMove=m;
    rawi.speed=speed; rawi.cue({emotion:list[Math.random()*list.length|0], gesture:m, head:['nod','tilt','forward','none','nod'][Math.random()*5|0]});
    nextBeat=now+(speed>2?.8:speed<1?2.4:1.5);
  }

  function lipNow(dt) {
    if (!play || paused) return null;
    if (play.kind === 'yt') { play.time += dt; perform(play.time); const o = Math.max(0, Math.sin(play.time*13)*.6+Math.sin(play.time*7.3)*.4)*(Math.sin(play.time*1.9) > -.8); return {v:[o,1,.3*Math.abs(Math.sin(play.time*3)),0], energy:o}; }
    if (play.kind !== 'audio') {
      const l = play.line; if (!l) return null;
      l.time += dt;
      while (l.c < l.cues.length && l.cues[l.c].t <= l.time) { const cue=l.cues[l.c++]; rawi.cue(cue); mood=FAMILY[cue.emotion]?cue.emotion:'storytelling'; nextBeat=l.time+1.2; }
      perform(l.time);
      while (l.i < l.frames.length-1 && l.frames[l.i+1].t <= l.time) l.i++;
      if (l.time > l.duration) { if (play.kind === 'text') stop('خلص السكربت'); return null; }
      const f = l.frames[l.i];
      return {v:RawiCore.VIS[f.v], energy: f.v === 'AA' ? .5 : 0};
    }
    play.time += dt;
    an.getFloatTimeDomainData(wave); an.getByteFrequencyData(freq);
    const rms = Math.sqrt(wave.reduce((s,x) => s+x*x, 0)/wave.length);
    let sum = 0, weighted = 0; freq.forEach((v,i) => { sum += v; weighted += v*i; });
    const hz = sum ? weighted/sum*ctx.sampleRate/an.fftSize : 0;
    const level = Math.min(1, Math.max(0, (rms-.012)*7));
    if (level < .05) play.quiet += dt;
    else {
      if (play.quiet > .25) nextBeat = 0;
      perform(play.time);
      play.quiet = 0;
    }
    const shape = hz > 2600 ? [1.3,0] : hz < 900 ? [.75,.8] : [1,0];
    return {v:[level, shape[0], shape[1], hz > 2600 ? .7 : 0], energy:level};
  }

  // ===== التسجيل =====
  let saved = null, downloads = null;
  if (window.claude && window.claude.use) window.claude.use('downloads').then(d => downloads = d);
  const recButtons = on => { $('recStop').hidden = !on; $('recYT').disabled = $('recTT').disabled = $('live').disabled = on; document.querySelectorAll('#frames button').forEach(b => b.disabled = on); };
  async function record(w, h, name) {
    if (!window.MediaRecorder || !canvas.captureStream) { say('هذا المتصفح ما يدعم التسجيل.'); return; }
    stop('', true);
    await audio().resume();
    const type = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(m => MediaRecorder.isTypeSupported(m));
    if (!type) { say('ماكو صيغة تسجيل مدعومة.'); return; }
    canvas.width = w; canvas.height = h; stage.style.aspectRatio = `${w}/${h}`; stage.style.width = h > w ? 'min(100%, 38vh)' : '100%';
    const stream = canvas.captureStream(30), chunks = [];
    if (tab !== 't-script' || fromEl || key === 'streamer' || vol() > 0) tap.stream.getAudioTracks().forEach(t => stream.addTrack(t));
    const recorder = new MediaRecorder(stream, {mimeType:type, videoBitsPerSecond:8e6});
    rec = {recorder}; saved = null; $('save').hidden = true; recButtons(true);
    recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      stream.getVideoTracks().forEach(t => t.stop());
      const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm';
      saved = {data:new Blob(chunks, {type:type.split(';')[0]}), filename:`rawi-${name}.${ext}`};
      rec = null; recButtons(false); setFrame(mode); resize();
      $('save').hidden = false; say(`الفيديو جاهز (${ext}، ${(saved.data.size/1e6).toFixed(1)} ميغا)`);
    };
    recorder.onerror = () => { say('فشل التسجيل'); stopRec(); };
    recorder.start(1000);
    if (!await start(true)) stopRec(); else say('يسجّل… خلي الصفحة مفتوحة قدامك');
  }
  function stopRec() { if (rec && rec.recorder.state !== 'inactive') rec.recorder.stop(); }
  $('recYT').onclick = () => fastExport(1920, 1080, 'youtube');
  $('recTT').onclick = () => fastExport(1080, 1920, 'tiktok');
  $('recStop').onclick = () => { stopRec(); stop('', true); };
  $('save').onclick = async () => {
    if (!saved) return;
    if (downloads) {
      try { await downloads.save(saved); say('انحفظ الفيديو'); }
      catch (e) { say(e.code === 'declined' ? 'ألغيت الحفظ' : 'ما انحفظ: ' + e.code); }
    } else if (window.claude && window.claude.use) say('الحفظ غير متاح بهذا العرض. افتح الصفحة بالمتصفح.');
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(saved.data); a.download = saved.filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  };


  // ===== ElevenLabs =====
  let lastFile = null;
  $('elGo').onclick = async () => {
    const text=$('script').value.trim(), k=$('elKey').value.trim(), v=$('elVoice').value.trim();
    if (!text||!k||!v) return say('لازم سكربت ومفتاح و Voice ID');
    stop(); say('ديولّد الصوت…'); audio().resume();
    try {
      const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(v)}/with-timestamps`, {method:'POST', headers:{'xi-api-key':k,'Content-Type':'application/json'}, body:JSON.stringify({text, model_id:'eleven_multilingual_v2'})});
      if (!r.ok) return say('ElevenLabs رفض الطلب: '+r.status);
      const j = await r.json(); lastFile = new Blob([Uint8Array.from(atob(j.audio_base64), c=>c.charCodeAt(0))], {type:'audio/mpeg'});
      if (media.src) URL.revokeObjectURL(media.src);
      media.src = URL.createObjectURL(lastFile); fileReady = true;
      tab='t-audio'; await playFile(); tab='t-script'; fromEl = true;
    } catch(e) { say('ما وصلنا ElevenLabs. افتح الملف بالمتصفح وتأكد من النت.'); }
  };
  let fromEl = false;
  $('script').addEventListener('input', () => fromEl = false);
  // ===== يوتيوب =====
  $('ytGo').onclick = () => {
    const m = $('ytUrl').value.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/);
    if (!m) return say('الرابط مو صحيح');
    if (location.pathname.includes('control') && window.rawiSend) {
      window.rawiSend({type:'youtube', videoId:m[1]});
      say('تم إرسال رابط يوتيوب لشاشة العرض');
      return;
    }
    stop();
    const f=document.createElement('iframe');
    f.style.cssText='width:100%;aspect-ratio:16/9;border:0';
    f.allow='autoplay; encrypted-media; fullscreen; picture-in-picture';
    f.allowFullscreen=true;
    f.src=`https://www.youtube.com/embed/${m[1]}?enablejsapi=1&autoplay=1&playsinline=1&origin=${encodeURIComponent(location.origin)}`;
    $('ytBox').replaceChildren(f);
    say('شغّل الفيديو وراوي يبدي وياه');
  };
  addEventListener('message', e => {
    if (!/youtube\.com$/.test(e.origin)) return;
    let d; try { d=JSON.parse(e.data); } catch(x) { return; }
    if (d.event === 'onError') { stop(); return say({2:'رابط الفيديو غير صالح',5:'المشغل ما قدر يشغل الفيديو',100:'الفيديو محذوف أو خاص',101:'صاحب الفيديو مانع التضمين',150:'صاحب الفيديو مانع التضمين'}[d.info] || 'خطأ في يوتيوب'); }
    const st = d.info && d.info.playerState;
    if (st === 1 && (!play || play.kind !== 'yt')) { stop(); play={kind:'yt', time:0}; }
    else if ((st === 0 || st === 2) && play && play.kind === 'yt') stop();
  });
  // ===== تصدير سريع بدون انتظار التشغيل =====
  async function fastExport(w,h,name) {
    if (!window.VideoEncoder || !window.Mp4Muxer) { alert('هذا المتصفح ما يدعم التصدير السريع، راح يسجل بالوقت الحقيقي. استخدم Chrome محدّث.'); return record(w,h,name); }
    if (key === 'streamer' && gameSource()) return record(w,h,name);
    if (!$('hd').checked) { w = w*2/3; h = h*2/3; }
    const started = Date.now();
    if (!window.VideoEncoder || !window.AudioEncoder || !window.Mp4Muxer) { say('التصدير السريع غير مدعوم، نسجّل بالوقت الحقيقي'); return record(w,h,name); }
    let enc, a, cancel = false;
    const avc = await VideoEncoder.isConfigSupported({codec:'avc1.640028', width:w, height:h, bitrate:6e6, framerate:24}).catch(() => null);
    if (!avc || !avc.supported) { say('ترميز MP4 غير مدعوم، نسجّل بالوقت الحقيقي'); return record(w,h,name); }
    const useAudio = tab !== 't-script' || fromEl;
    if (useAudio && !fileReady) return say('اختر مقطع أو ولّد الصوت أولاً.');
    const text=$('script').value.trim();
    if (!useAudio && !text) return say('اكتب سكربت أولاً.');
    stop(); let failed=null; recButtons(true); $('recStop').onclick = () => cancel = true;
    try {
      let buf=null; if (useAudio) buf = await audio().decodeAudioData(await (await fetch(media.src)).arrayBuffer());
      const line = useAudio ? null : timeline(text), dur = buf ? buf.duration : line.duration, fps=24;
      const sr = buf ? buf.sampleRate : 48000, hasAudio = !!buf || vol() > 0;
      let aCodec=null;
      if (hasAudio) for (const [c,m] of [['mp4a.40.2','aac'],['opus','opus']]) if (window.AudioEncoder && (await AudioEncoder.isConfigSupported({codec:c,sampleRate:sr,numberOfChannels:1,bitrate:128000})).supported) { aCodec=[c,m]; break; }
      if (hasAudio && !aCodec) throw new Error('الصوت غير مدعوم');
      const muxer = new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(), fastStart:false, video:{codec:'avc',width:w,height:h}, ...(hasAudio?{audio:{codec:aCodec[1],sampleRate:sr,numberOfChannels:1}}:{})});
      enc = new VideoEncoder({output:(c,m)=>muxer.addVideoChunk(c,m), error:e=>failed=e});
      const cfg={codec:'avc1.640028', width:w, height:h, bitrate:$('hd').checked?6e6:3e6, framerate:fps}; const hw={...cfg, hardwareAcceleration:'prefer-hardware'};
      enc.configure((await VideoEncoder.isConfigSupported(hw)).supported ? hw : cfg);
      rec = {recorder:{state:'inactive'}}; canvas.width=w; canvas.height=h;
      const pcm = buf && buf.getChannelData(0);
      if (buf && buf.numberOfChannels > 1) { const r = buf.getChannelData(1); for (let i=0;i<pcm.length;i++) pcm[i] = (pcm[i]+r[i])/2; }
      play = buf ? {kind:'audio'} : {kind:'text', line}; nextBeat=0; let quiet=1;
      for (let i=0, n=Math.ceil(dur*fps); i<n && !failed; i++) {
        if (cancel) throw new Error('ألغيت التصدير');
        const t=i/fps; let lip=null;
        if (buf) {
          const from=Math.floor(t*buf.sampleRate), seg=pcm.subarray(from, from+1024); let sq=0, z=0;
          for (let j=0;j<seg.length;j++) { sq+=seg[j]*seg[j]; if (j && (seg[j]>0)!==(seg[j-1]>0)) z++; }
          const level=Math.min(1, Math.max(0, (Math.sqrt(sq/(seg.length||1))-.012)*7)), hz=z*buf.sampleRate/2048;
          if (level<.05) quiet+=1/fps; else { if (quiet>.25) nextBeat=0; quiet=0; }
          perform(t); lip={v:[level, hz>2600?1.3:hz<900?.75:1, hz<900?.8:0, hz>2600?.7:0], energy:level};
        } else lip = lipNow(1/fps);
        draw(rawi.update(1/fps, lip), t); compose();
        const frame=new VideoFrame(canvas, {timestamp:Math.round(t*1e6), duration:Math.round(1e6/fps)});
        enc.encode(frame, {keyFrame:i%60===0}); frame.close();
        while (enc.encodeQueueSize>8 && !failed) await new Promise(r=>setTimeout(r,5));
        if (i%15===0) { say(`يجهّز الفيديو ${Math.round(i/n*100)}%`); await new Promise(r=>setTimeout(r)); }
      }
      await enc.flush(); enc.close();
      if (hasAudio) {
        const out = pcm ? pcm.slice() : new Float32Array(Math.ceil(dur*sr));
        if (vol() > 0) { const bg = makeLoop(key, sr); let env = 0, duck = 1;
          for (let i=0;i<out.length;i++) { env = Math.max(Math.abs(out[i]), env*.9999); out[i] = Math.max(-1, Math.min(1, out[i] + bg[i%bg.length]*vol()*(duck += ((env > .02 ? 0 : 1)-duck)*.0004)*Math.min(1, (out.length-i)/sr))); } }
        a=new AudioEncoder({output:(c,m)=>muxer.addAudioChunk(c,m), error:e=>failed=e});
        a.configure({codec:aCodec[0], sampleRate:sr, numberOfChannels:1, bitrate:128000});
        for (let o=0;o<out.length;o+=4096) { const d=out.slice(o,o+4096); const ad=new AudioData({format:'f32-planar', sampleRate:sr, numberOfFrames:d.length, numberOfChannels:1, timestamp:Math.round(o/sr*1e6), data:d}); a.encode(ad); ad.close(); }
        await a.flush(); a.close();
      }
      if (failed) throw failed;
      muxer.finalize();
      saved={data:new Blob([muxer.target.buffer],{type:'video/mp4'}), filename:`rawi-${name}.mp4`};
      $('save').hidden=false; await $('save').onclick(); say(`الفيديو جاهز خلال ${Math.round((Date.now()-started)/1000)} ثانية`);
    } catch(e) { say('ما اكتمل التصدير: '+e.message); }
    finally { for (const c of [enc, a]) if (c && c.state !== 'closed') c.close(); $('recStop').onclick = () => { stopRec(); stop('', true); }; }
    play=null; rec=null; recButtons(false); setFrame(mode); resize(); rawi.emergencyStop();
  }

  // ===== البث بملء الشاشة =====
  let taps = [], wake = null;
  function setLive(on) {
    document.documentElement.classList.toggle('live', on);
    document.body.classList.toggle('live', on); document.body.classList.remove('menu');
    if (on) {
      const r = document.documentElement.requestFullscreen; if (r) r.call(document.documentElement).catch(() => {});
      if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => wake = w).catch(() => {});
    } else {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      if (wake) wake.release().catch(() => {}); wake = null;
    }
  }
  $('live').onclick = () => setLive(true);
  $('exit').onclick = () => setLive(false);
  stage.addEventListener('pointerup', () => {
    if (!document.body.classList.contains('live')) return;
    const now = performance.now(); taps = taps.filter(t => now - t < 800).concat(now);
    if (taps.length >= 3) { taps = []; document.body.classList.toggle('menu'); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setLive(false); });

  // ===== الأزرار =====
  const chips = (id, list, fn) => list.forEach(([k,label]) => {
    const b = document.createElement('button'); b.textContent = label; b.onclick = () => fn(k); $(id).appendChild(b);
  });
  const WITH = {surprised:'surprise',sad:'chest',explaining:'explain_both',laughing:'clap',happy:'open',excited:'open',scared:'cheeks',shy:'cheeks',confused:'shrug',thinking:'think',wink:'wave'};
  chips('emotions', [['idle','محايد'],['happy','فرحان'],['excited','متحمس'],['laughing','يضحك'],['wink','يغمز'],['shy','خجلان'],['surprised','متفاجئ'],['scared','خايف'],['sad','حزين'],['angry','معصب'],['serious','جاد'],['confused','محتار'],['thinking','يفكر'],['sleepy','نعسان'],['listening','يستمع'],['explaining','يشرح'],['proud','فخور'],['worried','قلقان'],['amazed','منبهر'],['curious','فضولي'],['dreamy','حالم'],['determined','مصمم'],['smirk','ابتسامة خبيثة'],['cry','يبچي'],['disgust','مشمئز'],['bored','ضوجان'],['hopeful','متفائل'],['warm','حنون']],
    k => rawi.cue({emotion:k, gesture:WITH[k], head: k === 'thinking' ? 'think' : k === 'listening' || k === 'confused' ? 'tilt' : k === 'angry' ? 'forward' : 'none'}));
  chips('gestures', [['rest','راحة'],['wave','تلويح'],['clap','تصفيق'],['shrug','ما أدري'],['cheeks','إيدين على الخد'],['explain_one','شرح بيد'],['explain_both','شرح باليدين'],['point','تأشير'],['open','كف مفتوح'],['count','عدّ'],['show','عرض'],['surprise','دهشة'],['thumb','إبهام'],['fist','قبضة'],['halt','قف'],['big','شي كبير'],['small','شي صغير'],['heart','من القلب'],['hush','هسس'],['temple','فكّر بيها'],['peace','اثنين'],['up','انتباه'],['offer','تفضل'],['chin','تأمل']],
    k => rawi.cue({emotion:'explaining', gesture:k}));
  function setFrame(v) {
    mode = v; stage.style.aspectRatio = v;
    stage.style.width = v === '9/16' ? 'min(100%, 38vh)' : v === '1/1' ? 'min(100%, 60vh)' : '100%';
    if (location.pathname.includes('control') && window.rawiSend) window.rawiSend({type:'mode',v});
  }
  chips('frames', [['16/9','أفقي 16:9'],['9/16','عمودي 9:16'],['1/1','مربع']], setFrame);
  chips('studios', Object.entries(STUDIOS).map(([k,v]) => [k,v.name]), setStudio);
  [...$('studios').children].forEach((b,i) => b.dataset.k = Object.keys(STUDIOS)[i]);
  setStudio('stories');

  // ===== استوديو الستريمر =====
  const game = document.createElement('video'); game.loop = game.playsInline = true;
  let gameGain = null, camBuf = document.createElement('canvas');
  const hue = (t,o=0) => `hsl(${(t*40+o)%360},90%,60%)`;
  const E0 = window.RawiEffects, bar = (c,x,y,w,h,f) => { c.fillStyle=f; c.fillRect(x,y,w,h); };
  function sBack(c,t) { c.save(); c.globalCompositeOperation='lighter';
    for (let i=0;i<22;i++) bar(c,135+i*49,68,46,5,`hsla(${(t*50+i*16)%360},90%,55%,.55)`);
    [[198,245],[932,300]].forEach(([x,y],i)=>bar(c,x,y,195,7,hue(t,i*120)));
    c.globalAlpha=.12+.08*Math.sin(t*3); bar(c,1022,170,92,66,'#ff3050'); c.restore(); }
  function sDesk(c,t) { bar(c,150,598,980,122,'#4a3426'); bar(c,150,598,980,6,hue(t)); bar(c,370,610,540,88,'#15161d');
    for (let r=0;r<4;r++) for (let i=0;i<10;i++) bar(c,486+i*18+r*3,622+r*15,14,11,hue(t,i*25+r*40));
    c.fillStyle='#222531'; c.beginPath(); c.ellipse(722,643,22,30,0,0,7); c.fill(); bar(c,720,619,4,20,hue(t,180)); }
  function sTop(c,t,st) { const x=studio.cx+st.head.dx*.82, y=studio.desk-208+st.head.dy*.82; c.lineCap='round';
    c.strokeStyle='#14151c'; c.lineWidth=18; c.beginPath(); c.arc(x,y,103,Math.PI*1.08,Math.PI*1.92); c.stroke();
    [-1,1].forEach(s=>{ c.fillStyle='#14151c'; c.beginPath(); c.ellipse(x+s*102,y,21,38,0,0,7); c.fill(); c.strokeStyle=hue(t,s*60); c.lineWidth=5; c.beginPath(); c.ellipse(x+s*104,y,11,25,0,0,7); c.stroke(); });
    c.strokeStyle='#14151c'; c.lineWidth=7; c.beginPath(); c.moveTo(x+100,y+26); c.quadraticCurveTo(x+96,y+80,x+42,y+66); c.stroke();
    c.fillStyle='#14151c'; c.beginPath(); c.ellipse(x+36,y+65,15,11,0,0,7); c.fill(); bar(c,x+46,y+60,4,10,hue(t,200)); }
  window.RawiEffects = {
    back:(k,c,st,t)=>k==='streamer'?sBack(c,t):E0.back(k,c,st,t),
    desk:(k,c,st,t)=>k==='streamer'?sDesk(c,t):E0.desk(k,c,st,t),
    top:(k,c,t,st)=>k==='streamer'?sTop(c,t,st):E0.top(k,c,t) };
  const gameSource = () => game.src && game.readyState > 1 ? game : media.videoWidth && media.readyState > 1 ? media : null;
  function compose() {
    const v = key === 'streamer' && gameSource(), W = canvas.width, H = canvas.height;
    if (v) {
      const z = Math.min(W/1280,H/720), ox=(W-1280*z)/2, oy=(H-720*z)/2, tall = H > W;
      camBuf.width=480; camBuf.height=360; camBuf.getContext('2d').drawImage(canvas, ox+400*z, oy+240*z, 480*z, 360*z, 0,0,480,360);
      g.setTransform(1,0,0,1,0,0); bar(g,0,0,W,H,'#000');
      const vy = tall ? H*.42 : 0, vh = H - vy, s = Math.min(W/v.videoWidth, vh/v.videoHeight), w=v.videoWidth*s, h=v.videoHeight*s;
      g.drawImage(v, (W-w)/2, vy+(vh-h)/2, w, h);
      const size = $('camSize').value/100, cw = tall ? W*Math.min(1,size*2.6) : W*size, ch = cw*.75, pos = $('camPos').value;
      const fit = tall ? Math.min(1, H*.42/ch) : 1, fw=cw*fit, fh=ch*fit;
      const x = tall ? (W-fw)/2 : pos.includes('r') ? W-fw-16 : 16, y = tall ? (H*.42-fh)/2 : pos.includes('b') ? H-fh-16 : 16;
      g.drawImage(camBuf,x,y,fw,fh); g.strokeStyle=hue(performance.now()/1000); g.lineWidth=Math.max(3,W/320); g.strokeRect(x,y,fw,fh);
    }
    drawDonation();
  }
  // ===== الدونيشن =====
  const THEME = {stories:['#4a2c17','#ffd27a','📖'], adventure:['#5b4522','#f4e3b2','🧭'], horror:['#140608','#ff3b47','💀'], knowledge:['#10253f','#6fe0ff','💡'], streamer:['#24104a','#c77dff','🎮']};
  let dono = null; const donoQ = [];
  function drawDonation() {
    if (!dono) return;
    const W=canvas.width, H=canvas.height, [bg,fg,icon]=THEME[key], u=Math.min(W,H*1.2)/1000, w=640*u, x=(W-w)/2, y=24*u;
    g.save(); g.setTransform(1,0,0,1,0,0); g.direction='rtl'; g.textAlign='center';
    bar(g,x,y,w,150*u,bg); g.strokeStyle=fg; g.lineWidth=6*u; g.strokeRect(x,y,w,150*u);
    g.fillStyle=fg; g.font=`700 ${40*u}px Tajawal,system-ui`; g.fillText(`${icon} ${dono.name} دعمنا ${icon}`, W/2, y+58*u, w-30*u);
    g.fillStyle='#fff'; g.font=`400 ${30*u}px Tajawal,system-ui`; g.fillText(dono.msg||'', W/2, y+115*u, w-30*u); g.restore();
  }
  async function voiceOf(text) {
    const k = window.rawiKey; if (!k) return null;
    try { const r = await fetch('/api/tts', {method:'POST', headers:{'x-key':k,'Content-Type':'application/json'}, body:JSON.stringify({text})}); return r.ok ? (await r.json()).url : null; } catch(e) { return null; }
  }
  async function donate(d) {
    if (dono) return donoQ.push(d);
    dono = d; const saved = play, wasPaused = paused;
    if (saved && saved.kind === 'audio') media.pause(); if (synth) synth.pause();
    const text = `${d.name} دعمنا! ${d.msg||''}. ${d.reply||'شكراً من كل گلبي'}`;
    const done = () => { dono = null; play = saved; paused = wasPaused; rawi.cue({});
      if (saved && !wasPaused) { if (saved.kind === 'audio') media.play(); if (saved.kind === 'tts') synth.resume(); }
      if (donoQ.length) donate(donoQ.shift()); };
    rawi.cue({emotion:'excited', gesture:'clap', head:'nod'});
    try {
      await audio().resume(); const url = await voiceOf(text); if (!url) throw 0;
      const src = ctx.createBufferSource(); src.buffer = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
      src.connect(an); paused = false; play = {kind:'audio', quiet:0, time:0}; src.onended = done; src.start();
    } catch(e) { paused = false; play = {kind:'yt', time:0}; setTimeout(done, Math.max(3500, text.length*85)); }
  }
  // ===== قائمة التشغيل (تعيد من البداية) =====
  let queue = [], qi = -1;
  async function playItem() {
    if (qi < 0 || !queue.length) return;
    const it = queue[qi];
    if (dono) return setTimeout(playItem, 1000);
    if (it.text && !it.url) it.url = await voiceOf(it.text);
    if (it.url) { stop(); media.src = it.url; fileReady = true; await playFile(); }
    else { $('script').value = it.text; speakScript(false); }
  }
  function nextItem() { if (qi < 0 || !queue.length) return; qi = (qi+1) % queue.length; playItem(); }
  const showQ = () => $('qInfo').textContent = `القائمة: ${queue.filter(i=>i.text).length}/5 سكربت، ${queue.filter(i=>!i.text).length}/10 ملف`;
  function addItem(it) { const max = it.text ? 5 : 10; if (queue.filter(i=>!!i.text===!!it.text).length >= max) return say('القائمة وصلت الحد'); queue.push(it); showQ(); }
  const startQueue = () => { if (!queue.length) return say('القائمة فارغة'); qi = 0; playItem(); };
  const ui = document.createElement('div'); ui.className='pane';
  ui.innerHTML = `<h2>قائمة التشغيل</h2><p class="note" id="qInfo"></p><div class="row"><button id="qText">أضف السكربت</button><label class="file">أضف ملفات<input id="qFiles" type="file" multiple accept="audio/*,video/*"></label><button id="qPlay" class="main">شغّل بالتكرار</button><button id="qClear">امسح</button></div>
  <h2>الدونيشن</h2><input id="dName" placeholder="اسم الشخص"><input id="dMsg" placeholder="رسالته"><input id="dReply" placeholder="رد راوي"><button id="dGo" class="main">أرسل الدونيشن</button>
  <h2>الستريمر</h2><label class="file">فيديو اللعب (الصوت من سكربت أو ملف)<input id="gameFile" type="file" accept="video/*"></label><label>حجم الكاميرا <input id="camSize" type="range" min="15" max="45" value="26"></label>
  <select id="camPos"><option value="tl">فوق يسار</option><option value="tr">فوق يمين</option><option value="bl">تحت يسار</option><option value="br">تحت يمين</option></select>`;
  $('panel').appendChild(ui); showQ();
  const remote = location.pathname.includes('control'), tx = m => window.rawiSend && window.rawiSend(m);
  $('qText').onclick = () => { const t=$('script').value.trim(); if (t) { addItem({text:t}); $('script').value=''; } };
  $('qFiles').onchange = async e => { for (const f of e.target.files) {
      let url = URL.createObjectURL(f);
      if (remote) { say('ديرفع '+f.name); const r = await fetch('/api/upload?name='+encodeURIComponent(f.name), {method:'POST', headers:{'x-key':window.rawiKey}, body:f}); if (!r.ok) { say('ما انرفع '+f.name); continue; } url = (await r.json()).url; }
      addItem({url}); } };
  $('qPlay').onclick = () => remote ? tx({type:'queue', items:queue}) : startQueue();
  $('qClear').onclick = () => { queue=[]; qi=-1; showQ(); if (remote) tx({type:'stop'}); };
  $('halt').addEventListener('click', () => qi = -1);
  $('dGo').onclick = () => { const d={name:$('dName').value.trim(), msg:$('dMsg').value.trim(), reply:$('dReply').value.trim()}; if (!d.name) return say('اكتب الاسم'); remote ? tx({type:'donate', d}) : donate(d); };
  $('gameFile').onchange = e => { const f=e.target.files[0]; if (!f) return; setStudio('streamer'); audio().resume();
    if (!gameGain) { gameGain = ctx.createGain(); ctx.createMediaElementSource(game).connect(gameGain); gameGain.connect(ctx.destination); gameGain.connect(tap); }
    game.src = URL.createObjectURL(f); game.play(); };
  setInterval(() => { if (gameGain) gameGain.gain.setTargetAtTime(play && !paused ? .12 : .8, ctx.currentTime, .2); }, 200);
  $('camSize').oninput = $('camPos').onchange = () => remote && tx({type:'cam', size:$('camSize').value, pos:$('camPos').value});
  let last = performance.now();
  (function loop(now) {
    const dt = Math.min(.05, Math.max(0, (now-last)/1000)); last = now;
    draw(rawi.update(dt, lipNow(dt)), now/1000); compose();
    requestAnimationFrame(loop);
  })(last);
  // ===== الربط ويا السيرفر =====
  const role = location.pathname.replace(/\//g,'');
  if (role === 'live' || role === 'control') {
    let key = '';
    if (role === 'live') {
      key = new URLSearchParams(location.search).get('session') || '';
    } else {
      key = (prompt('كلمة السر') || '').trim();
    }
    const H = {'x-key': key}; let ws, lastCue = null, picked = null;
    let devId;
    try { devId = sessionStorage.getItem('rawi-device-id'); } catch(e) {}
    if (!devId) { devId = `${role}-${crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)}`; try { sessionStorage.setItem('rawi-device-id',devId); } catch(e) {} }
    let commandSeq = 0;
    let lastSeenSeq = '';
    let wsConnected = false;
    let reconnectTimer = null;
    const send = m => {
      if (!ws || ws.readyState !== 1) return false;
      m = {...m, seq:m.seq || `${devId}:${++commandSeq}`};
      ws.send(JSON.stringify(m));
      return true;
    };
    const api = async (u, o={}) => { const r = await fetch(u, {...o, headers:{...H, ...o.headers}}); if (!r.ok) throw new Error(r.status); return r.json(); };
    const load = url => { stop(); media.src = url; fileReady = true; };
    window.rawiSend = send; window.rawiKey = key;
    const login = () => fetch('/api/login', {method:'POST', headers:H});
    if (role === 'control') {
      const b = document.createElement('button'); b.textContent = 'إنشاء جلسة عرض';
      b.onclick = async () => {
        try {
          const s = await api('/api/session', {method:'POST'});
          await login();
          const liveUrl = `${location.origin}/live?session=${encodeURIComponent(s.token)}`;
          if (navigator.clipboard) await navigator.clipboard.writeText(liveUrl).catch(() => {});
          prompt('تم نسخ رابط العرض. افتحه على iPhone:', liveUrl);
        } catch(e) { say('تعذر إنشاء الجلسة'); }
      };
      $('autoBtn').parentNode.append(b);
    }
    let youtubePlayer = null, youtubeReady = false, youtubeLoadSeq = 0, pendingYouTubeId = null, pendingYouTubeGeneration = 0;
    let latestMediaSeq = '';
    let actionGeneration = 0;
    function loadYoutubeApi() {
      if (window.YT && window.YT.Player) return Promise.resolve();
      return new Promise((resolve, reject) => {
        window.onYouTubeIframeAPIReady = () => resolve();
        const s = document.createElement('script');
        s.src = 'https://www.youtube.com/iframe_api';
        s.onerror = reject;
        document.head.appendChild(s);
      });
    }
    async function setYouTube(videoId, seq) {
      if (!videoId) return;
      const generation = ++actionGeneration;
      await loadYoutubeApi();
      if (generation !== actionGeneration) return;
      const box = $('ytDisplay');
      box.hidden = false;
      stop('', true);
      youtubeLoadSeq = seq || `${Date.now()}`;
      pendingYouTubeId = videoId;
      pendingYouTubeGeneration = generation;
      if (!youtubePlayer) {
        youtubePlayer = new YT.Player('ytDisplay', {
          width: '100%', height: '100%', videoId,
          playerVars: {playsinline:1, enablejsapi:1, origin:location.origin, autoplay:1, mute:1, rel:0, modestbranding:1, controls:1},
          events: {
            onReady: e => {
              if (pendingYouTubeGeneration !== actionGeneration) return;
              youtubeReady = true;
              if (pendingYouTubeId && e.target.getVideoData().video_id !== pendingYouTubeId) e.target.loadVideoById(pendingYouTubeId);
              e.target.unMute();
              e.target.playVideo();
              e.target.getIframe().allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
              e.target.getIframe().setAttribute('playsinline','1');
              send({type:'status',v:'اليوتيوب شغّال'});
            },
            onStateChange: e => {
              if (e.data === YT.PlayerState.PLAYING) send({type:'status',v:'الفيديو شغّال'});
              if (e.data === YT.PlayerState.PAUSED) send({type:'status',v:'الفيديو متوقف مؤقتاً'});
              if (e.data === YT.PlayerState.ENDED) send({type:'status',v:'خلص الفيديو'});
            },
            onError: e => send({type:'status',v:'خطأ يوتيوب: ' + e.data})
          }
        });
      } else if (youtubeReady) {
        if (generation === actionGeneration) youtubePlayer.loadVideoById({videoId});
      }
    }
    function stopYouTube(invalidate=true) {
      if (invalidate) actionGeneration++;
      if (youtubePlayer && youtubeReady) {
        try { youtubePlayer.stopVideo(); } catch(e) {}
      }
      youtubeLoadSeq = 0;
      pendingYouTubeId = null;
      $('ytDisplay').hidden = true;
    }
    async function playRemoteMedia(url, seq) {
      const generation = ++actionGeneration;
      latestMediaSeq = seq || `${Date.now()}`;
      stopYouTube(false);
      if (!url) return false;
      stop('', true);
      try {
        await audio().resume();
        if (generation !== actionGeneration) return false;
        const r = await fetch(url, {credentials:'include', cache:'no-store'});
        if (!r.ok) throw new Error('media');
        const blob = await r.blob();
        if (generation !== actionGeneration || latestMediaSeq !== (seq || latestMediaSeq)) return false;
        if (media.src && media.src.startsWith('blob:')) URL.revokeObjectURL(media.src);
        media.src = URL.createObjectURL(blob);
        media.preload = 'auto';
        media.playsInline = true;
        fileReady = true;
        media.load();
        await media.play();
        play = {kind:'audio', quiet:1, n:0, cueAt:0, time:0};
        send({type:'status',v:'الصوت والمقطع شغالان'});
        return true;
      } catch(e) {
        send({type:'status',v:'تعذر تشغيل المقطع على iPhone'});
        return false;
      }
    }
    function speakRemoteText(text) {
      const generation = ++actionGeneration;
      stopYouTube(false);
      if (generation !== actionGeneration) return;
      stop('', true);
      const t = String(text || '').trim();
      if (!t || !window.speechSynthesis) {
        send({type:'status',v:'تعذر تشغيل النص'});
        return;
      }
      const u = new SpeechSynthesisUtterance(t);
      u.lang = 'ar-SA';
      const voice = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith('ar'));
      if (voice) u.voice = voice;
      play = {kind:'tts', line:timeline(t), time:0};
      u.onend = () => { if (play && play.kind === 'tts') stop('خلص السكربت'); };
      u.onerror = () => { if (play && play.kind === 'tts') stop('تعذر تشغيل النص'); };
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
      send({type:'status',v:'راوي يتحدث'});
    }
    function connect() {
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      ws = new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}/ws`);
      ws.onclose = e => {
        wsConnected = false;
        if (e.code === 4001) { if (role === 'live') say('تم استبدال هذه الشاشة بجهاز عرض آخر'); else say('تم استبدال هذه اللوحة بجهاز تحكم آخر'); return; }
        if (e.code === 1008) { if (role === 'live') $('liveActivateStatus').textContent='رمز الجلسة غير صحيح'; return say('رمز غير صحيح أو انتهت الجلسة'); }
        reconnectTimer = setTimeout(connect, 1200);
      };
      ws.onopen = async () => {
        wsConnected = true;
        lastSeenSeq = '';
        await login();
        ws.send(JSON.stringify({type:'auth', role, key, id:devId}));
        ws.opened = true;
        say(role === 'live' ? 'شاشة العرض متصلة' : 'متصل');
      };
      ws.onmessage = async e => {
        const m = JSON.parse(e.data);
        if (m.seq && m.seq !== 'snapshot' && m.seq === lastSeenSeq) return;
        if (m.seq && m.seq !== 'snapshot') lastSeenSeq = m.seq;
        if (m.type === 'count') { $('peer').textContent = m.n ? 'موبايل البث متصل ✅' : 'موبايل البث مو متصل'; return; }
        if (m.type === 'status') return say('البث: ' + m.v);
        if (role !== 'live') return;
        if (m.type === 'studio' && STUDIOS[m.v]) setStudio(m.v);
        if (m.type === 'cue') rawi.cue(m.v);
        if (m.type === 'stop') { qi = -1; latestMediaSeq='stop'; stopYouTube(); stop('توقف'); send({type:'status',v:'تم الإيقاف'}); }
        if (m.type === 'donate') donate(m.d);
        if (m.type === 'queue') { queue = m.items; showQ(); startQueue(); }
        if (m.type === 'cam') { $('camSize').value = m.size; $('camPos').value = m.pos; }
        if (m.type === 'music') { $('musicOn').checked = m.on; $('musicVol').value = m.v; }
        if (m.type === 'pause') {
          paused = true;
          media.pause();
          if (youtubePlayer && youtubeReady) youtubePlayer.pauseVideo();
          if (window.speechSynthesis) speechSynthesis.pause();
          send({type:'status',v:'توقف مؤقت'});
        }
        if (m.type === 'resume') {
          paused = false;
          if (play && play.kind === 'audio') media.play();
          if (youtubePlayer && youtubeReady) youtubePlayer.playVideo();
          if (window.speechSynthesis) speechSynthesis.resume();
          send({type:'status',v:'استُؤنف التشغيل'});
        }
        if (m.type === 'auto') setAuto(m.on);
        if (m.type === 'mode') setFrame(m.v);
        if (m.type === 'youtube') setYouTube(m.videoId, m.seq);
        if (m.type === 'ttsText') speakRemoteText(m.text);
        if (m.type === 'media') playRemoteMedia(m.url, m.seq);
      };
    }
    setInterval(() => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({type:'ping'})); else if (role === 'live' && wsConnected) connect(); }, 20000);
    if (role === 'live') {
      document.body.classList.add('remote');
      const activation = $('liveActivate');
      const activationButton = $('liveActivateButton');
      activation.hidden = false;
      if (!key) $('liveActivateStatus').textContent = 'افتح رابط الجلسة المنشور من لوحة التحكم';
      activationButton.onclick = async () => {
        if (!key) return;
        activationButton.disabled = true;
        try {
          await audio().resume();
          media.preload = 'auto';
          media.playsInline = true;
          media.load();
          setLive(true);
          await fetch('/api/login',{method:'POST',headers:{'x-key':key}});
          activation.hidden = true;
          connect();
        } catch(e) {
          activationButton.disabled = false;
          $('liveActivateStatus').textContent = 'تعذر تفعيل الصوت؛ اضغط الزر مرة أخرى';
        }
      };
      media.addEventListener('ended', () => send({type:'status', v:'خلص المقطع'}));
    } else {
      const box = document.createElement('div'); box.className = 'pane';
      box.innerHTML = '<h2>التحكم بالبث</h2><p class="note" id="peer">موبايل البث مو متصل</p><div class="row"><button id="up" class="main">ارفع المقطع المختار للبث</button><button id="rp">إيقاف مؤقت</button><button id="rs" class="stop">إيقاف البث</button></div><div id="list" class="pane"></div>';
      $('panel').prepend(box);
      const refresh = async () => {
        $('list').replaceChildren(...(await api('/api/files')).map(f => {
          const d = document.createElement('div'); d.className = 'row';
          const btn = (t, fn) => { const x = document.createElement('button'); x.textContent = t; x.onclick = fn; d.appendChild(x); };
          btn('▶ للبث', () => { pickedRemoteUrl=f.url; send({type:'media', url:f.url}); });
          btn('للتصدير', () => { load(f.url); tab = 't-audio'; fromEl = false; document.querySelector('[data-tab=t-audio]').click(); say('اختاريته، هسه اضغط تسجيل'); });
          btn('حذف', async () => { if (confirm('تحذف المقطع؟')) { await api('/api/files/'+encodeURIComponent(f.id), {method:'DELETE'}); refresh(); } });
          d.append(f.name); return d;
        }));
      };
      ['file','file2'].forEach(id => $(id).addEventListener('change', e => picked = e.target.files[0] || picked, true));
      $('up').onclick = async () => {
        if (!picked) return say('اختار ملف من "مقطع صوتي" أولاً');
        say('ديرفع…'); try { const f=await api('/api/upload?name='+encodeURIComponent(picked.name), {method:'POST', body:picked}); pickedRemoteUrl=f.url; say('انرفع'); refresh(); } catch(e) { say('ما انرفع: '+e.message); }
      };
      $('rp').onclick = () => send({type:'pause'}); $('rs').onclick = () => send({type:'stop'});
      $('elKey').hidden = $('elVoice').hidden = true;
      $('elGo').onclick = async () => {
        say('ديولّد الصوت…');
        try { const f = await api('/api/tts', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text:$('script').value})});
          pickedRemoteUrl = f.url;
          send({type:'media',url:f.url});
          fromEl = true; refresh(); say('تم إرسال صوت ElevenLabs لشاشة العرض'); }
        catch(e) { say('ما تولّد الصوت: '+e.message); }
      };
      const orig = rawi.cue.bind(rawi); rawi.cue = c => { lastCue = c; orig(c); };
      document.querySelectorAll('#emotions button, #gestures button').forEach(b => b.addEventListener('click', () => send({type:'cue', v:lastCue})));
      document.querySelectorAll('#studios button').forEach(b => b.addEventListener('click', () => send({type:'studio', v:b.dataset.k})));
      refresh().catch(() => say('كلمة السر غلط')); connect();
    }
  }
  // ===== موسيقى خلفية مولّدة (لوب 32 ثانية بلا فاصل) =====
  // لكل استوديو: أربع نغمات أساس، مقام الكورد، نبضات اللحن، قوة اللحن، طول رنّته
  const TUNES = {stories:[[60,57,53,55],[[0,4,7],[0,3,7],[0,4,7],[0,4,7]],8,.22,1.6],
    adventure:[[50,57,59,55],[[0,4,7],[0,4,7],[0,3,7],[0,4,7]],16,.2,.8],
    streamer:[[57,53,48,55],[[0,3,7],[0,4,7],[0,4,7],[0,4,7]],32,.07,.2], horror:[[45,46,45,44],[[0,3,7],[0,3,6],[0,3,7],[0,3,6]],4,.12,3],
    knowledge:[[53,55,52,57],[[0,4,7],[0,4,7],[0,3,7],[0,3,7]],16,.13,.7]};
  const loops = {};
  function makeLoop(k, sr) {
    if (loops[k+sr]) return loops[k+sr];
    const [roots,chords,steps,lead,ring] = TUNES[k], N = sr*32, out = new Float32Array(N);
    const tone = (midi, at, dur, vol, attack) => { const w = 2*Math.PI*440*Math.pow(2,(midi-69)/12)/sr, from = Math.floor(at*sr), n = Math.floor(dur*sr);
      for (let i=0;i<n;i++) { const s = i/sr, env = Math.min(1, s/attack) * Math.min(1, (dur-s)/(dur*.6)); out[(from+i)%N] += (k==='streamer' ? Math.sign(Math.sin(w*i))*.5 : k==='adventure' ? Math.asin(Math.sin(w*i))*.64 : Math.sin(w*i))*env*vol; } };
    roots.forEach((r,c) => {
      chords[c].forEach(iv => tone(r+iv, c*8, 9.5, .13, 2));
      tone(r-12, c*8, 9, .16, 1);
      for (let i=0;i<steps;i++) tone(r+12+chords[c][[0,1,2,1][(i+c)%4]], c*8+i*8/steps, ring, lead, .02);
    });
    const beat = {streamer:.5, adventure:1, horror:2}[k];
    if (beat) for (let at=0; at<32; at+=beat) for (const off of k==='horror' ? [0,.35] : [0]) { const from = Math.floor((at+off)*sr); for (let i=0;i<sr*.2;i++) { const x=i/sr; out[(from+i)%N] += Math.sin(2*Math.PI*(90*x-140*x*x))*Math.exp(-18*x)*.28; } }
    return loops[k+sr] = out;
  }
  let music = null;
  const vol = () => $('musicOn').checked ? $('musicVol').value/100 : 0;
  function musicTick() {
    if (!ctx) return;
    const on = vol() > 0 && !(rec && rec.recorder.state === 'inactive');
    if (music && (!on || music.key !== key)) { music.src.stop(); music = null; }
    if (on && !music) {
      const data = makeLoop(key, ctx.sampleRate), b = ctx.createBuffer(1, data.length, ctx.sampleRate); b.getChannelData(0).set(data);
      const src = ctx.createBufferSource(), gain = ctx.createGain(); src.buffer = b; src.loop = true; gain.gain.value = 0;
      src.connect(gain); gain.connect(ctx.destination); gain.connect(tap); src.start(); music = {key, src, gain};
    }
    if (music) music.gain.gain.setTargetAtTime((play && !paused ? 0 : vol()), ctx.currentTime, .12);
  }
  setInterval(musicTick, 200);
  addEventListener('pointerdown', () => { if (vol()) audio().resume(); });
  $('musicOn').onchange = $('musicVol').oninput = () => { if (vol()) audio().resume(); if (location.pathname.includes('control') && window.rawiSend) window.rawiSend({type:'music', on:$('musicOn').checked, v:$('musicVol').value}); };
  say('جاهز');
})();
