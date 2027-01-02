/* =============================================================
   A Little World Made Just For You
   Everything you might want to change lives in CONFIG below.
   ============================================================= */

const CATALOGUE_HOVER = new URLSearchParams(location.search).get('catalogue-preview') === 'hover';
const CONFIG = {
  herName: 'Maya',
  fromName: 'Rohan',

  // Background music: an mp3 kept next to index.html (in the same GitHub folder).
  // It fades in slowly, fades out before it ends, then starts again.
  // Set it to '' to use the built-in Happy Birthday music box instead.
  musicFile: '',
  musicVolume: 0.5,     // 0 to 1. Keep it gentle.
  musicFadeIn: 6,       // seconds
  musicFadeOut: 7,      // seconds

  // The front door. Before this moment the site shows a countdown instead.
  // Written with the India time offset, so it opens at the same moment wherever she is.
  opensAt: '2027-01-01T00:00:00+05:30',
  // The password that opens it on the day (for Rohan to share). This is a fingerprint of it, not the password itself.
  passwordHash: '',
  passwordHashShort: '',
  // Set to false to switch the front door off entirely.
  gateEnabled: false,
  // For testing before the day: open index.html?rehearsal=1 to get the password screen early. Set to '' to remove this.
  rehearsalParam: '',

  // Optional "Reply" button on the last screen (opens WhatsApp).
  // Country code + number, digits only, e.g. '919876543210'. Leave empty to hide the button.
  replyWhatsApp: '916370388502',
  replyMessage: 'I loved my little world ❤️',

  letter: {
    greeting: 'My dearest Maya,',
    paragraphs: [
      'Happy birthday, my love. I tried to write this so many times, and every time the words felt too small for what you mean to me. So I built you a little world instead, soft and glowing, a bit like how life feels with you in it.',
      'Before you, my days were just days. Now they have a favourite part, and it is always you. Your voice at the end of a long day, the way your smile can turn any mood around, the way you make the most ordinary moments feel like something worth keeping.',
      'Thank you for your patience on my difficult days, for the kindness you give so freely, and for choosing me, again and again. I don’t say it enough, but I notice everything, and I am grateful for every little bit of you.',
      'Today is all about you. I hope this year brings you everything you have been wishing for, and I hope I get to stand right beside you for all of it: the big dreams, the lazy Sundays, and everything in between.',
    ],
    lastLine: 'Thank you for being born. Thank you for being mine.',
    closing: 'Forever yours,',
    signature: 'Rohan',
  },

  // A shayari for her. Shown under the letter and on the last screen.
  shayari: {
    lines: [
      'तुम चाय से नशीली,',
      'मैं तुम्हारे नशे में डूबा।',
      'मैंने कोई मौसम ना देखा,',
      'बस चाय की तरह तुम्हें चाहा।',
    ],
    roman: [
      'Tum chai se nashili,',
      'main tumhare nashe mein dooba.',
      'Maine koi mausam na dekha,',
      'bas chai ki tarah tumhe chaha.',
    ],
  },

  reasons: [
    'Your smile can turn my worst day around in seconds.',
    'You care for people with your whole heart.',
    'You make ordinary moments feel like memories.',
    'Your laugh is my favourite sound in the world.',
    'You believe in me, even when I forget to.',
    'You’re stronger than you know, and softer than you show.',
    'With you, I never have to pretend.',
    'You’re beautiful, and your heart is even more so.',
    'Talking to you feels like coming home.',
    'You’re you. Nothing in this world beats that.',
  ],

  wishes: [
    'May this year be gentle with you and generous with joy.',
    'I wish you slow mornings, warm coffee and no alarms.',
    'May every dream you whisper this year find its way to you.',
    'I wish you laughter so loud your cheeks hurt.',
    'May you always see yourself the way I see you.',
    'I wish you adventures, big and small, with me beside you for all of them.',
    'May your heart stay this soft and this brave.',
    'And I wish you cake. A lot of cake.',
  ],
};

/* ============================================================= */

(() => {
  'use strict';

  /* ---------- Helpers ---------- */

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  const TAU = Math.PI * 2;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const coarsePointer = window.matchMedia('(pointer: coarse)').matches;

  const HEART_D = 'M12 20.6C12 20.6 3 14.7 3 8.7 3 6 5.1 4 7.6 4c1.8 0 3.4 1 4.4 2.6C13 5 14.6 4 16.4 4 18.9 4 21 6 21 8.7c0 6-9 11.9-9 11.9z';
  const SPARK_D = 'M12 0C12.9 7.4 16.6 11.1 24 12 16.6 12.9 12.9 16.6 12 24 11.1 16.6 7.4 12.9 0 12 7.4 11.1 11.1 7.4 12 0Z';
  const HEART = new Path2D(HEART_D);
  const SPARK = new Path2D(SPARK_D);

  function centerOf(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  // Where an interaction came from: the pointer, or the element's centre for keyboard use.
  function originOf(e, el) {
    if (e && e.detail > 0 && typeof e.clientX === 'number' && (e.clientX || e.clientY)) return { x: e.clientX, y: e.clientY };
    return centerOf(el);
  }

  $$('[data-her]').forEach(el => { el.textContent = CONFIG.herName; });
  $$('[data-him]').forEach(el => { el.textContent = CONFIG.fromName; });

  const toastEl = $('#toast');
  let toastTimer = 0;
  function toast(msg, ms = 3000) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), ms);
  }

  /* =============================================================
     Sound: Happy Birthday on a music box, arranged in code
     ============================================================= */

  const Sound = (() => {
    let ctx = null, master, music, sfxBus, noiseBuf, bus = null;
    let timer = 0, loopStart = 0, loopN = 0, muted = CATALOGUE_HOVER, fileAudio = null, grand = false, started = false, lastBoom = 0, lastKey = 0;
    const BPM = 84, BEAT = 60 / BPM, LOOP = 24 * BEAT;
    const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

    // Happy Birthday (traditional, public domain) in C, 3/4. [beat, midi, length in beats]
    // The loop starts on "birth"; the "Hap-py" pickup closes the previous loop.
    const MEL = [
      [0, 69, 1], [1, 67, 1], [2, 72, 1],
      [3, 71, 2], [5, 67, .75], [5.75, 67, .25],
      [6, 69, 1], [7, 67, 1], [8, 74, 1],
      [9, 72, 2], [11, 67, .75], [11.75, 67, .25],
      [12, 79, 1], [13, 76, 1], [14, 72, 1],
      [15, 71, 1], [16, 69, 1], [17, 77, .75], [17.75, 77, .25],
      [18, 76, 1], [19, 72, 1], [20, 74, 1],
      [21, 72, 2], [23, 67, .75], [23.75, 67, .25],
    ];
    // One chord per bar (bar 7 turns to G7 on its last beat).
    const BARS = [
      { bass: 48, ch: [60, 64, 67] },
      { bass: 43, ch: [59, 62, 67] },
      { bass: 43, ch: [59, 62, 65] },
      { bass: 48, ch: [60, 64, 67] },
      { bass: 48, ch: [58, 64, 67] },
      { bass: 41, ch: [60, 65, 69] },
      { bass: 43, ch: [60, 64, 67], ch3: [59, 62, 65] },
      { bass: 48, ch: [60, 64, 67] },
    ];
    const SCALE = [0, 2, 4, 5, 7, 9, 11];
    function thirdBelow(m) {
      const pc = ((m % 12) + 12) % 12, d = SCALE.indexOf(pc);
      if (d < 0) return m - 3;
      return m - ((pc - SCALE[(d + 5) % 7] + 12) % 12);
    }

    function impulse(seconds, decay) {
      const rate = ctx.sampleRate, len = Math.floor(rate * seconds);
      const buf = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
      return buf;
    }

    function ensure() {
      if (CATALOGUE_HOVER) return null;
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* not supported */ }
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .3;
      master = ctx.createGain();
      master.gain.value = muted ? 0 : .95;
      master.connect(comp); comp.connect(ctx.destination);
      const verb = ctx.createConvolver();
      verb.buffer = impulse(3.4, 2.8);
      const wet = ctx.createGain(); wet.gain.value = .42;
      verb.connect(wet); wet.connect(master);
      music = ctx.createGain(); music.gain.value = .78;
      music.connect(master); music.connect(verb);
      sfxBus = ctx.createGain(); sfxBus.gain.value = .6;
      sfxBus.connect(master); sfxBus.connect(verb);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
      return ctx;
    }

    // A music-box tine: sine fundamental, a soft octave and a short metallic strike.
    function bell(freq, t, vel, dest, len = 2.2) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(vel, t + .006);
      g.gain.exponentialRampToValueAtTime(.0001, t + len);
      g.connect(dest);
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = freq; o1.connect(g);
      const g2 = ctx.createGain(); g2.gain.setValueAtTime(.3, t); g2.gain.exponentialRampToValueAtTime(.001, t + len * .45); g2.connect(g);
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = freq * 2; o2.connect(g2);
      const g3 = ctx.createGain(); g3.gain.setValueAtTime(.09, t); g3.gain.exponentialRampToValueAtTime(.0001, t + .2); g3.connect(g);
      const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = freq * 5.4; o3.connect(g3);
      for (const o of [o1, o2, o3]) { o.start(t); o.stop(t + len + .05); }
    }
    function soft(freq, t, vel, len, dest) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(vel, t + .03);
      g.gain.exponentialRampToValueAtTime(.0001, t + len);
      g.connect(dest);
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq; o.connect(g);
      o.start(t); o.stop(t + len + .05);
    }
    function pad(notes, t, len, vol, dest) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1000; lp.Q.value = .3;
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + Math.min(1, len * .35));
      g.gain.setValueAtTime(vol, t + len * .8);
      g.gain.linearRampToValueAtTime(.0001, t + len + .8);
      lp.connect(g); g.connect(dest);
      for (const m of notes) {
        for (const cents of [-7, 7]) {
          const o = ctx.createOscillator(); o.type = 'triangle';
          o.frequency.value = mtof(m); o.detune.value = cents;
          o.connect(lp); o.start(t); o.stop(t + len + 1);
        }
      }
    }
    function noise(t, len, vol, opt = {}) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = opt.type || 'bandpass'; f.Q.value = opt.q || .9;
      if (opt.from) { f.frequency.setValueAtTime(opt.from, t); f.frequency.exponentialRampToValueAtTime(opt.to, t + len); }
      else f.frequency.value = opt.freq || 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + len * (opt.attack || .35));
      g.gain.exponentialRampToValueAtTime(.0001, t + len);
      src.connect(f); f.connect(g); g.connect(sfxBus);
      src.start(t, Math.random() * 1.2); src.stop(t + len + .05);
    }

    // Loop A: melody over a waltz. Loop B: the same melody over flowing arpeggios.
    // After the candles: up a fourth, with a harmony line.
    function scheduleLoop(t0, n, dest) {
      const tr = grand ? 5 : 0;
      const arp = n % 2 === 1;
      const mv = grand ? .19 : .155;
      for (const [b, m, d] of MEL) {
        const t = t0 + b * BEAT;
        bell(mtof(m + 12 + tr), t, mv, dest, Math.max(1.7, d * BEAT * 2.4));
        bell(mtof(m + tr), t + .004, .04, dest, 1.5);
        if (grand) bell(mtof(thirdBelow(m) + 12 + tr), t + .008, .065, dest, 1.5);
      }
      BARS.forEach((bar, i) => {
        const tb = t0 + i * 3 * BEAT;
        soft(mtof(bar.bass + tr), tb, .12, 2.3, dest);
        soft(mtof(bar.bass + 12 + tr), tb, .035, 1.4, dest);
        pad(bar.ch.map(x => x + tr), tb, 3 * BEAT, grand ? .02 : .015, dest);
        if (!arp) {
          [1, 2].forEach(bt => {
            const ch = (bt === 2 && bar.ch3) ? bar.ch3 : bar.ch;
            ch.slice(1).forEach(m => bell(mtof(m + tr), tb + bt * BEAT, .028, dest, 1.1));
          });
        } else {
          for (let k = 0; k < 6; k++) {
            const ch = (k >= 4 && bar.ch3) ? bar.ch3 : bar.ch;
            const pat = [ch[0], ch[1], ch[2], ch[1], ch[0] + 12, ch[2]];
            bell(mtof(pat[k] + tr), tb + k * BEAT / 2, k === 0 ? .04 : .03, dest, 1.2);
          }
        }
      });
      [96, 91, 88, 84].forEach((m, k) => bell(mtof(m + tr), t0 + 22.4 * BEAT + k * .08, .02, dest, 1.5));
    }

    function startLoop() {
      if (!ctx) return;
      clearInterval(timer);
      if (bus) {
        const old = bus;
        old.gain.setTargetAtTime(0, ctx.currentTime, .25);
        setTimeout(() => { try { old.disconnect(); } catch (e) { /* already gone */ } }, 3000);
      }
      bus = ctx.createGain();
      bus.connect(music);
      const tr = grand ? 5 : 0;
      const t0 = ctx.currentTime + .3 + BEAT;
      bell(mtof(79 + tr), t0 - BEAT, .16, bus, 1.6);
      bell(mtof(79 + tr), t0 - .25 * BEAT, .16, bus, 1.4);
      loopStart = t0;
      loopN = 0;
      const myBus = bus;
      scheduleLoop(t0, 0, myBus);
      timer = setInterval(() => {
        if (ctx.currentTime > loopStart + LOOP - 1.6) {
          loopStart += LOOP;
          loopN++;
          scheduleLoop(loopStart, loopN, myBus);
        }
      }, 250);
    }

    let fileGain = null, fadingOut = false;
    const curve = (from, to, n = 48) => {
      const c = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = i / (n - 1); c[i] = from + (to - from) * (1 - Math.cos(Math.PI * x)) / 2; }
      return c;
    };
    function startFile() {
      const VOL = clamp(Number(CONFIG.musicVolume) || .5, 0, 1);
      const FI = Math.max(.5, Number(CONFIG.musicFadeIn) || 6), FO = Math.max(.5, Number(CONFIG.musicFadeOut) || 7);
      fileAudio = new Audio(CONFIG.musicFile);
      fileAudio.preload = 'auto';
      fileAudio.loop = false;
      let src;
      try {
        src = ctx.createMediaElementSource(fileAudio);
      } catch (e) { fileAudio = null; startLoop(); return; }
      fileGain = ctx.createGain();
      fileGain.gain.value = 0;
      src.connect(fileGain);
      fileGain.connect(master);
      const fadeIn = () => {
        fadingOut = false;
        const t = ctx.currentTime;
        fileGain.gain.cancelScheduledValues(t);
        fileGain.gain.setValueCurveAtTime(curve(0, VOL), t, FI);
      };
      const fadeOut = sec => {
        fadingOut = true;
        const t = ctx.currentTime;
        fileGain.gain.cancelScheduledValues(t);
        fileGain.gain.setValueCurveAtTime(curve(fileGain.gain.value, 0), t, Math.max(.3, sec));
      };
      fileAudio.addEventListener('playing', fadeIn);
      fileAudio.addEventListener('timeupdate', () => {
        const d = fileAudio.duration;
        if (!d || fadingOut) return;
        const left = d - fileAudio.currentTime;
        if (left <= FO) fadeOut(left - .15);
      });
      fileAudio.addEventListener('ended', () => {
        fileAudio.currentTime = 0;
        fileAudio.play().catch(() => {});
      });
      const fallback = () => { if (fileAudio) { fileAudio.pause(); fileAudio = null; } startLoop(); };
      fileAudio.addEventListener('error', fallback, { once: true });
      const p = fileAudio.play();
      if (p && p.catch) p.catch(fallback);
    }

    function start() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      if (started) return;
      started = true;
      if (CONFIG.musicFile) { startFile(); return; }
      startLoop();
    }

    function setMuted(m) {
      muted = CATALOGUE_HOVER || m;
      if (ctx) {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(muted ? 0 : .95, ctx.currentTime, .08);
      }
    }

    // The candles are out: a glissando, then the song again, brighter.
    function celebrate() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime + .05;
      [72, 76, 79, 84, 88, 91, 96].forEach((m, k) => bell(mtof(m + 5), t + k * .06, .1, sfxBus, 2.2));
      if (fileAudio) return;
      grand = true;
      startLoop();
    }
    function relax() {
      if (!grand) return;
      grand = false;
      if (started && !fileAudio) startLoop();
    }

    function sfx(name) {
      if (!ctx || muted || ctx.state !== 'running') return;
      const t = ctx.currentTime + .01;
      switch (name) {
        case 'chime': [76, 81, 84, 88].forEach((m, i) => bell(mtof(m), t + i * .075, .12, sfxBus, 2.4)); break;
        case 'tink': bell(mtof(pick([84, 86, 88, 91, 93, 96])), t, .075, sfxBus, 1.1); break;
        case 'flip': bell(mtof(pick([79, 81, 84, 86, 88])), t, .085, sfxBus, 1.5); noise(t, .16, .03, { freq: 3200 }); break;
        case 'bloom': bell(mtof(pick([72, 76, 79, 81, 84])), t, .085, sfxBus, 1.8); bell(mtof(pick([88, 91])), t + .09, .04, sfxBus, 1.2); break;
        case 'develop': [84, 88, 91].forEach((m, i) => bell(mtof(m), t + i * .12, .05, sfxBus, 1.8)); break;
        case 'swish': noise(t, .4, .045, { from: 900, to: 3200, attack: .3 }); break;
        case 'key':
          if (t - lastKey < .04) return;
          lastKey = t;
          noise(t, .035, rand(.03, .05), { freq: rand(2400, 4200), q: 1.3, attack: .12 });
          break;
        case 'ding': bell(mtof(96), t, .045, sfxBus, 1.8); break;
        case 'pop': {
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(240, t + .14);
          g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.15, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
          o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + .22);
          break;
        }
        case 'whoosh': noise(t, .9, .04, { from: 500, to: 2400, attack: .45 }); break;
        case 'paper': noise(t, .45, .035, { freq: 4200, q: .6 }); noise(t + .2, .35, .025, { freq: 3600, q: .6 }); break;
        case 'puff': noise(t, .45, .2, { type: 'lowpass', from: 1500, to: 300, attack: .12 }); break;
        case 'launch': noise(t, .7, .016, { from: 700, to: 2400, attack: .6 }); break;
        case 'boom': {
          if (t - lastBoom < .12) return;
          lastBoom = t;
          const o = ctx.createOscillator(), g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + .4);
          g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.11, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .5);
          o.connect(g); g.connect(sfxBus); o.start(t); o.stop(t + .55);
          for (let i = 0; i < 8; i++) noise(t + .08 + i * rand(.03, .07), .05, rand(.008, .018), { type: 'highpass', freq: rand(3000, 6000), attack: .2 });
          break;
        }
        default: break;
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) { ctx.suspend(); if (fileAudio) fileAudio.pause(); }
      else { ctx.resume(); if (fileAudio) fileAudio.play().catch(() => {}); }
    });

    return { start, setMuted, sfx, celebrate, relax, get muted() { return muted; }, context: () => ensure() };
  })();

  /* =============================================================
     Canvas sprites
     ============================================================= */

  function fitCanvas(c, maxDpr) {
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const w = window.innerWidth, h = window.innerHeight;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    return { w, h, dpr };
  }
  function makeSprite(px, draw) {
    const r = 2;
    const c = document.createElement('canvas');
    c.width = c.height = Math.ceil(px * r);
    const g = c.getContext('2d');
    g.scale(r, r);
    draw(g, px);
    return c;
  }
  function glowSprite(core, col) {
    return makeSprite(48, (g, s) => {
      const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, rgba(core, 1));
      gr.addColorStop(.16, rgba(col, .95));
      gr.addColorStop(.42, rgba(col, .3));
      gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, s, s);
    });
  }
  const HEART_SPRITE_RATIO = 64 / 27.9;
  function heartSprite(col, blur) {
    return makeSprite(64, (g, s) => {
      if (blur) { g.shadowColor = rgba(col, .95); g.shadowBlur = blur; }
      g.translate(s / 2, s / 2);
      g.scale(1.55, 1.55);
      g.translate(-12, -12.3);
      g.fillStyle = rgba(col, 1);
      g.fill(HEART);
    });
  }
  function sparkSprite(col) {
    return makeSprite(48, (g, s) => {
      g.shadowColor = rgba(col, 1);
      g.shadowBlur = 14;
      g.translate(s / 2, s / 2);
      g.scale(.78, .78);
      g.translate(-12, -12);
      g.fillStyle = '#FFFFFF';
      g.fill(SPARK);
    });
  }

  /* =============================================================
     Clouds: a pink sky drawn on the GPU.
     Cloud shader adapted from Aceternity UI's CloudShader.
     ============================================================= */

  const Clouds = (() => {
    const canvas = $('#clouds');
    const off = { ok: false, draw() {}, resize() {}, setMood() {}, gust() {} };
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'low-power' });
    } catch (e) { gl = null; }
    const fail = () => { document.documentElement.classList.add('no-webgl'); return off; };
    if (!gl) return fail();

    const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;
    const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform float u_count;
uniform float u_sun;
uniform vec3 u_cloud;
uniform vec3 u_skyTop;
uniform vec3 u_skyBottom;
const mat2 R = mat2(0.80, 0.60, -0.60, 0.80);
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 26737.367); }
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i); float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0)); float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0; float amp = 0.5;
  for (int i = 0; i < 4; i++) { sum += amp * vnoise(p); p = R * p * 2.03 + 19.19; amp *= 0.5; }
  return sum;
}
float billow(vec2 p) {
  float sum = 0.0; float amp = 0.5;
  for (int i = 0; i < 5; i++) { sum += amp * (1.0 - abs(2.0 * vnoise(p) - 1.0)); p = R * p * 2.11 + 13.37; amp *= 0.5; }
  return sum;
}
float cloudDensity(vec2 p, vec2 c, vec2 r, float seed, float t) {
  vec2 q = p - c;
  float ry = q.y > 0.0 ? r.y : r.y * 0.42;
  float env = 1.0 - length(vec2(q.x / r.x, q.y / ry));
  if (env < -0.35) return 0.0;
  vec2 dp = q * (2.4 / r.x) + seed;
  dp += 0.6 * vec2(fbm(dp * 1.4 + t * 0.04), fbm(dp * 1.4 + 7.7 - t * 0.03));
  float detail = billow(dp * 1.6);
  return env + (detail - 0.62) * 0.62;
}
vec3 shadeCloud(vec3 color, vec3 sky, vec2 p, vec2 c, vec2 r, float seed, float t, float dist) {
  float d = cloudDensity(p, c, r, seed, t);
  if (d < 0.02) return color;
  float dUp = cloudDensity(p + vec2(0.0, r.y * 0.55), c, r, seed, t);
  float occl = clamp((dUp - d) * 1.1 + d * 0.55, 0.0, 1.0);
  vec3 lit = u_cloud * 1.04;
  vec3 shadow = mix(u_cloud * 0.66, sky, 0.42);
  vec3 cloudCol = mix(lit, shadow, occl * 0.8);
  float alpha = smoothstep(0.02, 0.38, d);
  float rim = smoothstep(0.02, 0.14, d) * (1.0 - smoothstep(0.14, 0.40, d));
  cloudCol += rim * 0.10;
  cloudCol = mix(cloudCol, sky, dist * 0.35);
  alpha *= mix(1.0, 0.8, dist);
  return mix(color, cloudCol, alpha);
}
vec3 cloudPass(vec3 color, vec3 sky, vec2 p, float aspect, float t, float spd, float phase, float y, vec2 r, float seed, float dist) {
  float cx = mix(-r.x - 0.25, aspect + r.x + 0.25, fract(t * spd + phase));
  float cy = y + sin(t * 0.05 + phase * 6.2831) * 0.012;
  return shadeCloud(color, sky, p, vec2(cx, cy), r, seed, t, dist);
}
void main() {
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(v_uv.x * aspect, v_uv.y);
  float t = u_time;
  vec3 sky = mix(u_skyBottom, u_skyTop, v_uv.y);
  vec3 color = sky;
  color = mix(color, u_skyBottom * 1.06, smoothstep(0.35, 0.0, v_uv.y) * 0.5);
  vec2 sunPos = vec2(aspect * 0.78, 0.92);
  float sunDist = length(p - sunPos);
  color += vec3(1.0, 0.95, 0.86) * exp(-sunDist * sunDist * 5.0) * u_sun;
  float cirrusBand = smoothstep(0.55, 0.8, v_uv.y) * (1.0 - smoothstep(0.9, 1.0, v_uv.y));
  if (cirrusBand > 0.01) {
    float streak = fbm(vec2(p.x * 1.6 - t * 0.006, p.y * 12.0));
    float wisp = smoothstep(0.52, 0.78, streak) * cirrusBand;
    color = mix(color, u_cloud * 0.98, wisp * 0.35);
  }
  if (u_count > 5.5) color = cloudPass(color, sky, p, aspect, t, 0.006, 0.10, 0.84, vec2(0.20, 0.10), 43.7, 1.0);
  if (u_count > 4.5) color = cloudPass(color, sky, p, aspect, t, 0.008, 0.62, 0.73, vec2(0.24, 0.12), 71.3, 0.85);
  if (u_count > 3.5) color = cloudPass(color, sky, p, aspect, t, 0.011, 0.33, 0.60, vec2(0.34, 0.16), 17.3, 0.55);
  if (u_count > 2.5) color = cloudPass(color, sky, p, aspect, t, 0.013, 0.80, 0.47, vec2(0.30, 0.15), 29.9, 0.45);
  if (u_count > 1.5) color = cloudPass(color, sky, p, aspect, t, 0.016, 0.05, 0.35, vec2(0.46, 0.20), 91.1, 0.15);
  color = cloudPass(color, sky, p, aspect, t, 0.020, 0.48, 0.20, vec2(0.56, 0.24), 57.2, 0.0);
  gl_FragColor = vec4(color, 1.0);
}`;
    function compile(type, src) {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
      return s;
    }
    const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
    const prog = gl.createProgram();
    if (!vs || !fs || !prog) return fail();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, 'a_pos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return fail();
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(prog, n);
    const loc = { res: U('u_res'), time: U('u_time'), count: U('u_count'), sun: U('u_sun'), cloud: U('u_cloud'), top: U('u_skyTop'), bottom: U('u_skyBottom') };

    const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
    const MOODS = {
      dawn: { top: hex('#C596C6'), bottom: hex('#F2C3D6'), cloud: hex('#FFF4F8'), sun: .34 },
      day: { top: hex('#D3A6CF'), bottom: hex('#F7D3E1'), cloud: hex('#FFF7FA'), sun: .3 },
      dusk: { top: hex('#3A2550'), bottom: hex('#E392B0'), cloud: hex('#F6C3D4'), sun: .16 },
      space: { top: hex('#0C0620'), bottom: hex('#33193F'), cloud: hex('#4A2E5F'), sun: .04 },
    };
    const cur = { top: MOODS.dawn.top.slice(), bottom: MOODS.dawn.bottom.slice(), cloud: MOODS.dawn.cloud.slice(), sun: MOODS.dawn.sun };
    let target = MOODS.dawn, t = rand(14, 40), speed = 1, skip = 0, lost = false, first = true;
    const SCALE = coarsePointer ? .45 : .6;

    function resize() {
      if (lost) return;
      const w = Math.max(1, Math.round(window.innerWidth * SCALE));
      const h = Math.max(1, Math.round(window.innerHeight * SCALE));
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(loc.res, w, h);
    }
    function draw(dt) {
      if (lost) return;
      speed += (1 - speed) * Math.min(1, dt * 1.4);
      if (!reduceMotion) t += dt * speed;
      const k = Math.min(1, dt * 1.1);
      for (const key of ['top', 'bottom', 'cloud']) for (let i = 0; i < 3; i++) cur[key][i] += (target[key][i] - cur[key][i]) * k;
      cur.sun += (target.sun - cur.sun) * k;
      if (coarsePointer && !first && (skip++ & 1)) return; // half rate on phones; clouds move slowly
      gl.uniform1f(loc.time, t);
      gl.uniform1f(loc.count, 5);
      gl.uniform1f(loc.sun, cur.sun);
      gl.uniform3fv(loc.cloud, cur.cloud);
      gl.uniform3fv(loc.top, cur.top);
      gl.uniform3fv(loc.bottom, cur.bottom);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (first) { first = false; canvas.classList.add('is-ready'); }
    }
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; document.documentElement.classList.add('no-webgl'); });
    return { ok: true, draw, resize, setMood(m) { target = MOODS[m] || MOODS.day; }, gust(v = 6) { speed = Math.max(speed, v); } };
  })();

  /* =============================================================
     Sky: very subtle stars and a few drifting hearts
     ============================================================= */

  const Sky = (() => {
    const c = $('#sky'), x = c.getContext('2d');
    let W = 0, H = 0, dpr = 1, stars = [], hearts = [], shoot = null, nextShoot = 6, glow = .75, glowTo = .75;
    const HCOL = [[243, 182, 201], [229, 143, 168], [255, 255, 255], [247, 201, 214], [214, 170, 226]];
    const hSoft = HCOL.map(cl => heartSprite(cl, 18));
    const hSharp = HCOL.map(cl => heartSprite(cl, 0));
    const star = glowSprite([255, 255, 255], [255, 236, 246]);
    const spark = sparkSprite([255, 222, 165]);
    const moon = makeSprite(160, (g, s) => {
      const c = s / 2;
      const glow = g.createRadialGradient(c, c, 0, c, c, c);
      glow.addColorStop(0, 'rgba(255,236,190,.6)'); glow.addColorStop(.3, 'rgba(255,226,170,.28)'); glow.addColorStop(1, 'rgba(255,220,160,0)');
      g.fillStyle = glow; g.fillRect(0, 0, s, s);
      const disc = g.createRadialGradient(c - 8, c - 10, 2, c, c, 30);
      disc.addColorStop(0, '#FFFCEE'); disc.addColorStop(.7, '#FFEBC0'); disc.addColorStop(1, '#F8D39B');
      g.fillStyle = disc; g.beginPath(); g.arc(c, c, 30, 0, TAU); g.fill();
      g.fillStyle = 'rgba(214,170,140,.35)'; [[-10, -6, 4], [-4, 10, 3], [-14, 10, 2.4]].forEach(([x, y, r]) => { g.beginPath(); g.arc(c + x, c + y, r, 0, TAU); g.fill(); });
      g.globalCompositeOperation = 'destination-out';
      g.beginPath(); g.arc(c + 14, c - 6, 27, 0, TAU); g.fill();
    });

    function heart(initial) {
      const depth = Math.random();
      return {
        x: rand(0, W), y: initial ? rand(0, H) : H + rand(20, 90),
        s: 6 + depth * 16, v: .1 + depth * .3, sway: rand(8, 24), ph: rand(0, TAU), fr: rand(.4, .9),
        rot: rand(-.35, .35), a: .1 + depth * .26, i: Math.floor(Math.random() * HCOL.length), soft: depth < .5,
      };
    }
    function populate() {
      const k = reduceMotion ? .5 : 1;
      stars = Array.from({ length: Math.round(clamp(W * H / 12000, 24, 110) * k) }, () => ({
        x: rand(0, W), y: Math.pow(Math.random(), 1.7) * H * .8,
        r: rand(.5, 1.4), ph: rand(0, TAU), sp: rand(.35, 1.1), spark: Math.random() < .1,
      }));
      hearts = Array.from({ length: Math.round((W < 640 ? 8 : 14) * k) }, () => heart(true));
    }
    function resize() { ({ w: W, h: H, dpr } = fitCanvas(c, 1.75)); populate(); }

    function draw(t, dt) {
      const f = dt * 60;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);
      glow += (glowTo - glow) * Math.min(1, dt);

      x.globalAlpha = .45 + glow * .55;
      const ms = clamp(W * .3, 110, 190);
      x.drawImage(moon, W * .86 - ms / 2 + Math.sin(t * .2) * 3, H * .13 - ms / 2 + Math.sin(t * .17) * 4, ms, ms);
      for (const s of stars) {
        const tw = .5 + .5 * Math.sin(t * s.sp + s.ph);
        const fade = 1 - s.y / H;
        x.globalAlpha = clamp(tw * tw * fade * glow, 0, 1);
        const size = s.spark ? s.r * 8 * (.6 + tw * .5) : s.r * 6;
        x.drawImage(s.spark ? spark : star, s.x - size / 2, s.y - size / 2, size, size);
      }

      nextShoot -= dt;
      if (!shoot && nextShoot <= 0 && !reduceMotion) {
        shoot = { x: rand(W * .05, W * .6), y: rand(H * .04, H * .26), vx: rand(7, 10), vy: rand(2.2, 3.4), life: 0, max: rand(.75, 1.05) };
        nextShoot = rand(9, 18);
      }
      if (shoot) {
        shoot.life += dt; shoot.x += shoot.vx * f; shoot.y += shoot.vy * f;
        const p = shoot.life / shoot.max, a = Math.sin(Math.min(1, p) * Math.PI) * glow;
        const m = Math.hypot(shoot.vx, shoot.vy), nx = shoot.vx / m, ny = shoot.vy / m, len = 110;
        const g = x.createLinearGradient(shoot.x, shoot.y, shoot.x - nx * len, shoot.y - ny * len);
        g.addColorStop(0, `rgba(255,255,255,${(.9 * a).toFixed(3)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        x.globalAlpha = 1; x.strokeStyle = g; x.lineWidth = 1.4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(shoot.x, shoot.y); x.lineTo(shoot.x - nx * len, shoot.y - ny * len); x.stroke();
        x.globalAlpha = a; x.drawImage(star, shoot.x - 9, shoot.y - 9, 18, 18);
        if (p >= 1) shoot = null;
      }

      for (let i = 0; i < hearts.length; i++) {
        const h = hearts[i];
        h.y -= h.v * f; h.ph += dt * h.fr;
        if (h.y < -40) { hearts[i] = heart(false); continue; }
        x.globalAlpha = h.a * clamp(h.y / (H * .25), 0, 1);
        const S = h.s * HEART_SPRITE_RATIO;
        x.save();
        x.translate(h.x + Math.sin(h.ph) * h.sway, h.y);
        x.rotate(h.rot + Math.sin(h.ph * .7) * .15);
        x.drawImage((h.soft ? hSoft : hSharp)[h.i], -S / 2, -S / 2, S, S);
        x.restore();
      }
      x.globalAlpha = 1;
    }
    return { resize, draw, setMood(m) { glowTo = m === 'dusk' || m === 'space' ? 1 : m === 'dawn' ? .75 : .5; } };
  })();

  /* =============================================================
     FX: stardust, sparkles, heart bursts, confetti, fireworks
     ============================================================= */

  const FX = (() => {
    const c = $('#fx'), x = c.getContext('2d');
    let W = 0, H = 0, dpr = 1, dirty = false, showUntil = 0, nextLaunch = 0;
    const P = [], R = [];
    const MAX = Math.round((Math.min(window.innerWidth, window.innerHeight) < 600 ? 480 : 950) * (reduceMotion ? .4 : 1));
    const DUST = [[255, 214, 140], [255, 240, 246], [247, 168, 194], [229, 120, 157], [255, 208, 222], [214, 170, 226]];
    const dustS = DUST.map(cl => glowSprite([255, 255, 255], cl));
    const sparkS = DUST.map(cl => sparkSprite(cl));
    const HCOL = [[229, 120, 157], [243, 182, 201], [208, 98, 138], [255, 255, 255], [255, 196, 214]];
    const heartS = HCOL.map(cl => heartSprite(cl, 0));
    const CONF = ['#F3B6C9', '#E07A9C', '#FFF7F9', '#F4D7A1', '#D9C2EE', '#B8496F'];
    const FW = [[255, 150, 190], [255, 226, 170], [255, 255, 255], [230, 190, 255], [255, 120, 160]];
    const fwS = FW.map(cl => glowSprite([255, 255, 255], cl));

    function add(p) {
      if (P.length >= MAX) P.splice(0, P.length - MAX + 1);
      P.push(p);
    }
    function resize() { ({ w: W, h: H, dpr } = fitCanvas(c, 2)); }

    function dust(px, py, n = 1) {
      for (let i = 0; i < n; i++) {
        const sp = Math.random() < .24;
        add({ k: sp ? 'spark' : 'dust', x: px + rand(-4, 4), y: py + rand(-4, 4), vx: rand(-.5, .5), vy: rand(-.4, .5), g: .012, d: .97,
          life: 0, max: rand(.5, 1.1), s: sp ? rand(5, 9) : rand(5, 11), i: Math.floor(rand(0, DUST.length)), rot: rand(0, TAU), vr: rand(-.08, .08) });
      }
    }
    function sparkles(px, py, n = 12, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), v = rand(1.2, 4.2) * power;
        add({ k: 'spark', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .03, d: .93,
          life: 0, max: rand(.6, 1.1), s: rand(6, 12), i: Math.floor(rand(0, DUST.length)), rot: rand(0, TAU), vr: rand(-.1, .1) });
      }
    }
    function hearts(px, py, n = 24, power = 1) {
      for (let i = 0; i < n; i++) {
        const a = rand(-Math.PI * .95, -Math.PI * .05), v = rand(2.5, 8) * power;
        add({ k: 'heart', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .09, d: .975,
          life: 0, max: rand(1.4, 2.4), s: rand(10, 22), i: Math.floor(rand(0, HCOL.length)), rot: rand(-.5, .5), vr: rand(-.05, .05) });
      }
    }
    function rise(px, py, n = 12) {
      for (let i = 0; i < n; i++) {
        add({ k: 'heart', x: px + rand(-22, 22), y: py + rand(-10, 10), vx: rand(-1.3, 1.3), vy: rand(-3.8, -1.7), g: -.008, d: .995,
          life: 0, max: rand(2.2, 3.4), s: rand(12, 26), i: Math.floor(rand(0, HCOL.length)), rot: rand(-.4, .4), vr: rand(-.02, .02), sway: rand(.6, 1.6), ph: rand(0, TAU) });
      }
    }
    function confetti(px, py, n = 50) {
      for (let i = 0; i < n; i++) {
        const a = rand(-Math.PI * .92, -Math.PI * .08), v = rand(4, 11);
        add({ k: 'conf', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .16, d: .965,
          life: 0, max: rand(2, 3.2), w: rand(5, 9), h: rand(8, 14), col: pick(CONF), rot: rand(0, TAU), vr: rand(-.25, .25), ph: rand(0, TAU) });
      }
    }
    function rain(n = 60) {
      for (let i = 0; i < n; i++) {
        add({ k: 'conf', x: rand(0, W), y: rand(-H * .5, -10), vx: rand(-1, 1), vy: rand(1, 3), g: .05, d: .99,
          life: 0, max: rand(3.8, 5.2), w: rand(5, 9), h: rand(8, 14), col: pick(CONF), rot: rand(0, TAU), vr: rand(-.2, .2), ph: rand(0, TAU) });
      }
    }
    function explode(px, py) {
      Sound.sfx('boom');
      const heartShape = Math.random() < .6;
      const ci = Math.floor(rand(0, FW.length));
      const n = heartShape ? 66 : 58;
      const power = rand(.9, 1.2) * clamp(W / 900, .72, 1.15);
      for (let i = 0; i < n; i++) {
        let vx, vy;
        if (heartShape) {
          const t = (i / n) * TAU;
          vx = 16 * Math.pow(Math.sin(t), 3) * .25 * power;
          vy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * .25 * power;
        } else {
          const a = (i / n) * TAU + rand(-.05, .05), v = rand(3.2, 4.6) * power;
          vx = Math.cos(a) * v; vy = Math.sin(a) * v;
        }
        add({ k: 'fw', x: px, y: py, px, py, vx, vy, g: .045, d: .965, life: 0, max: rand(1.3, 1.9), s: rand(2, 3.2), i: Math.random() < .2 ? (ci + 1) % FW.length : ci });
      }
      for (let i = 0; i < 16; i++) {
        const a = rand(0, TAU), v = rand(.4, 2.2);
        add({ k: 'spark', x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: .02, d: .97, life: 0, max: rand(1.6, 2.6), s: rand(5, 9), i: 0, rot: rand(0, TAU), vr: rand(-.1, .1) });
      }
    }
    function launch() {
      R.push({ x: rand(W * .14, W * .86), y: H + 10, vx: rand(-.8, .8), vy: -rand(10, 13.2) * Math.sqrt(H / 850), ty: rand(H * .12, H * .4) });
      Sound.sfx('launch');
    }
    function show(sec = 8) { showUntil = performance.now() + sec * 1000; nextLaunch = 0; }

    function draw(dt, now) {
      const f = dt * 60;
      if (showUntil && now < showUntil && now >= nextLaunch) {
        launch();
        nextLaunch = now + rand(340, 760) * (W < 640 ? 1.25 : 1);
      }
      if (!P.length && !R.length) {
        if (dirty) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); dirty = false; }
        return;
      }
      dirty = true;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, W, H);

      x.globalCompositeOperation = 'lighter';
      for (let i = R.length - 1; i >= 0; i--) {
        const r = R[i];
        r.vy += .12 * f; r.x += r.vx * f; r.y += r.vy * f;
        x.globalAlpha = .95;
        x.drawImage(fwS[1], r.x - 8, r.y - 8, 16, 16);
        if (Math.random() < .7) add({ k: 'spark', x: r.x, y: r.y + 4, vx: rand(-.3, .3), vy: rand(.5, 1.5), g: .02, d: .95, life: 0, max: rand(.3, .6), s: rand(4, 7), i: 0, rot: 0, vr: 0 });
        if (r.vy >= -1.2 || r.y <= r.ty) { explode(r.x, r.y); R.splice(i, 1); }
      }

      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.life += dt;
        if (p.life >= p.max) { P.splice(i, 1); continue; }
        const k = p.life / p.max;
        if (p.k === 'fw') { p.px = p.x; p.py = p.y; }
        p.vx *= Math.pow(p.d, f);
        p.vy = p.vy * Math.pow(p.d, f) + p.g * f;
        if (p.sway) p.vx += Math.sin(p.life * 3 + p.ph) * .04 * p.sway * f;
        p.x += p.vx * f; p.y += p.vy * f; p.rot += (p.vr || 0) * f;
        switch (p.k) {
          case 'dust': {
            x.globalCompositeOperation = 'source-over';
            x.globalAlpha = (1 - k) * .95;
            const s = p.s * (1 - k * .5);
            x.drawImage(dustS[p.i], p.x - s, p.y - s, s * 2, s * 2);
            break;
          }
          case 'spark': {
            x.globalCompositeOperation = 'source-over';
            x.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.1 + .08));
            const s = p.s * (1 - k * .4);
            x.save(); x.translate(p.x, p.y); x.rotate(p.rot);
            x.drawImage(sparkS[p.i], -s, -s, s * 2, s * 2);
            x.restore();
            break;
          }
          case 'heart': {
            x.globalCompositeOperation = 'source-over';
            x.globalAlpha = k < .08 ? k / .08 : 1 - Math.pow(k, 3);
            const s = p.s * HEART_SPRITE_RATIO;
            x.save(); x.translate(p.x, p.y); x.rotate(p.rot);
            x.drawImage(heartS[p.i], -s / 2, -s / 2, s, s);
            x.restore();
            break;
          }
          case 'conf': {
            x.globalCompositeOperation = 'source-over';
            x.globalAlpha = 1 - Math.pow(k, 4);
            x.save(); x.translate(p.x, p.y); x.rotate(p.rot); x.scale(Math.sin(p.life * 8 + p.ph), 1);
            x.fillStyle = p.col; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            x.restore();
            break;
          }
          case 'fw': {
            x.globalCompositeOperation = 'lighter';
            const a = 1 - k;
            x.globalAlpha = a;
            x.strokeStyle = rgba(FW[p.i], a * .85); x.lineWidth = p.s; x.lineCap = 'round';
            x.beginPath(); x.moveTo(p.px, p.py); x.lineTo(p.x, p.y); x.stroke();
            const s = p.s * 4;
            x.drawImage(fwS[p.i], p.x - s, p.y - s, s * 2, s * 2);
            break;
          }
          default: break;
        }
      }
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
    }
    return { resize, draw, dust, sparkles, hearts, rise, confetti, rain, show };
  })();

  /* =============================================================
     Star cursor with a stardust trail (the trail works on touch too)
     ============================================================= */

  const Pointer = (() => {
    const el = $('#cursor');
    let tx = -200, ty = -200, cx = -200, cy = -200, lx = null, ly = null, shown = false;
    if (finePointer) document.documentElement.classList.add('has-cursor');
    window.addEventListener('pointermove', e => {
      tx = e.clientX; ty = e.clientY;
      if (lx !== null) {
        const d = Math.hypot(tx - lx, ty - ly);
        const n = Math.min(6, Math.floor(d / 7));
        for (let i = 1; i <= n; i++) FX.dust(lx + (tx - lx) * i / n, ly + (ty - ly) * i / n, 1);
      }
      lx = tx; ly = ty;
      if (finePointer && !shown) { shown = true; el.classList.add('is-on'); cx = tx; cy = ty; }
    }, { passive: true });
    window.addEventListener('pointerdown', e => {
      el.classList.add('is-down');
      if (e.pointerType !== 'mouse') { lx = e.clientX; ly = e.clientY; }
      FX.sparkles(e.clientX, e.clientY, 5, .6);
    }, { passive: true });
    window.addEventListener('pointerup', e => {
      el.classList.remove('is-down');
      if (e.pointerType !== 'mouse') lx = null;
    }, { passive: true });
    document.addEventListener('pointerover', e => {
      const t = e.target;
      el.classList.toggle('is-hover', !!(t && t.closest && t.closest('button, a, .ground, .rcard, .cos-layer')));
    });
    document.documentElement.addEventListener('pointerleave', () => { el.classList.remove('is-on'); shown = false; lx = null; });
    function update() {
      if (!finePointer) return;
      cx += (tx - cx) * .38; cy += (ty - cy) * .38;
      el.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    }
    return { update };
  })();

  // A little nod: double-tap any empty space for a burst of hearts.
  let lastTap = { t: 0, x: 0, y: 0 };
  window.addEventListener('pointerup', e => {
    if (e.target.closest && e.target.closest('button, a, .ground, .overlay, .rcard, #cosmos-stage, .paper')) return;
    const now = performance.now();
    if (now - lastTap.t < 330 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      FX.hearts(e.clientX, e.clientY, 18, .8);
      Sound.sfx('tink');
      lastTap.t = 0;
    } else {
      lastTap = { t: now, x: e.clientX, y: e.clientY };
    }
  });

  /* =============================================================
     Overlays
     ============================================================= */

  const Modal = (() => {
    let openEl = null, lastFocus = null, onClose = null;
    function open(el, focusEl, cb) {
      if (openEl) close();
      lastFocus = document.activeElement;
      openEl = el;
      onClose = cb || null;
      el.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-open')));
      setTimeout(() => { if (focusEl) focusEl.focus({ preventScroll: true }); }, 80);
    }
    function close() {
      if (!openEl) return;
      const el = openEl, cb = onClose;
      openEl = null; onClose = null;
      el.classList.remove('is-open');
      setTimeout(() => { if (!el.classList.contains('is-open')) el.hidden = true; }, 520);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      if (cb) cb();
    }
    $$('.overlay').forEach(o => o.addEventListener('click', e => { if (e.target === o) close(); }));
    return { open, close, get current() { return openEl; } };
  })();

  /* =============================================================
     Scenes and transitions
     ============================================================= */

  const scenes = $$('.scene');
  const ids = scenes.map(s => s.id);
  const NAMES = ['Welcome', 'The gift', 'The letter', 'Reasons', 'How much', 'Roses and wishes', 'Make a wish'];
  const MOOD = { welcome: 'dawn', finale: 'dusk' };
  const visited = new Set([0]);
  const enter = {};
  const leave = {};
  let current = 0, busy = false;
  scenes.forEach((s, i) => { if (i !== 0) s.inert = true; });

  const progress = $('#progress');
  ids.forEach((id, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', NAMES[i] || id);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg>';
    b.addEventListener('click', e => {
      if (i === current) return;
      if (visited.has(i)) go(i, originOf(e, b));
      else toast('Keep going, you’re almost there');
    });
    progress.append(b);
  });
  function paintProgress() {
    $$('button', progress).forEach((b, i) => {
      b.classList.toggle('is-visited', visited.has(i));
      b.classList.toggle('is-current', i === current);
      if (i === current) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    $('#btn-back').classList.toggle('is-hidden', current === 0);
  }
  paintProgress();

  function setMood(id) {
    const m = MOOD[id] || 'day';
    document.body.dataset.mood = m;
    Clouds.setMood(m);
    Sky.setMood(m);
  }

  // The old scene drifts up and fades while the sky picks up speed; the new one rises in behind it.
  async function go(i, origin) {
    if (busy || i === current || i < 0 || i >= scenes.length) return;
    busy = true;
    const from = scenes[current], to = scenes[i];
    Sound.sfx('whoosh');
    Clouds.gust(7);
    if (origin) FX.sparkles(origin.x, origin.y, 10, .9);
    if (leave[ids[current]]) leave[ids[current]]();
    from.classList.add('is-leaving');
    from.classList.remove('is-active');
    from.inert = true;
    await sleep(reduceMotion ? 0 : 360);

    current = i;
    visited.add(i);
    to.inert = false;
    to.scrollTop = 0;
    to.classList.add('is-active');
    document.body.dataset.scene = ids[i];
    setMood(ids[i]);
    paintProgress();
    if (enter[ids[i]]) enter[ids[i]]();
    setTimeout(() => from.classList.remove('is-leaving'), 320);
    await sleep(reduceMotion ? 0 : 260);
    busy = false;
    const hd = to.querySelector('h1, h2');
    if (hd) { hd.setAttribute('tabindex', '-1'); hd.focus({ preventScroll: true }); }
  }

  function unlock(id) {
    const b = $(`#${id} [data-go="next"]`);
    if (!b) return;
    b.disabled = false;
    b.classList.remove('is-locked');
    b.classList.add('is-calling');
  }
  function lock(id) {
    const b = $(`#${id} [data-go="next"]`);
    if (!b) return;
    b.disabled = true;
    b.classList.add('is-locked');
    b.classList.remove('is-calling');
  }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-go="next"]');
    if (b && !b.disabled) go(current + 1, originOf(e, b));
  });
  $('#btn-back').addEventListener('click', e => go(current - 1, originOf(e, $('#btn-back'))));

  const soundBtn = $('#btn-sound');
  soundBtn.addEventListener('click', () => {
    const m = !Sound.muted;
    Sound.setMuted(m);
    soundBtn.classList.toggle('is-muted', m);
    soundBtn.setAttribute('aria-pressed', String(m));
    soundBtn.setAttribute('aria-label', m ? 'Turn music on' : 'Mute music');
    toast(m ? 'Music off' : 'Music on', 1600);
  });

  document.addEventListener('keydown', e => {
    if (Modal.current) {
      if (e.key === 'Escape') Modal.close();
      return;
    }
    if (busy || !document.body.classList.contains('started')) return;
    if (e.key === 'ArrowRight') {
      const nb = scenes[current].querySelector('[data-go="next"]');
      if (nb && !nb.disabled) go(current + 1);
      else if (ids[current] === 'cosmos') Cosmos.zoom(1);
    } else if (e.key === 'ArrowLeft' && current > 0) {
      if (ids[current] === 'cosmos' && Cosmos.idx > 0) Cosmos.zoom(-1);
      else go(current - 1);
    }
  });

  /* =============================================================
     1. Welcome
     ============================================================= */

  function buildConstellation() {
    const svg = $('#constellation');
    const N = 14, pts = [];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * TAU;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push([150 + hx * 8 + rand(-3, 3), 112 + hy * 8 + rand(-3, 3)]);
    }
    const d = 'M' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L') + ' Z';
    const extra = [[30, 40], [266, 34], [20, 170], [282, 150], [66, 238], [236, 244], [150, 10], [198, 262], [96, 20]];
    svg.innerHTML =
      `<path class="c-moon" d="M62 18C40 18 22 36 22 58s18 40 40 40c8 0 15.5-2.4 21.7-6.5C68 90 56 76 56 58S68 26 83.7 24.5C77.5 20.4 70 18 62 18z" transform="translate(-6 -14) scale(.78)"/>` +
      `<path class="c-line" d="${d}"/>` +
      pts.map((p, i) => `<circle class="c-star" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i % 3 === 0 ? 4.2 : 3}" style="--i:${i}"/>`).join('') +
      extra.map((p, i) => `<circle class="c-star" cx="${p[0]}" cy="${p[1]}" r="1.9" style="--i:${i * 1.5 + 2}"/>`).join('');
    const line = svg.querySelector('.c-line');
    line.style.setProperty('--len', Math.ceil(line.getTotalLength()));
  }

  function penTrail(el, delay, dur) {
    if (reduceMotion) return;
    setTimeout(() => {
      const r = el.getBoundingClientRect();
      const start = performance.now();
      const ease = p => (p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
      const stepFn = now => {
        const p = Math.min(1, (now - start) / dur);
        FX.dust(r.left + r.width * (.1 + .8 * ease(p)), r.top + r.height * (.5 + .14 * Math.sin(p * 22)), 2);
        if (p < 1) requestAnimationFrame(stepFn);
      };
      requestAnimationFrame(stepFn);
    }, delay);
  }

  async function typeOut(el, text) {
    const lede = $('#lede');
    el.textContent = '';
    if (reduceMotion) { el.textContent = text; lede.classList.add('is-typed'); return; }
    lede.classList.add('is-typing');
    for (const ch of text) {
      el.textContent += ch;
      await sleep(ch === ',' ? 260 : ch === '…' ? 380 : rand(34, 72));
    }
    lede.classList.remove('is-typing');
    lede.classList.add('is-typed');
  }

  let introRun = 0;
  async function intro() {
    const run = ++introRun;
    const w = $('#welcome');
    w.classList.remove('play');
    $('#btn-begin').classList.remove('is-ready');
    $('#hint').classList.remove('is-ready');
    $('#lede').classList.remove('is-typed', 'is-typing');
    $('#typed').textContent = '';
    void w.offsetWidth;
    try { await Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), sleep(1200)]); } catch (e) { /* fonts optional */ }
    if (run !== introRun) return;
    w.classList.add('play');
    penTrail($('.hello span'), 1100, 1900);
    await sleep(reduceMotion ? 200 : 2500);
    if (run !== introRun) return;
    await typeOut($('#typed'), 'I made something special for you…');
    await sleep(250);
    if (run !== introRun) return;
    $('#btn-begin').classList.add('is-ready');
    $('#hint').classList.add('is-ready');
  }

  $('#btn-begin').addEventListener('click', e => {
    Sound.start();
    document.body.classList.add('started');
    const o = originOf(e, e.currentTarget);
    FX.hearts(o.x, o.y, 26, 1);
    setTimeout(() => Sound.sfx('chime'), 80);
    go(1, o);
  });

  $('#constellation-btn').addEventListener('click', e => {
    const o = originOf(e, e.currentTarget);
    FX.sparkles(o.x, o.y, 22, 1.2);
    Sound.sfx('chime');
    toast('Every star in this sky is a wish I made for you');
  });

  /* =============================================================
     2. Gift
     ============================================================= */

  const giftState = { opened: false };
  $('#gift-btn').addEventListener('click', async e => {
    const stage = $('#gift-stage');
    const btn = e.currentTarget;
    if (giftState.opened) {
      const o = centerOf($('#gift-card'));
      FX.sparkles(o.x, o.y, 14);
      Sound.sfx('tink');
      return;
    }
    giftState.opened = true;
    btn.setAttribute('aria-label', 'Gift opened');
    stage.classList.add('is-shaking');
    Sound.sfx('tink');
    setTimeout(() => Sound.sfx('tink'), 220);
    await sleep(reduceMotion ? 0 : 760);
    stage.classList.remove('is-shaking');
    stage.classList.add('is-open');
    Sound.sfx('chime');
    Clouds.gust(3);
    const r = btn.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * .45;
    FX.hearts(cx, cy, 38, 1.2);
    FX.confetti(cx, cy, 70);
    FX.sparkles(cx, cy, 22, 1.3);
    $('#gift-sub').textContent = 'Happy birthday, my love';
    setTimeout(() => unlock('gift'), 1200);
  });
  function resetGift() {
    giftState.opened = false;
    $('#gift-stage').classList.remove('is-open', 'is-shaking');
    $('#gift-btn').setAttribute('aria-label', 'Open the gift');
    $('#gift-sub').textContent = 'Tap the gift to open it';
    lock('gift');
  }

  /* =============================================================
     3. Letter, typed out
     ============================================================= */

  function flower(cx, cy, r, fill, center = '#E9C27F', rot = 0) {
    let s = `<g transform="translate(${cx} ${cy}) rotate(${rot})">`;
    for (let k = 0; k < 5; k++) {
      const a = k * 72 * Math.PI / 180;
      const ex = (Math.cos(a) * r * .55).toFixed(2), ey = (Math.sin(a) * r * .55).toFixed(2);
      s += `<ellipse cx="${ex}" cy="${ey}" rx="${(r * .52).toFixed(2)}" ry="${(r * .4).toFixed(2)}" transform="rotate(${k * 72} ${ex} ${ey})" fill="${fill}"/>`;
    }
    return s + `<circle r="${(r * .22).toFixed(2)}" fill="${center}"/></g>`;
  }
  function sprigSVG() {
    return `<svg class="sprig" viewBox="0 0 120 120" aria-hidden="true">
      <path d="M18 108C40 84 60 60 96 22" fill="none" stroke="#9BB59E" stroke-width="2" stroke-linecap="round"/>
      <path d="M50 70C42 60 40 50 44 40" fill="none" stroke="#9BB59E" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M70 48C78 44 86 46 92 52" fill="none" stroke="#9BB59E" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="33" cy="88" rx="9" ry="3.8" transform="rotate(-50 33 88)" fill="#B5CDB5"/>
      <ellipse cx="62" cy="63" rx="8" ry="3.4" transform="rotate(22 62 63)" fill="#A9C4AA"/>
      <ellipse cx="80" cy="36" rx="3" ry="4.6" transform="rotate(40 80 36)" fill="#E89AB4"/>
      ${flower(96, 22, 11, '#EFA7BF', '#E7C27D', 10)}${flower(44, 38, 9, '#F6C4D3', '#E7C27D', 30)}${flower(92, 52, 7, '#E89AB4', '#E7C27D', 50)}
    </svg>`;
  }
  function sealSVG() {
    const N = 20, pts = [];
    for (let k = 0; k < N; k++) {
      const a = (k / N) * TAU;
      const r = 29.2 + (k % 2 ? 1.5 : -.6) + Math.sin(k * 2.3) * .8;
      pts.push([32 + Math.cos(a) * r, 32 + Math.sin(a) * r]);
    }
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let d = `M${mid(pts[N - 1], pts[0]).map(v => v.toFixed(2)).join(' ')}`;
    for (let k = 0; k < N; k++) {
      const m = mid(pts[k], pts[(k + 1) % N]);
      d += ` Q${pts[k][0].toFixed(2)} ${pts[k][1].toFixed(2)} ${m[0].toFixed(2)} ${m[1].toFixed(2)}`;
    }
    d += 'Z';
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="sealG" cx=".38" cy=".32" r=".78"><stop offset="0" stop-color="#E47A9D"/><stop offset=".6" stop-color="#B8496F"/><stop offset="1" stop-color="#8B2C50"/></radialGradient></defs>
      <path d="${d}" fill="url(#sealG)"/>
      <circle cx="32" cy="32" r="20.5" fill="none" stroke="#7E2547" stroke-opacity=".5" stroke-width="2.2"/>
      <circle cx="31.4" cy="31.4" r="20.5" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="1"/>
      <path d="${HEART_D}" transform="translate(32.8 33.4) scale(1.1) translate(-12 -12.3)" fill="#fff" opacity=".22"/>
      <path d="${HEART_D}" transform="translate(32 32.6) scale(1.1) translate(-12 -12.3)" fill="#97305A"/>
      <ellipse cx="22" cy="18" rx="6.5" ry="3" transform="rotate(-35 22 18)" fill="#fff" opacity=".3"/>
    </svg>`;
  }
  const splitChars = text => Array.from(text).map(ch => (ch === ' ' ? ' ' : `<span class="ch">${esc(ch)}</span>`)).join('');

  function buildLetter() {
    const L = CONFIG.letter;
    $('#env-peek-text').textContent = L.greeting;
    $('#seal').innerHTML = sealSVG();
    const parts = [['greet', L.greeting]]
      .concat(L.paragraphs.map(p => ['body', p]))
      .concat(L.lastLine ? [['body last', L.lastLine]] : [])
      .concat([['closing', L.closing], ['sign', L.signature]]);
    $('#paper').innerHTML = sprigSVG() + parts.map(([cls, text]) => `<p class="${cls}" data-type>${splitChars(text)}</p>`).join('');
  }

  const typing = { run: 0, done: true, follow: true, followT: 0, lastFollow: 0 };
  function followCaret(ch) {
    if (!typing.follow) return;
    const now = performance.now();
    if (now - typing.lastFollow < 320) return;
    const r = ch.getBoundingClientRect();
    const limit = window.innerHeight - 150;
    if (r.bottom > limit) {
      typing.lastFollow = now;
      $('#letter').scrollBy({ top: r.bottom - limit + 90, behavior: 'smooth' });
    }
  }
  function charDelay(c, body) {
    if (!body) return rand(55, 95);
    if (c === ',') return 170;
    if (c === ':' || c === ';') return 210;
    if (c === '.' || c === '!' || c === '?') return 300;
    return rand(16, 34);
  }
  async function typeLetter() {
    const run = ++typing.run;
    typing.done = false;
    const paper = $('#paper');
    const skip = $('#type-skip');
    skip.hidden = false;
    skip.classList.remove('is-out');
    let caret = null;
    for (const block of $$('[data-type]', paper)) {
      const body = block.classList.contains('body');
      for (const ch of $$('.ch', block)) {
        if (run !== typing.run || typing.done) return;
        ch.classList.add('on');
        if (caret) caret.classList.remove('caret');
        ch.classList.add('caret');
        caret = ch;
        if (body) Sound.sfx('key');
        followCaret(ch);
        await sleep(charDelay(ch.textContent, body));
      }
      if (run !== typing.run || typing.done) return;
      if (body) Sound.sfx('ding');
      await sleep(body ? 420 : 260);
    }
    finishTyping();
  }
  function finishTyping() {
    if (typing.done) return;
    typing.done = true;
    const paper = $('#paper');
    paper.classList.add('is-complete');
    $$('.caret', paper).forEach(c => c.classList.remove('caret'));
    const skip = $('#type-skip');
    skip.classList.add('is-out');
    setTimeout(() => { skip.hidden = true; }, 600);
    const sign = $('.sign', paper);
    if (sign) { const o = centerOf(sign); FX.sparkles(o.x, o.y, 14, .9); }
    Sound.sfx('chime');
    const sh = $('#shayari');
    if (sh && CONFIG.shayari) { sh.hidden = false; setTimeout(() => { const o = centerOf(sh.querySelector('.shayari-moon')); FX.sparkles(o.x, o.y, 14, .9); }, 700); }
    unlock('letter');
  }
  $('#paper').addEventListener('click', () => { if (!typing.done) finishTyping(); });
  $('#type-skip').addEventListener('click', () => finishTyping());
  ['wheel', 'touchmove'].forEach(ev => $('#letter').addEventListener(ev, () => {
    if (typing.done) return;
    typing.follow = false;
    clearTimeout(typing.followT);
    typing.followT = setTimeout(() => { typing.follow = true; }, 3500);
  }, { passive: true }));

  const letterState = { open: false };
  $('#seal').addEventListener('click', async e => {
    if (letterState.open) return;
    letterState.open = true;
    const o = originOf(e, e.currentTarget);
    $('#envelope').classList.add('is-open');
    $('#letter-sub').classList.add('is-faded');
    Sound.sfx('pop');
    FX.sparkles(o.x, o.y, 18, 1.1);
    FX.hearts(o.x, o.y, 10, .7);
    setTimeout(() => Sound.sfx('paper'), 900);
    await sleep(reduceMotion ? 100 : 2050);
    $('#envelope-stage').classList.add('is-gone');
    await sleep(reduceMotion ? 50 : 650);
    $('#envelope-stage').hidden = true;
    $('#letter-sub').textContent = 'Written with all my heart';
    $('#letter-sub').classList.remove('is-faded');
    $('#paper').hidden = false;
    await sleep(reduceMotion ? 0 : 900);
    typeLetter();
  });
  function resetLetter() {
    typing.run++;
    typing.done = true;
    letterState.open = false;
    $('#envelope').classList.remove('is-open');
    const st = $('#envelope-stage');
    st.hidden = false;
    st.classList.remove('is-gone');
    const paper = $('#paper');
    paper.hidden = true;
    paper.classList.remove('is-complete');
    $$('.ch', paper).forEach(c => c.classList.remove('on', 'caret'));
    $('#type-skip').hidden = true;
    $('#shayari').hidden = true;
    $('#letter-sub').textContent = 'Tap the seal to open my letter';
    $('#letter-sub').classList.remove('is-faded');
    lock('letter');
  }

  /* =============================================================
     4. Reasons: a deck to flip and fling
     ============================================================= */

  const deck = { top: 0, flipped: false, revealed: new Set(), done: false };
  const deckEl = $('#deck');
  const DEPTH = [[0, 0, 0, 1], [0, 13, -3.2, .95], [0, 24, 2.8, .9], [0, 30, 0, .86], [0, 30, 0, .86]];

  function buildDeck() {
    const total = CONFIG.reasons.length;
    $('#reasons-title').textContent = `${total} reasons why you're special`;
    deckEl.innerHTML = '';
    CONFIG.reasons.forEach((text, i) => {
      const c = document.createElement('div');
      c.className = 'rcard';
      c.dataset.i = i;
      c.setAttribute('role', 'button');
      c.setAttribute('aria-label', `Reveal reason ${i + 1}`);
      c.innerHTML =
        `<div class="rcard-inner">` +
        `<div class="rcard-face rcard-front"><span class="rc-label">Reason</span><span class="rc-num">${i + 1}</span><svg class="rc-heart" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg><span class="rc-tap">Tap to reveal</span></div>` +
        `<div class="rcard-face rcard-back"><span class="rb-label">Reason ${i + 1} of ${total}</span><p class="rb-text">${esc(text)}</p><svg class="rb-heart" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg><span class="rb-next">${i < total - 1 ? 'Swipe or tap for the next one' : 'Tap to see them all'}</span></div>` +
        `</div>`;
      deckEl.append(c);
    });
    const chips = $('#chips');
    chips.innerHTML = '';
    CONFIG.reasons.forEach((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.setAttribute('aria-label', `Reason ${i + 1}, not revealed yet`);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg>';
      b.addEventListener('click', () => {
        if (deck.revealed.has(i)) openReason(i);
        else toast('Reveal this one from the deck first');
      });
      chips.append(b);
    });
    layoutDeck();
  }
  const cardsInDeck = () => $$('.rcard', deckEl);
  const topCard = () => cardsInDeck()[deck.top] || null;

  function layoutDeck() {
    cardsInDeck().forEach((c, i) => {
      const depth = i - deck.top;
      if (depth < 0) {
        c.removeAttribute('data-depth');
        c.tabIndex = -1;
        if (!c.classList.contains('is-thrown')) c.classList.add('is-gone');
        return;
      }
      const D = DEPTH[Math.min(depth, 4)];
      c.dataset.depth = String(Math.min(depth, 4));
      c.style.zIndex = String(100 - depth);
      c.style.setProperty('--dx', `${D[0]}px`);
      c.style.setProperty('--dy', `${D[1]}px`);
      c.style.setProperty('--rot', `${D[2]}deg`);
      c.style.setProperty('--sc', String(D[3]));
      c.tabIndex = depth === 0 ? 0 : -1;
    });
  }

  function markRevealed(i) {
    if (deck.revealed.has(i)) return;
    deck.revealed.add(i);
    const chip = $$('.chip')[i];
    if (chip) { chip.classList.add('is-on'); chip.setAttribute('aria-label', `Read reason ${i + 1} again`); }
  }

  function flipTop() {
    const c = topCard();
    if (!c || deck.flipped) return;
    deck.flipped = true;
    const i = Number(c.dataset.i);
    const inner = c.querySelector('.rcard-inner');
    inner.animate([
      { transform: 'rotateY(0deg) scale(1) translateZ(0)' },
      { transform: 'rotateY(100deg) scale(1.1) translateZ(60px)', offset: .38 },
      { transform: 'rotateY(196deg) scale(1.04) translateZ(20px)', offset: .7 },
      { transform: 'rotateY(175deg) scale(1)', offset: .86 },
      { transform: 'rotateY(180deg) scale(1)' },
    ], { duration: reduceMotion ? 1 : 1050, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' });
    Sound.sfx('flip');
    setTimeout(() => {
      const o = centerOf(c);
      FX.hearts(o.x, o.y, 24, 1);
      FX.sparkles(o.x, o.y, 18, 1.2);
      Sound.sfx('chime');
    }, reduceMotion ? 0 : 400);
    markRevealed(i);
    c.setAttribute('aria-label', `Reason ${i + 1}: ${CONFIG.reasons[i]} Activate for the next one.`);
    $('#deck-sub').textContent = i < CONFIG.reasons.length - 1 ? 'Swipe it away, or tap, for the next one' : 'Tap the card to see all ten together';
  }

  function throwTop(dir = 1, lift = 0) {
    const c = topCard();
    if (!c) return;
    c.classList.remove('is-dragging');
    c.classList.add('is-thrown');
    c.style.setProperty('--gx', `${dir * (window.innerWidth * .8 + 260)}px`);
    c.style.setProperty('--gy', `${-80 + lift}px`);
    c.style.setProperty('--gr', `${dir * 34}deg`);
    Sound.sfx('swish');
    deck.top++;
    deck.flipped = false;
    setTimeout(() => c.classList.add('is-gone'), 650);
    layoutDeck();
    const next = topCard();
    if (next) {
      $('#deck-sub').textContent = 'Tap the card to reveal a reason';
      setTimeout(() => { if (document.activeElement === c || document.activeElement === document.body) next.focus({ preventScroll: true }); }, 100);
    } else {
      setTimeout(showBoard, 450);
    }
  }

  function tapTop() {
    if (deck.done) return;
    if (!deck.flipped) flipTop();
    else throwTop(1);
  }

  (() => {
    let drag = null;
    deckEl.addEventListener('pointerdown', e => {
      const c = e.target.closest('.rcard');
      if (!c || c !== topCard()) return;
      drag = { c, x: e.clientX, y: e.clientY, lx: e.clientX, lt: e.timeStamp, v: 0, moved: false, id: e.pointerId };
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    deckEl.addEventListener('pointermove', e => {
      const c = topCard();
      if (c && !drag && e.target.closest('.rcard') === c) {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--mx', `${((e.clientX - r.left) / r.width * 100).toFixed(1)}%`);
        c.style.setProperty('--my', `${((e.clientY - r.top) / r.height * 100).toFixed(1)}%`);
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 8 && deck.flipped) {
        drag.moved = true;
        drag.c.classList.add('is-dragging');
      }
      if (!drag.moved) return;
      const dt = Math.max(1, e.timeStamp - drag.lt);
      drag.v = .7 * ((e.clientX - drag.lx) / dt) + .3 * drag.v;
      drag.lx = e.clientX; drag.lt = e.timeStamp;
      drag.c.style.setProperty('--gx', `${dx}px`);
      drag.c.style.setProperty('--gy', `${dy * .35}px`);
      drag.c.style.setProperty('--gr', `${dx * .06}deg`);
    });
    const end = e => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.moved) { if (e.type === 'pointerup') tapTop(); return; }
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (Math.abs(dx) > 90 || Math.abs(d.v) > .55) {
        throwTop(Math.sign(dx || d.v) || 1, dy * .35);
      } else {
        d.c.classList.remove('is-dragging');
        ['--gx', '--gy', '--gr'].forEach(p => d.c.style.removeProperty(p));
      }
    };
    deckEl.addEventListener('pointerup', end);
    deckEl.addEventListener('pointercancel', end);
    deckEl.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.rcard') === topCard()) { e.preventDefault(); tapTop(); }
    });
  })();

  function openReason(i) {
    $('#note-title').textContent = `Reason ${i + 1}`;
    $('#note-text').textContent = CONFIG.reasons[i];
    Sound.sfx('tink');
    Modal.open($('#note-modal'), $('#note-close'));
  }
  $('#note-close').addEventListener('click', () => Modal.close());

  function showBoard() {
    if (deck.done) return;
    deck.done = true;
    deckEl.hidden = true;
    const board = $('#heart-board');
    board.hidden = false;
    board.innerHTML = '';
    const W = board.clientWidth, H = board.clientHeight;
    const n = CONFIG.reasons.length;
    const k = Math.min(W / 36, H / 33) * .95;
    const cy = H / 2 - 2.65 * k;
    // Sample the heart curve and place the cards at equal distances along it.
    const hp = t => [16 * Math.pow(Math.sin(t), 3), 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)];
    const samples = [], lens = [0];
    for (let s = 0; s <= 600; s++) samples.push(hp((s / 600) * TAU));
    for (let s = 1; s < samples.length; s++) lens.push(lens[s - 1] + Math.hypot(samples[s][0] - samples[s - 1][0], samples[s][1] - samples[s - 1][1]));
    const total = lens[lens.length - 1];
    const startAt = 0;
    for (let i = 0; i < n; i++) {
      const want = (startAt + (i / n) * total) % total;
      let s = 0;
      while (s < lens.length - 1 && lens[s] < want) s++;
      const [hx, hy] = samples[s];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini';
      b.textContent = String(i + 1);
      b.setAttribute('aria-label', `Read reason ${i + 1}`);
      b.style.setProperty('--x', `${(W / 2 + hx * k).toFixed(1)}px`);
      b.style.setProperty('--y', `${(cy - hy * k).toFixed(1)}px`);
      b.style.setProperty('--r', `${(hx / 16 * 14).toFixed(1)}deg`);
      b.style.setProperty('--i', String(i));
      b.addEventListener('click', () => openReason(i));
      board.append(b);
    }
    const center = document.createElement('div');
    center.className = 'board-heart';
    center.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-heart"/></svg><span>${n} of ${n}</span>`;
    center.style.top = `${(cy + 3.4 * k).toFixed(1)}px`;
    board.append(center);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      $$('.mini', board).forEach(m => m.classList.add('is-in'));
      board.classList.add('is-on');
    }));
    $('#reasons').classList.add('is-complete');
    $('#deck-sub').textContent = 'Tap any card to read it again';
    $('#reveal-all').hidden = true;
    $('#reasons [data-go="next"]').classList.add('is-calling');
    setTimeout(() => {
      const o = centerOf(board);
      FX.hearts(o.x, o.y, 40, 1.3);
      FX.confetti(o.x, o.y, 50);
      Sound.sfx('chime');
    }, 500);
  }

  $('#reveal-all').addEventListener('click', () => {
    CONFIG.reasons.forEach((_, i) => {
      if (!deck.revealed.has(i)) setTimeout(() => { markRevealed(i); Sound.sfx('tink'); }, i * 70);
    });
    setTimeout(() => {
      cardsInDeck().forEach(c => c.classList.add('is-gone'));
      deck.top = CONFIG.reasons.length;
      showBoard();
    }, CONFIG.reasons.length * 70 + 150);
  });

  function resetDeck() {
    deck.top = 0;
    deck.flipped = false;
    deck.revealed.clear();
    deck.done = false;
    deckEl.hidden = false;
    const board = $('#heart-board');
    board.hidden = true;
    board.classList.remove('is-on');
    board.innerHTML = '';
    $('#reasons').classList.remove('is-complete');
    $('#reveal-all').hidden = false;
    $('#reasons [data-go="next"]').classList.remove('is-calling');
    $('#deck-sub').textContent = 'Tap the card to reveal a reason';
    buildDeck();
  }

  /* =============================================================
     5. How much do I love you: zoom out from me to everything
     ============================================================= */

  const Art = (() => {
    const fx = n => n.toFixed(1);

    // Rohan, waving, with a bouquet.
    function guy() {
      const hearts = [[232, 72], [244, 58], [226, 50]].map(([x, y], k) => `<path class="g-fheart" style="animation-delay:${k}s" d="${HEART_D}" transform="translate(${x - 6} ${y - 6}) scale(.5)" fill="#F06B95"/>`).join('');
      return `<svg class="guy" viewBox="0 0 260 340" aria-hidden="true">
<defs>
  <linearGradient id="gHood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E0638A"/><stop offset=".6" stop-color="#CF4F79"/><stop offset="1" stop-color="#A93C63"/></linearGradient>
  <linearGradient id="gJean" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4B5A86"/><stop offset="1" stop-color="#343F63"/></linearGradient>
  <radialGradient id="gSkin" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#F0BE99"/><stop offset="1" stop-color="#D99A72"/></radialGradient>
  <linearGradient id="gHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A2522"/><stop offset="1" stop-color="#1F1413"/></linearGradient>
</defs>
<ellipse cx="130" cy="326" rx="52" ry="7" fill="#3A1530" opacity=".16"/>
<g class="g-all">
  <!-- legs -->
  <path d="M106 206 L100 300 Q100 306 106 306 L124 306 Q130 306 130 300 L132 208 Z" fill="url(#gJean)"/>
  <path d="M134 208 L136 300 Q136 306 142 306 L160 306 Q166 306 165 300 L158 206 Z" fill="url(#gJean)"/>
  <path d="M114 212 L110 300" stroke="#6B7AA6" stroke-width="1.2" opacity=".5"/>
  <path d="M146 212 L149 300" stroke="#6B7AA6" stroke-width="1.2" opacity=".5"/>
  <path d="M100 292 L130 292" stroke="#2A3352" stroke-width="2" opacity=".35"/>
  <path d="M106 252 Q116 248 126 252 M140 250 Q150 246 160 250" fill="none" stroke="#2A3352" stroke-width="1.4" opacity=".35"/>
  <path d="M136 292 L166 292" stroke="#2A3352" stroke-width="2" opacity=".35"/>
  <!-- sneakers -->
  <path d="M96 304 Q96 296 106 296 L128 296 Q134 296 134 302 L134 314 L98 314 Q94 314 96 304 Z" fill="#FFFDFC"/>
  <path d="M94 312 L134 312 L134 318 Q134 322 130 322 L98 322 Q92 322 94 312 Z" fill="#E6DADF"/>
  <path d="M108 300 L124 300" stroke="#F0A6BD" stroke-width="3" stroke-linecap="round"/>
  <path d="M110 304 L122 304 M110 308 L122 308" stroke="#C9B7BF" stroke-width="1.2"/>
  <path d="M136 302 Q136 294 146 294 L168 294 Q174 294 174 300 L174 312 L138 312 Q134 312 136 302 Z" fill="#FFFDFC"/>
  <path d="M134 310 L174 310 L174 316 Q174 320 170 320 L138 320 Q132 320 134 310 Z" fill="#E6DADF"/>
  <path d="M148 298 L164 298" stroke="#F0A6BD" stroke-width="3" stroke-linecap="round"/>
  <path d="M150 302 L162 302 M150 306 L162 306" stroke="#C9B7BF" stroke-width="1.2"/>
  <g class="g-body">
    <!-- left arm with bouquet -->
    <path d="M102 138 Q74 160 70 204 Q70 212 78 213 L90 212 Q92 178 116 150 Z" fill="url(#gHood)"/>
    <path d="M72 196 L90 196 L90 206 Q90 212 84 212 L78 212 Q70 212 72 196 Z" fill="#B23E67"/>
    <!-- torso -->
    <path d="M100 134 Q92 138 90 164 L86 210 Q130 222 174 210 L170 164 Q168 138 160 134 Q130 120 100 134 Z" fill="url(#gHood)"/>
    <path d="M104 178 Q130 186 156 178 L158 204 Q130 213 102 204 Z" fill="#B9426C"/>
    <path d="M104 178 Q130 186 156 178" fill="none" stroke="#F4A2BC" stroke-width="1.2" opacity=".6"/>
    <path d="M99 136 Q130 118 161 136 Q156 150 130 152 Q104 150 99 136 Z" fill="#A83A62"/>
    <path d="M118 148 Q114 160 116 176 M142 148 Q146 160 144 176" fill="none" stroke="#FFF7F9" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="116" cy="178" r="2.4" fill="#FFF7F9"/><circle cx="144" cy="178" r="2.4" fill="#FFF7F9"/>
    <path d="M110 160 L150 160" stroke="#C04A74" stroke-width="1" opacity=".5"/>
    <path d="${HEART_D}" transform="translate(146 160) scale(.5)" fill="#FFF7F9" opacity=".85"/>
    <!-- bouquet, in front -->
    <path d="M78 206 L66 184 Q78 170 98 170 L96 200 Z" fill="#FBEFF4"/>
    <path d="M78 206 L66 184 Q78 170 98 170 L96 200 Z" fill="none" stroke="#E9C9D8" stroke-width="1"/>
    <path d="M72 188 L94 176" stroke="#E9C9D8" stroke-width="1"/>
    <path d="M80 190 L62 164 M84 186 L80 156 M88 188 L102 160 M86 190 L74 150" stroke="#7FA58A" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M70 172 Q62 170 60 164 Q68 164 72 170 Z" fill="#8FBC9C"/><path d="M92 170 Q100 166 102 160 Q94 162 90 168 Z" fill="#8FBC9C"/>
    <circle cx="60" cy="160" r="8" fill="#D8456F"/><path d="M55 159 Q58 153 64 156 Q66 160 61 162" fill="none" stroke="#F5A0BA" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="78" cy="152" r="9.5" fill="#E8628B"/><path d="M72 151 Q76 144 83 147 Q85 152 79 154" fill="none" stroke="#FFC2D4" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="98" cy="158" r="8" fill="#F28AA8"/><path d="M93 157 Q96 151 102 153 Q104 158 98 160" fill="none" stroke="#FFE0EA" stroke-width="1.4" stroke-linecap="round"/>
    <circle cx="70" cy="170" r="4" fill="#FFF3F6"/><circle cx="90" cy="168" r="3.6" fill="#FFF3F6"/><circle cx="86" cy="150" r="3" fill="#FFF3F6"/>
    <circle cx="84" cy="212" r="10" fill="url(#gSkin)"/>
    <path d="M76 208 Q84 204 92 208" fill="none" stroke="#D99A72" stroke-width="1.4" stroke-linecap="round"/>
    <!-- neck and head -->
    <path d="M120 108 L120 128 Q130 134 140 128 L140 108 Z" fill="#D99A72"/>
    <g class="g-hair"><path d="M94 80 Q88 48 110 36 Q130 28 152 36 Q172 46 168 84 Q164 70 154 64 Q140 62 128 60 Q112 60 104 70 Q98 74 94 80 Z" fill="url(#gHair)"/></g>
    <circle cx="97" cy="86" r="6.5" fill="#D99A72"/><circle cx="163" cy="86" r="6.5" fill="#D99A72"/>
    <path d="M96 84 Q98 88 96 90 M164 84 Q162 88 164 90" fill="none" stroke="#B57A58" stroke-width="1.2"/>
    <ellipse cx="130" cy="82" rx="34" ry="38" fill="url(#gSkin)"/>
    <g class="g-hair">
      <path d="M96 74 Q98 46 122 40 Q134 30 146 38 Q158 36 164 58 Q166 68 163 76 Q158 60 148 60 Q142 68 132 62 Q122 66 118 58 Q108 60 104 72 Q100 72 96 74 Z" fill="url(#gHair)"/>
      <path d="M136 36 Q142 26 152 30 Q148 34 146 40 Z" fill="url(#gHair)"/>
      <path d="M104 66 Q112 50 128 46" fill="none" stroke="#5C3F3D" stroke-width="2" stroke-linecap="round" opacity=".8"/>
      <path d="M134 44 Q146 42 156 56" fill="none" stroke="#5C3F3D" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>
      <path d="M120 56 Q126 50 134 52" fill="none" stroke="#5C3F3D" stroke-width="1.4" stroke-linecap="round" opacity=".6"/>
    </g>
    <path d="M110 68 Q118 62 126 67" fill="none" stroke="#2A1B19" stroke-width="3" stroke-linecap="round"/>
    <path d="M134 67 Q142 62 150 68" fill="none" stroke="#2A1B19" stroke-width="3" stroke-linecap="round"/>
    <g class="g-eye"><ellipse cx="118" cy="80" rx="6.2" ry="5.6" fill="#FFFDFC"/><circle cx="119" cy="80.6" r="3.7" fill="#3A2622"/><circle cx="119.4" cy="81" r="1.9" fill="#120B0A"/><circle cx="120.8" cy="78.8" r="1.3" fill="#fff"/></g>
    <g class="g-eye r"><ellipse cx="142" cy="80" rx="6.2" ry="5.6" fill="#FFFDFC"/><circle cx="143" cy="80.6" r="3.7" fill="#3A2622"/><circle cx="143.4" cy="81" r="1.9" fill="#120B0A"/><circle cx="144.8" cy="78.8" r="1.3" fill="#fff"/></g>
    <path d="M130 84 Q126 92 131 94" fill="none" stroke="#C98A64" stroke-width="2" stroke-linecap="round"/>
    <path d="M118 100 Q130 111 142 100" fill="none" stroke="#A8604B" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M121 101 Q130 108 139 101 Z" fill="#FFFDFC"/>
    <ellipse cx="111" cy="94" rx="6" ry="3.6" fill="#F08A9B" opacity=".45"/><ellipse cx="149" cy="94" rx="6" ry="3.6" fill="#F08A9B" opacity=".45"/>
    <!-- waving arm -->
    <g class="g-arm">
      <path d="M160 140 Q180 142 188 122 L198 96 L212 102 L200 134 Q190 160 164 156 Z" fill="url(#gHood)"/>
      <path d="M196 100 L212 106 L206 118 L190 112 Z" fill="#B23E67"/>
      <g class="g-hand">
        <circle cx="206" cy="94" r="10.5" fill="url(#gSkin)"/>
        <path d="M198 86 L196 76 M203 84 L203 72 M209 84 L211 72 M214 88 L219 80" stroke="#E6AD86" stroke-width="5" stroke-linecap="round"/>
        <path d="M198 86 L196 76 M203 84 L203 72 M209 84 L211 72 M214 88 L219 80" stroke="#F0BE99" stroke-width="3" stroke-linecap="round"/>
      </g>
    </g>
  </g>
  <!-- speech bubble -->
  <g class="g-bubble">
    <path d="M178 30 H236 Q244 30 244 38 V58 Q244 66 236 66 H200 L190 76 L192 66 H178 Q170 66 170 58 V38 Q170 30 178 30 Z" fill="#FFFDFC" stroke="#F3B6C9" stroke-width="1.2"/>
    <text x="207" y="53" text-anchor="middle" font-family="Instrument Serif, Georgia, serif" font-style="italic" font-size="16" fill="#B8496F">Hi, ${esc(CONFIG.herName)}</text>
  </g>
  ${hearts}
</g>
</svg>`;
    }

    // A map that slides behind a round window, so the planet turns.
    const LAND = `
<path d="M20 40 Q42 26 72 32 Q86 48 70 64 Q64 86 50 96 Q34 84 28 66 Q14 56 20 40 Z"/>
<path d="M66 16 Q82 12 86 24 Q80 36 68 32 Z"/>
<path d="M48 100 Q68 96 72 112 Q68 142 54 160 Q44 142 44 118 Z"/>
<path d="M96 46 Q116 38 128 50 Q124 62 112 66 Q120 82 124 102 Q122 132 108 148 Q94 132 92 104 Q86 80 96 64 Z"/>
<path d="M126 36 Q162 28 192 44 Q196 60 178 74 Q162 82 154 94 Q142 88 136 72 Q126 60 126 36 Z"/>
<path d="M160 118 Q178 112 186 126 Q182 140 166 140 Q154 132 160 118 Z"/>
<path d="M30 46 Q36 42 42 48 Q36 52 30 46 Z" opacity=".7"/>`;
    const CLOUDS = `
<ellipse cx="30" cy="60" rx="26" ry="7"/><ellipse cx="44" cy="54" rx="14" ry="5"/>
<ellipse cx="96" cy="30" rx="30" ry="6"/><ellipse cx="112" cy="36" rx="16" ry="5"/>
<ellipse cx="150" cy="96" rx="34" ry="7"/><ellipse cx="166" cy="90" rx="18" ry="5"/>
<ellipse cx="70" cy="130" rx="28" ry="6"/><ellipse cx="84" cy="124" rx="12" ry="4"/>
<ellipse cx="180" cy="150" rx="22" ry="5"/><ellipse cx="120" cy="166" rx="30" ry="6"/>
<ellipse cx="40" cy="104" rx="16" ry="4"/>`;
    function earth(u, marker) {
      const id = n => `${n}${u}`;
      return `<svg viewBox="0 0 200 200" aria-hidden="true">
<defs>
  <radialGradient id="${id('eo')}" cx=".36" cy=".32" r=".8"><stop offset="0" stop-color="#6FC3F0"/><stop offset=".55" stop-color="#2A74C2"/><stop offset="1" stop-color="#0E3A78"/></radialGradient>
  <linearGradient id="${id('el')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ECB72"/><stop offset=".6" stop-color="#5BA052"/><stop offset="1" stop-color="#3E7D42"/></linearGradient>
  <radialGradient id="${id('es')}" cx=".32" cy=".3" r=".9"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset=".8" stop-color="#021330" stop-opacity=".45"/><stop offset="1" stop-color="#010A1E" stop-opacity=".85"/></radialGradient>
  <radialGradient id="${id('eh')}" cx=".3" cy=".26" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id('ea')}" cx=".5" cy=".5" r=".5"><stop offset=".82" stop-color="#8FD0FF" stop-opacity="0"/><stop offset=".92" stop-color="#8FD0FF" stop-opacity=".55"/><stop offset="1" stop-color="#8FD0FF" stop-opacity="0"/></radialGradient>
  <clipPath id="${id('ec')}"><circle cx="100" cy="100" r="90"/></clipPath>
  <filter id="${id('eb')}"><feGaussianBlur stdDeviation="1.4"/></filter>
</defs>
<circle cx="100" cy="100" r="100" fill="url(#${id('ea')})"/>
<circle cx="100" cy="100" r="90" fill="url(#${id('eo')})"/>
<g clip-path="url(#${id('ec')})">
  <g class="earth-spin" fill="url(#${id('el')})" stroke="#2F6A3A" stroke-width=".8" stroke-opacity=".5">
    <g transform="translate(10 10)">${LAND}</g><g transform="translate(210 10)">${LAND}</g>
  </g>
  <rect x="0" y="6" width="200" height="12" fill="#F2F8FC" opacity=".92"/>
  <rect x="0" y="180" width="200" height="16" fill="#EAF3F8" opacity=".95"/>
  <g class="earth-clouds" fill="#fff" opacity=".78" filter="url(#${id('eb')})">
    <g transform="translate(0 10)">${CLOUDS}</g><g transform="translate(200 10)">${CLOUDS}</g>
  </g>
</g>
<circle cx="100" cy="100" r="90" fill="url(#${id('es')})"/>
<circle cx="100" cy="100" r="90" fill="url(#${id('eh')})"/>
<circle cx="100" cy="100" r="90" fill="none" stroke="#BFE4FF" stroke-opacity=".5" stroke-width="1.2"/>
${marker ? '' : ''}
</svg>`;
    }

    function jupiter(u) {
      const id = n => `${n}${u}`;
      const bands = [[0, 22, '#E9D7BC'], [22, 36, '#C8956A'], [36, 48, '#F1E3CD'], [48, 62, '#B9754F'], [62, 78, '#EBD6BA'], [78, 96, '#A65F3E'], [96, 112, '#F4E6D0'], [112, 128, '#C8915F'], [128, 142, '#EAD7BE'], [142, 158, '#B57452'], [158, 176, '#E7D2B6'], [176, 200, '#D2A77D']];
      let g = '';
      bands.forEach(([y0, y1, c], i) => {
        const w = 2.2 + (i % 3);
        const top = `M0 ${y0} ` + [40, 80, 120, 160, 200].map((x, k) => `Q${x - 20} ${y0 + (k % 2 ? w : -w)} ${x} ${y0}`).join(' ');
        const bot = ` L200 ${y1} ` + [160, 120, 80, 40, 0].map((x, k) => `Q${x + 20} ${y1 + (k % 2 ? -w : w)} ${x} ${y1}`).join(' ') + ' Z';
        g += `<path d="${top}${bot}" fill="${c}"/>`;
        g += `<path d="M0 ${y0 + (y1 - y0) * .5} Q50 ${y0 + (y1 - y0) * .35} 100 ${y0 + (y1 - y0) * .55} T200 ${y0 + (y1 - y0) * .45}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.6"/>`;
      });
      return `<svg viewBox="0 0 200 200" aria-hidden="true">
<defs>
  <clipPath id="${id('jc')}"><circle cx="100" cy="100" r="92"/></clipPath>
  <radialGradient id="${id('js')}" cx=".34" cy=".3" r=".9"><stop offset=".4" stop-color="#000" stop-opacity="0"/><stop offset=".78" stop-color="#3A1A08" stop-opacity=".35"/><stop offset="1" stop-color="#1E0C04" stop-opacity=".85"/></radialGradient>
  <radialGradient id="${id('jh')}" cx=".3" cy=".26" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="${id('jr')}" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#E8785C"/><stop offset=".7" stop-color="#C4503C"/><stop offset="1" stop-color="#9E3A2E"/></radialGradient>
</defs>
<g clip-path="url(#${id('jc')})">
  <g class="jup-bands">${g}</g>
  <g class="grs">
    <ellipse cx="124" cy="121" rx="20" ry="12" fill="#8E3528" opacity=".35"/>
    <ellipse cx="122" cy="120" rx="18" ry="10.5" fill="url(#${id('jr')})"/>
    <path d="M110 120 Q114 112 124 113 Q134 114 134 121 Q132 128 122 127 Q114 126 112 121" fill="none" stroke="#F3A48C" stroke-opacity=".6" stroke-width="1.4"/>
    <ellipse cx="120" cy="119" rx="8" ry="4" fill="#F2A58D" opacity=".35"/>
  </g>
  <ellipse cx="62" cy="86" rx="7" ry="3" fill="#fff" opacity=".4"/><ellipse cx="150" cy="150" rx="6" ry="2.6" fill="#fff" opacity=".35"/><ellipse cx="40" cy="146" rx="5" ry="2.4" fill="#fff" opacity=".3"/>
</g>
<circle cx="100" cy="100" r="92" fill="url(#${id('js')})"/>
<circle cx="100" cy="100" r="92" fill="url(#${id('jh')})"/>
</svg>`;
    }

    function sun(u) {
      const id = n => `${n}${u}`;
      let rays = '';
      for (let k = 0; k < 28; k++) rays += `<path d="M120 120 L${fx(120 + Math.cos((k / 28) * TAU - .05) * 120)} ${fx(120 + Math.sin((k / 28) * TAU - .05) * 120)} L${fx(120 + Math.cos((k / 28) * TAU + .05) * 120)} ${fx(120 + Math.sin((k / 28) * TAU + .05) * 120)} Z" fill="url(#${id('sr')})" opacity="${k % 2 ? .5 : .8}"/>`;
      const prom = (a, r1, r2) => { const c = Math.cos(a), s = Math.sin(a), c2 = Math.cos(a + .32), s2 = Math.sin(a + .32); return `<path d="M${fx(120 + c * 78)} ${fx(120 + s * 78)} Q${fx(120 + Math.cos(a + .16) * r2)} ${fx(120 + Math.sin(a + .16) * r2)} ${fx(120 + c2 * r1)} ${fx(120 + s2 * r1)}" fill="none" stroke="#FFB24A" stroke-width="3" stroke-linecap="round" opacity=".85"/>`; };
      return `<svg viewBox="0 0 240 240" aria-hidden="true">
<defs>
  <radialGradient id="${id('sc')}"><stop offset=".6" stop-color="#FFC56A" stop-opacity=".55"/><stop offset=".8" stop-color="#FF9F3A" stop-opacity=".2"/><stop offset="1" stop-color="#FF8A2A" stop-opacity="0"/></radialGradient>
  <linearGradient id="${id('sr')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFE39A" stop-opacity=".5"/><stop offset="1" stop-color="#FFB24A" stop-opacity="0"/></linearGradient>
  <radialGradient id="${id('sd')}" cx=".42" cy=".4" r=".7"><stop offset="0" stop-color="#FFF8D6"/><stop offset=".35" stop-color="#FFE176"/><stop offset=".72" stop-color="#FFA836"/><stop offset="1" stop-color="#F26A1E"/></radialGradient>
  <radialGradient id="${id('sl')}" cx=".5" cy=".5" r=".5"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#B83A05" stop-opacity=".55"/></radialGradient>
  <clipPath id="${id('sk')}"><circle cx="120" cy="120" r="80"/></clipPath>
  <filter id="${id('sg')}" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="3" seed="7"><animate attributeName="baseFrequency" values=".055;.062;.055" dur="9s" repeatCount="indefinite"/></feTurbulence><feColorMatrix values="0 0 0 0 1  0 0 0 0 .55  0 0 0 0 .1  0 0 0 .9 0"/></filter>
  <filter id="${id('sb')}"><feGaussianBlur stdDeviation="2.5"/></filter>
</defs>
<circle class="sun-corona" cx="120" cy="120" r="120" fill="url(#${id('sc')})"/>
<g class="sun-rays">${rays}</g>
<g class="sun-prom" filter="url(#${id('sb')})">${prom(-.6, 92, 100)}${prom(2.3, 94, 104)}${prom(3.9, 90, 98)}</g>
<circle cx="120" cy="120" r="80" fill="url(#${id('sd')})"/>
<g clip-path="url(#${id('sk')})"><rect x="40" y="40" width="160" height="160" filter="url(#${id('sg')})" opacity=".55" style="mix-blend-mode:multiply"/></g>
<circle cx="120" cy="120" r="80" fill="url(#${id('sl')})"/>
<circle cx="96" cy="98" r="7" fill="#C84F0C" opacity=".35"/><circle cx="104" cy="104" r="3.5" fill="#C84F0C" opacity=".4"/><circle cx="148" cy="136" r="5" fill="#C84F0C" opacity=".32"/>
</svg>`;
    }

    function solar(u) {
      const id = n => `${n}${u}`;
      const P = [
        ['Mercury', 30, 2.2, '#C9B8A8', 6], ['Venus', 46, 3.4, '#E9C79A', 10], ['Earth', 62, 3.6, '#4F93E0', 16], ['Mars', 80, 2.8, '#D4674A', 28],
        ['Jupiter', 128, 11, '#D9B48C', 90], ['Saturn', 152, 9, '#E7D2A8', 150], ['Uranus', 172, 6, '#9FDCE6', 260], ['Neptune', 190, 6, '#4C6FE0', 420],
      ];
      let orbits = '', planets = '';
      P.forEach(([name, r, s, c, dur], i) => {
        orbits += `<circle cx="200" cy="200" r="${r}" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".8"/>`;
        let body = `<circle cx="${200 + r}" cy="200" r="${s}" fill="${c}"/>`;
        if (name === 'Jupiter') body += `<path d="M${200 + r - 9} 196 h18 M${200 + r - 10} 201 h20 M${200 + r - 8} 206 h16" stroke="#A86B45" stroke-width="2" stroke-opacity=".6"/>`;
        if (name === 'Saturn') body = `<ellipse cx="${200 + r}" cy="200" rx="17" ry="5" fill="none" stroke="#D9C39A" stroke-width="2.4" transform="rotate(-18 ${200 + r} 200)"/>` + body;
        if (name === 'Earth') body += `<circle cx="${200 + r + 6}" cy="196" r="1" fill="#DDD"/>`;
        body += `<circle cx="${200 + r - s * .3}" cy="${200 - s * .3}" r="${s * .45}" fill="#fff" opacity=".25"/>`;
        planets += `<g class="orb" style="--dur:${dur}s;--dl:${-(i * 7.3 % dur)}s">${body}</g>`;
      });
      let belt = '', stars = '';
      for (let k = 0; k < 170; k++) { const a = rand(0, TAU), r = rand(96, 112); belt += `<circle cx="${fx(200 + Math.cos(a) * r)}" cy="${fx(200 + Math.sin(a) * r)}" r="${rand(.4, 1).toFixed(1)}" fill="#D8C8B8" opacity=".7"/>`; }
      for (let k = 0; k < 90; k++) stars += `<circle cx="${fx(rand(0, 400))}" cy="${fx(rand(0, 400))}" r="${rand(.3, 1).toFixed(1)}" fill="#fff" opacity="${rand(.3, .9).toFixed(2)}"/>`;
      return `<svg viewBox="0 0 400 400" aria-hidden="true">
<defs><radialGradient id="${id('ss')}"><stop offset="0" stop-color="#FFF6D0"/><stop offset=".5" stop-color="#FFC14A"/><stop offset="1" stop-color="#FF8A2A" stop-opacity="0"/></radialGradient></defs>
${stars}${orbits}${belt}
<circle class="ss-sun" cx="200" cy="200" r="20" fill="url(#${id('ss')})"/>
<circle cx="200" cy="200" r="9" fill="#FFE27A"/>
${planets}
</svg>`;
    }

    function galaxyCanvas(size = 640) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      const cx = size / 2, cy = size / 2, R = size * .46;
      const haze = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      haze.addColorStop(0, 'rgba(255,230,200,.5)'); haze.addColorStop(.25, 'rgba(190,170,255,.22)'); haze.addColorStop(.7, 'rgba(150,130,230,.08)'); haze.addColorStop(1, 'rgba(120,100,200,0)');
      g.fillStyle = haze; g.beginPath(); g.ellipse(cx, cy, R, R * .96, 0, 0, TAU); g.fill();
      const arm = (phase, N, dust) => {
        for (let i = 0; i < N; i++) {
          const th = Math.pow(Math.random(), .8) * 3.6 * Math.PI;
          const r = 22 * Math.exp(.21 * th);
          if (r > R) continue;
          const spread = 6 + r * .13;
          const off = (Math.random() + Math.random() + Math.random() - 1.5) * spread;
          const a = th + phase;
          const x = cx + Math.cos(a) * r - Math.sin(a) * off, y = cy + Math.sin(a) * r + Math.cos(a) * off;
          const near = Math.abs(off) < spread * .35;
          if (dust && !near && Math.random() < .25) { g.fillStyle = 'rgba(25,10,40,.35)'; g.beginPath(); g.arc(x + Math.cos(a + 1.2) * 6, y + Math.sin(a + 1.2) * 6, rand(1.5, 4), 0, TAU); g.fill(); continue; }
          const young = near && Math.random() < .55;
          const col = young ? [190 + rand(0, 40), 215 + rand(0, 30), 255] : Math.random() < .12 ? [255, 190 + rand(0, 40), 220] : [255, 240 + rand(0, 15), 200 + rand(0, 40)];
          const s = young ? rand(.5, 1.7) : rand(.3, 1.1);
          g.fillStyle = `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${rand(.45, 1).toFixed(2)})`;
          g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
          if (young && Math.random() < .06) { const n = g.createRadialGradient(x, y, 0, x, y, 7); n.addColorStop(0, 'rgba(255,150,200,.35)'); n.addColorStop(1, 'rgba(255,150,200,0)'); g.fillStyle = n; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill(); }
        }
      };
      arm(0, 3600, true); arm(Math.PI, 3600, true); arm(Math.PI / 2, 900, false); arm(-Math.PI / 2, 900, false);
      for (let i = 0; i < 2200; i++) {
        const a = rand(0, TAU), r = Math.pow(Math.random(), .55) * R;
        g.fillStyle = `rgba(255,245,225,${rand(.15, .6).toFixed(2)})`;
        g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * .95, rand(.3, .9), 0, TAU); g.fill();
      }
      const core = g.createRadialGradient(cx, cy, 0, cx, cy, 72);
      core.addColorStop(0, 'rgba(255,250,230,1)'); core.addColorStop(.25, 'rgba(255,226,180,.85)'); core.addColorStop(.6, 'rgba(255,200,160,.3)'); core.addColorStop(1, 'rgba(255,190,150,0)');
      g.fillStyle = core; g.beginPath(); g.ellipse(cx, cy, 72, 52, .4, 0, TAU); g.fill();
      const sunTh = 2.1, sunR = 22 * Math.exp(.21 * sunTh) + 2;
      return { canvas: c, sun: { x: (cx + Math.cos(sunTh) * sunR) / size, y: (cy + Math.sin(sunTh) * sunR) / size } };
    }

    function universeCanvas(size = 640) {
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const g = c.getContext('2d');
      const cx = size / 2, cy = size / 2, R = size * .47;
      g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
      const bg = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      bg.addColorStop(0, '#1E1040'); bg.addColorStop(.7, '#120A28'); bg.addColorStop(1, '#070312');
      g.fillStyle = bg; g.fillRect(0, 0, size, size);
      for (let i = 0; i < 2600; i++) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R; g.fillStyle = `rgba(${200 + rand(0, 55) | 0},${170 + rand(0, 60) | 0},255,${rand(.15, .5).toFixed(2)})`; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, rand(.3, .9), 0, TAU); g.fill(); }
      const nodes = [];
      for (let i = 0; i < 150; i++) { const a = rand(0, TAU), r = Math.sqrt(Math.random()) * R * .96; nodes.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
      g.lineCap = 'round';
      nodes.forEach(n => {
        const near = nodes.map(m => ({ m, d: Math.hypot(m.x - n.x, m.y - n.y) })).filter(o => o.d > 0).sort((a, b) => a.d - b.d).slice(0, 3);
        near.forEach(({ m, d }) => {
          const mx = (n.x + m.x) / 2 + (m.y - n.y) * .18, my = (n.y + m.y) / 2 - (m.x - n.x) * .18;
          const grad = g.createLinearGradient(n.x, n.y, m.x, m.y);
          grad.addColorStop(0, 'rgba(200,160,255,.5)'); grad.addColorStop(.5, 'rgba(160,120,230,.14)'); grad.addColorStop(1, 'rgba(200,160,255,.5)');
          g.strokeStyle = grad; g.lineWidth = clamp(70 / d, .6, 2.6);
          g.beginPath(); g.moveTo(n.x, n.y); g.quadraticCurveTo(mx, my, m.x, m.y); g.stroke();
        });
      });
      nodes.forEach(n => {
        const k = 3 + (Math.random() * 6 | 0);
        for (let i = 0; i < k; i++) {
          const x = n.x + rand(-9, 9), y = n.y + rand(-9, 9), r = rand(1.2, 3.2);
          const pink = Math.random() < .35;
          const gl = g.createRadialGradient(x, y, 0, x, y, r * 2.2);
          gl.addColorStop(0, pink ? 'rgba(255,215,240,.95)' : 'rgba(235,225,255,.95)'); gl.addColorStop(.4, pink ? 'rgba(255,150,200,.45)' : 'rgba(180,160,255,.45)'); gl.addColorStop(1, 'rgba(180,160,255,0)');
          g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 2.2, 0, TAU); g.fill();
        }
      });
      g.restore();
      const limb = g.createRadialGradient(cx, cy, R * .7, cx, cy, R);
      limb.addColorStop(0, 'rgba(120,80,200,0)'); limb.addColorStop(1, 'rgba(140,100,230,.45)');
      g.fillStyle = limb; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(210,180,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      return c;
    }

    const BUBBLES = [[50, 50, 38, 'rgba(255,150,200,.18)', 1], [20, 28, 22, 'rgba(140,170,255,.2)', 0], [80, 24, 18, 'rgba(255,214,150,.2)', 0], [16, 72, 17, 'rgba(170,255,230,.16)', 0], [84, 74, 24, 'rgba(210,160,255,.2)', 0], [50, 12, 13, 'rgba(255,180,220,.2)', 0], [48, 90, 14, 'rgba(160,220,255,.18)', 0], [90, 50, 11, 'rgba(255,200,160,.2)', 0], [10, 48, 10, 'rgba(230,180,255,.2)', 0]];
    function multiverse(webUrl, small) {
      return `<div class="mv">` + BUBBLES.map(([x, y, s, tint, ours], i) =>
        `<div class="bubble${ours ? ' is-ours' : ''}" style="--x:${x}%;--y:${y}%;--s:${s}%;--tint:radial-gradient(circle at 40% 35%, ${tint}, rgba(0,0,0,0) 70%);--web:url(${webUrl});--dur:${(6 + i % 4 * 1.3).toFixed(1)}s;--dl:${(-i * .9).toFixed(1)}s"></div>`).join('') +
        (small ? '' : `<div class="cos-marker" style="--x:50%;--y:50%"><span>ours</span></div>`) + `</div>`;
    }

    function heart(u) {
      const id = n => `${n}${u}`;
      return `<div class="heart-glow"></div><svg class="big-heart" viewBox="0 0 24 24" aria-hidden="true">
<defs>
  <radialGradient id="${id('hg')}" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#FFB9CF"/><stop offset=".45" stop-color="#F0618F"/><stop offset="1" stop-color="#A8255A"/></radialGradient>
  <radialGradient id="${id('hi')}" cx=".5" cy=".55" r=".5"><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#6A1238" stop-opacity=".45"/></radialGradient>
  <filter id="${id('hs')}" x="-.3" y="-.3" width="1.6" height="1.6"><feGaussianBlur stdDeviation=".5"/></filter>
</defs>
<path d="${HEART_D}" fill="#8E1E4D" opacity=".6" filter="url(#${id('hs')})" transform="translate(0 .6)"/>
<path d="${HEART_D}" fill="url(#${id('hg')})"/>
<path d="${HEART_D}" fill="url(#${id('hi')})"/>
<ellipse cx="8.2" cy="8" rx="2.4" ry="1.5" transform="rotate(-28 8.2 8)" fill="#fff" opacity=".55"/>
<ellipse cx="6.8" cy="9.6" rx=".7" ry=".45" transform="rotate(-28 6.8 9.6)" fill="#fff" opacity=".5"/>
</svg>`;
    }

    return { guy, earth, jupiter, sun, solar, galaxyCanvas, universeCanvas, multiverse, heart };
  })();

  const Cosmos = (() => {
    const stage = $('#cosmos-stage');
    const EARTH_KM = 12742, JUP_KM = 139820, SUN_KM = 1391000;
    let galaxy = null, universe = null, webUrl = '', idx = 0, busy = false, counter = 0, fillRaf = 0, lastWheel = 0;
    const layers = [];

    const STAGES = [
      { name: CONFIG.fromName, stat: 'Just one of me', line: 'Hi. This is where we start. Now watch what happens when we zoom out.', mood: 'day' },
      { name: 'Earth', stat: '12,742 km across', line: 'Home to 8 billion people. I only need one of them.', mood: 'space' },
      { name: 'Jupiter', stat: '139,820 km across', count: { to: 1321, text: n => `${n} Earths fit inside` }, line: '139,820 km across, eleven Earths wide. That little blue one is ours.', mood: 'space' },
      { name: 'The Sun', stat: '1.39 million km across', count: { to: 1300000, text: n => `${n} Earths fit inside` }, line: '1.39 million km across. About a thousand Jupiters, and Earth is a speck beside it.', mood: 'space' },
      { name: 'The Solar System', stat: 'About 9 billion km across', line: 'Light takes over 8 hours to cross it. The Sun, 99.8% of everything here, is a dot.', mood: 'space' },
      { name: 'The Milky Way', stat: '100,000 light-years across', count: { to: 200000000000, text: n => `${n} stars like our Sun` }, line: '100,000 light-years across. Our whole solar system is one point of light, out on an arm.', mood: 'space' },
      { name: 'The observable universe', stat: '93 billion light-years across', count: { to: 2000000000000, text: n => `${n} galaxies` }, line: '93 billion light-years across. The Milky Way is smaller than this dot.', mood: 'space' },
      { name: 'The multiverse', stat: 'Nobody knows how big', line: 'Maybe endless universes, each with its own stars. Maybe just ours. Either way…', mood: 'space' },
      { name: 'My love for you', stat: 'Bigger than all of it', line: `Every universe there ever was fits inside, with room to spare. Happy birthday, ${CONFIG.herName}.`, mood: 'space' },
    ];

    const cmp = (w, inner, label, cls = '') => `<div class="cmp-item"><div class="cmp-obj ${cls}" style="--w:${w}">${inner}</div><span class="cmp-label">${label}</span></div>`;

    function buildLayer(i) {
      const el = document.createElement('div');
      el.className = 'cos-layer is-far';
      let big = '', extra = '', bigSize = '62%';
      switch (i) {
        case 0: big = Art.guy(); bigSize = '84%'; break;
        case 1:
          big = Art.earth('big') + `<div class="cos-marker" style="--x:63%;--y:46%"><i></i><span>us</span></div>`;
          bigSize = '66%';
          break;
        case 2: {
          const S = .66;
          bigSize = `${S * 100}%`;
          big = Art.jupiter('big') + `<canvas class="cos-fill" data-n="1321" data-kind="earth"></canvas>`;
          extra = cmp(`${(S * 100 * EARTH_KM / JUP_KM).toFixed(1)}%`, Art.earth('cmpA'), 'Earth', '');
          break;
        }
        case 3: {
          const S = .74;
          bigSize = `${S * 100}%`;
          big = Art.sun('big') + `<canvas class="cos-fill" data-n="1000" data-kind="jupiter" data-r=".667"></canvas>`;
          extra = cmp(`${(S * 100 * JUP_KM / SUN_KM).toFixed(1)}%`, Art.jupiter('cmpB'), 'Jupiter') + cmp(`${(S * 100 * EARTH_KM / SUN_KM).toFixed(2)}%`, '', 'Earth', 'is-dot');
          break;
        }
        case 4: big = Art.solar('big'); bigSize = '96%'; break;
        case 5: {
          if (!galaxy) galaxy = Art.galaxyCanvas();
          big = `<div class="turn" style="--dur:420s;position:absolute;inset:0"><img src="${galaxy.canvas.toDataURL()}" alt="" style="position:absolute;inset:0;width:100%;height:100%"><div class="cos-marker" style="--x:${(galaxy.sun.x * 100).toFixed(1)}%;--y:${(galaxy.sun.y * 100).toFixed(1)}%"><i></i><span>our solar system</span></div></div>`;
          bigSize = '96%';
          break;
        }
        case 6: {
          if (!universe) { universe = Art.universeCanvas(); webUrl = universe.toDataURL('image/jpeg', .82); }
          big = `<div class="turn turn-r" style="--dur:600s;position:absolute;inset:0"><img src="${universe.toDataURL()}" alt="" style="position:absolute;inset:0;width:100%;height:100%"></div><div class="cos-marker" style="--x:50%;--y:50%"><i></i><span>the Milky Way</span></div>`;
          bigSize = '88%';
          break;
        }
        case 7: {
          if (!universe) { universe = Art.universeCanvas(); webUrl = universe.toDataURL('image/jpeg', .82); }
          big = Art.multiverse(webUrl, false);
          bigSize = '100%';
          break;
        }
        case 8: {
          if (!universe) { universe = Art.universeCanvas(); webUrl = universe.toDataURL('image/jpeg', .82); }
          big = Art.heart('big');
          bigSize = '66%';
          extra = cmp('40%', `<div class="cmp-mv">${Art.multiverse(webUrl, true)}</div>`, 'Everything that exists', 'is-glow');
          break;
        }
        default: break;
      }
      el.innerHTML = `<div class="cos-big" style="--big:${bigSize}">${big}</div>${extra ? `<div class="cos-cmp">${extra}</div>` : ''}`;
      stage.append(el);
      layers[i] = el;
      return el;
    }
    const layer = i => layers[i] || buildLayer(i);

    // Pack N little planets inside the big one, filling from the centre outwards.
    function packDots(R, N) {
      let r = R * Math.sqrt(.9069 / N) * .98;
      for (let tries = 0; tries < 12; tries++) {
        const pts = [], dy = r * Math.sqrt(3);
        for (let y = -R; y <= R; y += dy) {
          const row = Math.round(y / dy);
          for (let x = -R + (row % 2 ? r : 0); x <= R; x += 2 * r) if (Math.hypot(x, y) <= R - r) pts.push([x, y]);
        }
        if (pts.length >= N) { pts.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])); return { r, pts: pts.slice(0, N) }; }
        r *= .97;
      }
      return { r, pts: [] };
    }
    function dotSprite(kind, r) {
      const s = Math.ceil(r * 2) + 4, c = document.createElement('canvas');
      c.width = c.height = s;
      const g = c.getContext('2d'), m = s / 2;
      const gr = g.createRadialGradient(m - r * .5, m - r * .5, 0, m, m, r);
      if (kind === 'earth') { gr.addColorStop(0, '#9FD8FF'); gr.addColorStop(.6, '#2E7BD0'); gr.addColorStop(1, '#0D3B7C'); }
      else { gr.addColorStop(0, '#F7E6CC'); gr.addColorStop(.55, '#B9774A'); gr.addColorStop(1, '#5E2A14'); }
      g.fillStyle = gr; g.beginPath(); g.arc(m, m, r, 0, TAU); g.fill();
      if (kind === 'earth') { g.fillStyle = 'rgba(120,200,110,.9)'; g.beginPath(); g.arc(m + r * .2, m - r * .15, r * .38, 0, TAU); g.fill(); }
      else { g.strokeStyle = 'rgba(120,60,30,.55)'; g.lineWidth = Math.max(.6, r * .18); g.beginPath(); g.moveTo(m - r * .8, m - r * .25); g.lineTo(m + r * .8, m - r * .25); g.moveTo(m - r * .9, m + r * .25); g.lineTo(m + r * .9, m + r * .25); g.stroke(); }
      return c;
    }
    function runFill(el, onCount) {
      const c = el.querySelector('canvas.cos-fill');
      if (!c) return;
      cancelAnimationFrame(fillRaf);
      const big = c.parentElement, size = big.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = c.height = Math.round(size * dpr);
      const g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const N = Number(c.dataset.n), R = size / 2 * Number(c.dataset.r || .92);
      const { r, pts } = packDots(R, N);
      const sp = dotSprite(c.dataset.kind, r * dpr), sw = sp.width / dpr;
      const start = performance.now(), dur = reduceMotion ? 1 : 2800;
      const tick = now => {
        const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
        const n = Math.round(e * pts.length);
        g.clearRect(0, 0, size, size);
        g.globalAlpha = p < 1 ? .82 : .55;
        for (let i = 0; i < n; i++) g.drawImage(sp, size / 2 + pts[i][0] - sw / 2, size / 2 + pts[i][1] - sw / 2, sw, sw);
        if (onCount) onCount(p);
        if (p < 1) fillRaf = requestAnimationFrame(tick);
      };
      fillRaf = requestAnimationFrame(tick);
    }

    function countUp(to, text, dur = 2800) {
      cancelAnimationFrame(counter);
      const el = $('#cos-stat'), start = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
        let v = Math.round(to * e);
        if (to >= 1e9) v = Math.round(v / 1e8) * 1e8;
        else if (to >= 1e5) v = Math.round(v / 1e3) * 1e3;
        el.textContent = text(p >= 1 ? to.toLocaleString('en-US') : v.toLocaleString('en-US'));
        if (p < 1) counter = requestAnimationFrame(tick);
      };
      counter = requestAnimationFrame(tick);
    }

    function describe(i, instant) {
      const s = STAGES[i], info = $('#cosmos-info');
      const apply = () => {
        $('#cos-step').textContent = `${i + 1} of ${STAGES.length}`;
        $('#cos-name').textContent = s.name;
        $('#cos-line').textContent = s.line;
        $('#cos-stat').textContent = s.count ? s.count.text(instant ? s.count.to.toLocaleString('en-US') : '0') : s.stat;
        info.classList.remove('is-swap');
        $('#cos-live').textContent = `${s.name}. ${s.stat}. ${s.line}`;
      };
      if (instant) { apply(); return; }
      info.classList.add('is-swap');
      setTimeout(apply, 360);
    }

    function enterStage(i) {
      const s = STAGES[i], el = layer(i);
      document.body.dataset.mood = s.mood;
      Clouds.setMood(s.mood);
      Sky.setMood(s.mood);
      $('#cos-in').classList.toggle('is-hidden', i === 0);
      $('#cos-out').classList.toggle('is-hidden', i === STAGES.length - 1);
      $('#cosmos-sub').textContent = i === 0 ? 'Let’s zoom out and find out. Starting with me.' : i === STAGES.length - 1 ? 'And that is how much.' : 'Keep zooming out';
      setTimeout(() => {
        if (idx !== i) return;
        if (s.count) {
          if (el.querySelector('canvas.cos-fill')) {
            const c = el.querySelector('canvas.cos-fill'), per = s.count.to / Number(c.dataset.n);
            runFill(el, p => {
              const e = 1 - Math.pow(1 - p, 3);
              let v = Math.round(e * s.count.to);
              if (s.count.to >= 1e5) v = Math.round(v / 1e3) * 1e3;
              $('#cos-stat').textContent = s.count.text((p >= 1 ? s.count.to : v).toLocaleString('en-US'));
            });
            void per;
          } else countUp(s.count.to, s.count.text);
        }
        if (i === STAGES.length - 1) {
          const o = centerOf(el.querySelector('.big-heart'));
          FX.hearts(o.x, o.y, 44, 1.3);
          FX.sparkles(o.x, o.y, 30, 1.4);
          Sound.sfx('chime');
          unlock('cosmos');
          $('#cos-out').classList.add('is-hidden');
        }
      }, reduceMotion ? 50 : 900);
    }

    async function zoom(dir) {
      const to = idx + dir;
      if (busy || to < 0 || to >= STAGES.length) return;
      busy = true;
      const from = layer(idx), next = layer(to);
      cancelAnimationFrame(fillRaf);
      cancelAnimationFrame(counter);
      Sound.sfx('whoosh');
      Clouds.gust(5);
      const o = centerOf(stage);
      FX.sparkles(o.x, o.y, 14, 1.1);
      next.classList.remove('is-off');
      next.classList.remove('is-active', 'is-out', 'is-far');
      next.classList.add(dir > 0 ? 'is-far' : 'is-out');
      void next.offsetWidth;
      from.classList.remove('is-active');
      from.classList.add(dir > 0 ? 'is-out' : 'is-far');
      requestAnimationFrame(() => { next.classList.remove('is-far', 'is-out'); next.classList.add('is-active'); });
      if (dir < 0 && idx === STAGES.length - 1) lock('cosmos');
      idx = to;
      describe(to);
      enterStage(to);
      await sleep(reduceMotion ? 50 : 1300);
      from.classList.add('is-off');
      busy = false;
    }

    $('#cos-out').addEventListener('click', () => zoom(1));
    $('#cos-in').addEventListener('click', () => zoom(-1));
    stage.addEventListener('wheel', e => {
      if (Math.abs(e.deltaY) < 8 || performance.now() - lastWheel < 1500) return;
      lastWheel = performance.now();
      zoom(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });
    stage.addEventListener('click', e => { if (e.target.closest('.cos-layer') && idx < STAGES.length - 1) zoom(1); });

    function start() {
      const el = layer(idx);
      layers.forEach((l, k) => { if (l && k !== idx) l.classList.add('is-off'); });
      el.classList.remove('is-off', 'is-far', 'is-out');
      el.classList.add('is-active');
      describe(idx, true);
      enterStage(idx);
    }
    function reset() {
      cancelAnimationFrame(fillRaf);
      cancelAnimationFrame(counter);
      idx = 0;
      layers.forEach((l, k) => { if (!l) return; l.classList.remove('is-active', 'is-out'); l.classList.add('is-far', 'is-off'); if (k === 0) l.classList.remove('is-off'); });
      lock('cosmos');
    }
    return { start, reset, zoom, get idx() { return idx; } };
  })();
  enter.cosmos = () => Cosmos.start();

  /* =============================================================
     6. Roses, hearts and wishes
     ============================================================= */

  const garden = { roses: [], roseCount: 0, heartCount: 0, wishIdx: 0, autoPlanted: false, frontY: () => 0, h: 0, hintSeen: false, holdTip: false };
  const ROSE_SETS = [
    { dk: '#A8325A', md: '#D2557E', lt: '#EE8AA9', dp: '#86244A' },
    { dk: '#DB7D9C', md: '#F2AFC4', lt: '#FFE0EA', dp: '#C4628A' },
    { dk: '#E8BFCD', md: '#FFF1F5', lt: '#FFFFFF', dp: '#DDA2B8' },
    { dk: '#D9707A', md: '#F4A196', lt: '#FFD2C6', dp: '#BD5560' },
  ];
  const ROSE_SVG = `<svg viewBox="0 0 60 110" aria-hidden="true">
    <path class="r-stem" d="M30 44C27 62 34 80 30 108"/>
    <path class="r-leaf r-leaf-l" d="M30 72C19 63 10 67 7 73 15 78 24 77 30 72Z"/>
    <path class="r-leaf r-leaf-r" d="M31 86C42 77 50 80 53 86 46 92 38 92 31 86Z"/>
    <g class="r-bloom">
      <path class="r-dk" d="M30 12C15 9 6 22 11 35 15 46 26 48 30 46Z"/>
      <path class="r-dk" d="M30 12C45 9 54 22 49 35 45 46 34 48 30 46Z"/>
      <path class="r-dp" d="M30 13C21 15 20 29 30 31 40 29 39 15 30 13Z"/>
      <path class="r-sw" d="M24 23C25 18 34 17 36 23 37 27 31 29 28 26"/>
      <path class="r-md" d="M11 29C11 44 21 52 30 52 39 52 49 44 49 29 43 37 37 40 30 40 23 40 17 37 11 29Z"/>
      <path class="r-lt" d="M13 31C15 43 23 50 32 51 26 45 21 39 13 31Z"/>
      <path class="r-sh" d="M47 31C45 41 39 47 33 50 39 43 43 37 47 31Z"/>
    </g></svg>`;

  function drawHills() {
    const g = $('#ground'), svg = $('#hills');
    const w = g.clientWidth, h = g.clientHeight;
    if (!w || !h) return;
    garden.h = h;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    const curve = (y0, amp, ph, k) => xx => y0 + Math.sin(ph + xx / k) * amp + Math.sin(ph * 2 + xx / (k * .37)) * amp * .25;
    const backY = curve(h * .14, h * .05, 1.3, w / 5);
    const frontY = curve(h * .3, h * .04, 4.1, w / 4.2);
    garden.frontY = frontY;
    const path = fn => {
      const steps = Math.ceil(w / 18);
      let d = `M0 ${h} L0 ${fn(0).toFixed(1)}`;
      for (let i = 1; i <= steps; i++) { const xx = (i * w) / steps; d += ` L${xx.toFixed(1)} ${fn(xx).toFixed(1)}`; }
      return d + ` L${w} ${h}Z`;
    };
    let tufts = '';
    for (let xx = 14; xx < w; xx += rand(26, 48)) {
      const y = frontY(xx) + rand(4, h * .5);
      tufts += `<path class="tuft" d="M${xx.toFixed(1)} ${y.toFixed(1)}l-3-7M${(xx + 2).toFixed(1)} ${y.toFixed(1)}l0-9M${(xx + 4).toFixed(1)} ${y.toFixed(1)}l3-6"/>`;
    }
    let dots = '';
    for (let k = 0; k < Math.round(w / 30); k++) {
      const xx = rand(0, w), y = frontY(xx) + rand(8, h * .6);
      dots += `<circle cx="${xx.toFixed(1)}" cy="${y.toFixed(1)}" r="${rand(1.4, 2.4).toFixed(1)}" fill="${pick(['#FFFFFF', '#F7BCD0', '#FFE6A8'])}" opacity=".9"/>`;
    }
    svg.innerHTML = `<path d="${path(backY)}" fill="url(#hillBack)"/><path d="${path(frontY)}" fill="url(#hillFront)"/>${tufts}${dots}`;
  }

  function layoutGarden() {
    const ui = $('#garden-ui'), sky = $('#lantern-sky'), ground = $('#ground');
    const uiBottom = ui.offsetTop + ui.offsetHeight;
    const gTop = ground.offsetTop + ground.offsetHeight * .18;
    let top = uiBottom + 6, height = gTop - top;
    if (height < 150) { top = Math.max(70, uiBottom - 90); height = Math.max(110, gTop - top); }
    sky.style.top = `${top}px`;
    sky.style.height = `${height}px`;
    drawHills();
  }

  const SPOTS = [[10, 12], [86, 6], [28, 50], [70, 38], [90, 64], [50, 8]];
  function buildLanterns() {
    const sky = $('#lantern-sky');
    SPOTS.forEach(([lx, ly]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lantern';
      b.setAttribute('aria-label', 'Open a wish lantern');
      b.style.setProperty('--x', `${lx}%`);
      b.style.setProperty('--y', `${ly}%`);
      b.style.setProperty('--dur', `${rand(5.5, 8.5).toFixed(2)}s`);
      b.style.setProperty('--delay', `${(-rand(0, 6)).toFixed(2)}s`);
      b.innerHTML = '<svg viewBox="0 0 40 58" aria-hidden="true"><use href="#i-lantern-full"/></svg>';
      b.addEventListener('click', () => openWish(b));
      sky.append(b);
    });
  }

  let activeLantern = null;
  function openWish(lantern) {
    if (lantern.classList.contains('is-released')) return;
    activeLantern = lantern;
    lantern.classList.add('is-lit');
    $('#wish-text').textContent = CONFIG.wishes[garden.wishIdx % CONFIG.wishes.length];
    garden.wishIdx++;
    Sound.sfx('chime');
    const o = centerOf(lantern);
    FX.sparkles(o.x, o.y, 16, 1);
    Modal.open($('#wish-modal'), $('#wish-release'), releaseLantern);
  }
  function releaseLantern() {
    const l = activeLantern;
    activeLantern = null;
    if (!l) return;
    l.classList.remove('is-lit');
    l.classList.add('is-released');
    const o = centerOf(l);
    FX.sparkles(o.x, o.y, 10, .7);
    Sound.sfx('tink');
    setTimeout(() => {
      l.style.setProperty('--x', `${rand(8, 92).toFixed(1)}%`);
      l.style.setProperty('--y', `${rand(4, 66).toFixed(1)}%`);
      l.classList.remove('is-released');
      l.classList.add('is-arriving');
      setTimeout(() => l.classList.remove('is-arriving'), 2500);
    }, 4200);
  }
  $('#wish-release').addEventListener('click', () => Modal.close());

  function updateTally() {
    const r = garden.roseCount, h = garden.heartCount;
    $('#tally').textContent = `${r} ${r === 1 ? 'rose' : 'roses'} and ${h.toLocaleString()} ${h === 1 ? 'heart' : 'hearts'}, all for you`;
  }
  function hideHint() {
    if (garden.hintSeen) return;
    garden.hintSeen = true;
    $('#ground-hint').classList.add('is-hidden');
  }
  function plantRose(x, y) {
    const bed = $('#rose-bed');
    if (garden.roses.length >= 40) {
      const old = garden.roses.shift();
      old.classList.add('is-wilting');
      setTimeout(() => old.remove(), 750);
    }
    const h = garden.h || $('#ground').clientHeight;
    const s = .62 + clamp(y / h, 0, 1) * .55;
    const set = pick(ROSE_SETS);
    const el = document.createElement('div');
    el.className = 'rose';
    el.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;z-index:${Math.round(y)};--s:${s.toFixed(2)};--tilt:${rand(-9, 9).toFixed(1)}deg;--sway:${rand(3.5, 5.5).toFixed(2)}s;--dk:${set.dk};--md:${set.md};--lt:${set.lt};--dp:${set.dp}`;
    el.innerHTML = `<div class="rose-sway">${ROSE_SVG}</div>`;
    bed.append(el);
    garden.roses.push(el);
    garden.roseCount++;
    updateTally();
    Sound.sfx('bloom');
    const gr = $('#ground').getBoundingClientRect();
    const bloomY = gr.top + y - el.offsetHeight * .8;
    setTimeout(() => FX.sparkles(gr.left + x, bloomY, 9, .7), 900);
    if (garden.roseCount > 3) hideHint();
    if (garden.roseCount === 12) setTimeout(() => toast('A dozen roses, just for you'), 1000);
    if (garden.roseCount === 40) setTimeout(() => toast('A whole garden. You deserve every single one'), 1000);
  }
  function roseSpot(xx) {
    const h = garden.h || $('#ground').clientHeight;
    const minY = garden.frontY(xx) + 14;
    return { minY, maxY: Math.max(minY + 4, h - 86) };
  }
  $('#ground').addEventListener('click', e => {
    if (e.target.closest('button')) return;
    const r = e.currentTarget.getBoundingClientRect();
    const xx = clamp(e.clientX - r.left, 10, r.width - 10);
    const { minY, maxY } = roseSpot(xx);
    plantRose(xx, clamp(e.clientY - r.top, minY, maxY));
    hideHint();
  });
  $('#tool-rose').addEventListener('click', () => {
    const w = $('#ground').clientWidth;
    const xx = rand(w * .07, w * .93);
    const { minY, maxY } = roseSpot(xx);
    plantRose(xx, rand(minY, maxY));
    hideHint();
  });

  const MILESTONES = [
    [100, () => `100 hearts, and ${CONFIG.fromName} is only getting started`],
    [300, () => '300 hearts. Still not close to how much you’re loved'],
    [1000, () => '1,000 hearts. Officially the most loved girl in the world'],
  ];
  const heartBtn = $('#tool-hearts');
  let holdDelay = 0, holdTimer = 0;
  function sendHearts(n) {
    const o = centerOf(heartBtn.querySelector('.tool-ico'));
    const before = garden.heartCount;
    FX.rise(o.x, o.y - 12, n);
    garden.heartCount += n;
    Sound.sfx('tink');
    updateTally();
    for (const [at, msg] of MILESTONES) if (before < at && garden.heartCount >= at) toast(msg());
  }
  function stopHold() { clearTimeout(holdDelay); clearInterval(holdTimer); holdDelay = holdTimer = 0; }
  heartBtn.addEventListener('pointerdown', e => {
    if (e.button && e.button !== 0) return;
    sendHearts(12);
    if (!garden.holdTip) { garden.holdTip = true; setTimeout(() => toast('Hold the button to send even more'), 900); }
    stopHold();
    holdDelay = setTimeout(() => { holdTimer = setInterval(() => sendHearts(4), 130); }, 380);
  });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(ev => heartBtn.addEventListener(ev, stopHold));
  heartBtn.addEventListener('contextmenu', e => e.preventDefault());
  heartBtn.addEventListener('click', e => { if (e.detail === 0) sendHearts(12); });

  $('#tool-wish').addEventListener('click', () => {
    const free = $$('.lantern').filter(l => !l.classList.contains('is-released'));
    if (!free.length) { toast('The lanterns are floating back, try again in a moment'); return; }
    openWish(pick(free));
  });

  enter.garden = () => {
    requestAnimationFrame(() => {
      layoutGarden();
      if (garden.autoPlanted) return;
      garden.autoPlanted = true;
      const w = $('#ground').clientWidth;
      [.18, .8, .5].forEach((fx, k) => setTimeout(() => {
        const xx = w * fx + rand(-20, 20);
        const { minY, maxY } = roseSpot(xx);
        plantRose(xx, minY + (maxY - minY) * rand(.2, .7));
      }, 1000 + k * 420));
    });
  };

  /* =============================================================
     7. Cake, candles and the finale
     ============================================================= */

  function drips(x0, x1, yTop, yBase, lens) {
    let d = `M${x0} ${yBase}V${yTop + 8}Q${x0} ${yTop} ${x0 + 8} ${yTop}H${x1 - 8}Q${x1} ${yTop} ${x1} ${yTop + 8}V${yBase}`;
    const n = Math.round((x1 - x0) / 16), w = (x1 - x0) / n;
    for (let i = n - 1; i >= 0; i--) {
      const xa = x0 + (i + 1) * w, xb = x0 + i * w, L = lens[i % lens.length];
      d += `C${xa.toFixed(1)} ${(yBase + L * 1.33).toFixed(1)} ${xb.toFixed(1)} ${(yBase + L * 1.33).toFixed(1)} ${xb.toFixed(1)} ${yBase}`;
    }
    return d + 'Z';
  }
  const CANDLES = [88, 109, 130, 151, 172];
  function buildCake() {
    let hearts = '';
    for (let k = 0; k < 8; k++) hearts += `<path d="${HEART_D}" transform="translate(${(46 + k * 24 - 6.6).toFixed(1)} 158) scale(.55)" fill="${k % 2 ? '#FFF6F8' : '#C95680'}"/>`;
    let pearls = '';
    for (let px = 38; px <= 222; px += 11) pearls += `<circle cx="${px}" cy="198" r="3.1" fill="#FFF8FA"/><circle cx="${px - .9}" cy="197" r="1" fill="#fff"/>`;
    let piping = '';
    for (let px = 76; px <= 184; px += 9) piping += `<circle cx="${px}" cy="129" r="2.7" fill="#F3B0C6"/>`;
    const spr = [[52, 146, 20, '#F4D7A1'], [74, 184, -30, '#FFF6F8'], [98, 148, 50, '#D9C2EE'], [140, 186, 10, '#F4D7A1'], [168, 147, -40, '#FFF6F8'], [196, 182, 30, '#D9C2EE'], [120, 182, 70, '#B8496F'], [214, 150, -20, '#F4D7A1']]
      .map(([x, y, r, c]) => `<rect x="${x}" y="${y}" width="7" height="2.4" rx="1.2" transform="rotate(${r} ${x + 3.5} ${y + 1.2})" fill="${c}"/>`).join('');
    const svg = `<svg viewBox="0 0 260 230" aria-hidden="true">
      <ellipse cx="130" cy="214" rx="122" ry="13" fill="#3A1530" opacity=".22"/>
      <ellipse cx="130" cy="207" rx="120" ry="15" fill="#F2D3DE"/>
      <ellipse cx="130" cy="204" rx="118" ry="13" fill="#FFF5F8"/>
      <rect x="30" y="126" width="200" height="78" rx="12" fill="url(#cakeA)"/>
      ${spr}${hearts}
      <path d="${drips(30, 230, 124, 136, [7, 13, 5, 15, 9, 6, 12, 8, 14, 5, 10, 7])}" fill="#FFF7F9"/>
      <path d="M40 128H220" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>
      ${pearls}
      <rect x="70" y="74" width="120" height="58" rx="10" fill="url(#cakeB)"/>
      <path d="${drips(70, 190, 72, 84, [6, 11, 4, 9, 13, 5, 8])}" fill="#F2A7BF"/>
      <path d="M80 76H180" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>
      ${piping}
    </svg>`;
    const candles = CANDLES.map((cx, i) =>
      `<button class="candle" type="button" style="left:${(cx / 260 * 100).toFixed(2)}%;--i:${i}" aria-label="Blow out candle ${i + 1}">` +
      `<span class="stick"><span class="flame"></span><span class="smoke"><i></i><i></i><i></i></span></span></button>`).join('');
    $('#cake').innerHTML = svg + candles;
    $$('.candle').forEach(c => c.addEventListener('click', () => blowOut(c)));
  }

  const cakeState = { out: 0, done: false };
  function blowOut(c) {
    if (c.classList.contains('is-out') || cakeState.done) return;
    c.classList.add('is-out');
    c.setAttribute('aria-label', 'Candle blown out');
    cakeState.out++;
    Sound.sfx('puff');
    const o = centerOf(c.querySelector('.flame'));
    FX.sparkles(o.x, o.y, 8, .6);
    const left = CANDLES.length - cakeState.out;
    $('#cake-sub').textContent = left > 0 ? `${left} more to go` : 'Your wish is on its way';
    if (left === 0) celebrate();
  }

  async function celebrate() {
    cakeState.done = true;
    stopMic();
    Sound.celebrate();
    Clouds.gust(4);
    const cake = centerOf($('#cake'));
    setTimeout(() => FX.sparkles(cake.x, cake.y - 40, 30, 1.4), 300);
    await sleep(reduceMotion ? 200 : 1400);
    $('#cake-stage').classList.add('is-done');
    await sleep(reduceMotion ? 100 : 900);
    $('#cake-stage').hidden = true;
    const ft = $('#finale-text');
    ft.hidden = false;
    $('#finale').scrollTop = 0;
    requestAnimationFrame(() => ft.classList.add('is-shown'));
    penTrail($('.f-grand span'), 450, 2300);
    FX.show(10);
    FX.rain(70);
    setTimeout(() => FX.hearts(window.innerWidth / 2, window.innerHeight * .45, 44, 1.3), 1000);
  }

  $('#btn-again').addEventListener('click', e => {
    const o = originOf(e, e.currentTarget);
    FX.show(6);
    FX.rain(60);
    FX.hearts(o.x, o.y, 30, 1.1);
    Sound.sfx('chime');
    Clouds.gust(3);
  });

  $('#btn-replay').addEventListener('click', async e => {
    await go(0, originOf(e, e.currentTarget));
    resetGift();
    resetLetter();
    resetDeck();
    resetCake();
    Cosmos.reset();
    Sound.relax();
    intro();
  });

  function resetCake() {
    cakeState.out = 0;
    cakeState.done = false;
    $$('.candle').forEach((c, i) => { c.classList.remove('is-out'); c.setAttribute('aria-label', `Blow out candle ${i + 1}`); });
    const st = $('#cake-stage');
    st.hidden = false;
    st.classList.remove('is-done');
    const ft = $('#finale-text');
    ft.hidden = true;
    ft.classList.remove('is-shown');
    $('#cake-sub').textContent = 'Close your eyes, make a wish, then tap each candle to blow it out';
  }

  if (CONFIG.replyWhatsApp) {
    const r = $('#btn-reply');
    r.href = `https://wa.me/${String(CONFIG.replyWhatsApp).replace(/\D/g, '')}?text=${encodeURIComponent(CONFIG.replyMessage || '')}`;
    r.hidden = false;
  }

  /* ---------- Blow out the candles with the microphone ---------- */

  const Mic = { stream: null, src: null, raf: 0 };
  async function startMic() {
    const btn = $('#btn-mic');
    if (Mic.stream) { stopMic(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('This browser can’t use the microphone here. Tap the candles instead');
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch (err) {
      toast('The microphone isn’t available. Tap the candles instead');
      return;
    }
    const ctx = Sound.context();
    if (!ctx) { stream.getTracks().forEach(t => t.stop()); toast('Tap the candles instead'); return; }
    if (ctx.state === 'suspended') ctx.resume();
    Mic.stream = stream;
    Mic.src = ctx.createMediaStreamSource(stream);
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    Mic.src.connect(an);
    const buf = new Float32Array(an.fftSize);
    let hot = 0, last = 0;
    btn.classList.add('is-listening');
    btn.querySelector('span').textContent = 'Listening… blow gently';
    const loop = now => {
      if (!Mic.stream) return;
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
      const rms = Math.sqrt(sum / buf.length);
      hot = rms > .085 ? hot + 1 : Math.max(0, hot - 1);
      if (hot > 4 && now - last > 200) {
        const next = $$('.candle').find(c => !c.classList.contains('is-out'));
        if (next) { blowOut(next); last = now; }
      }
      Mic.raf = requestAnimationFrame(loop);
    };
    Mic.raf = requestAnimationFrame(loop);
  }
  function stopMic() {
    if (!Mic.stream) return;
    cancelAnimationFrame(Mic.raf);
    Mic.stream.getTracks().forEach(t => t.stop());
    if (Mic.src) Mic.src.disconnect();
    Mic.stream = null;
    Mic.src = null;
    const btn = $('#btn-mic');
    btn.classList.remove('is-listening');
    btn.querySelector('span').textContent = 'Or blow into your microphone';
  }
  $('#btn-mic').addEventListener('click', startMic);
  leave.finale = stopMic;

  /* =============================================================
     Little nods of love
     ============================================================= */

  const baseTitle = document.title;
  document.addEventListener('visibilitychange', () => {
    document.title = document.hidden ? 'Come back, Princess ♡' : baseTitle;
  });
  try {
    console.log(`%cMade with love for ${CONFIG.herName}, by ${CONFIG.fromName}.`, 'font: italic 18px Georgia, serif; color: #B8496F; padding: 6px 0;');
  } catch (e) { /* ignore */ }


  /* =============================================================
     The front door: a countdown until her birthday, then a password
     ============================================================= */

  const WHEN = () => { const d = new Date(Date.parse(CONFIG.opensAt) || 0); return `${d.getDate()} ${d.toLocaleString('en-US', { month: 'long' })}`; };
  const Gate = (() => {
    const el = $('#gate');
    const OPEN_AT = Date.parse(CONFIG.opensAt) || 0;
    const KEY = 'little-world-open';
    const D = new Date(OPEN_AT);
    const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
    const WHEN = `${D.getDate()} ${D.toLocaleString('en-US', { month: 'long' })}`;
    void WHEN;
    const DAY = `the ${ord(D.getDate())}`;
    const LINES = [
      `A little patience, ${CONFIG.herName}. Good things open on ${WHEN}.`,
      'Not yet. Some surprises are worth the wait. So are you.',
      `The cake isn’t ready. Neither is the surprise. Come back on ${WHEN}.`,
      `I’ve been counting down too. See you at midnight on ${DAY}.`,
      `This door opens at 12:00 am on ${WHEN}. Until then, go be adorable somewhere else.`,
      'Shh. The universe is still wrapping your present.',
      `Patience is a virtue. Peeking is not. ${WHEN}, princess.`,
      `Nice try. I knew you’d check early. Come back on ${WHEN}.`,
      'Every star in here is waiting for you. They can wait a little longer. So can you.',
      `Loading your birthday… Estimated time: ${WHEN}, 12:00 am sharp.`,
      `If you’re reading this before ${DAY}, it means you’re curious. Cute. Still no.`,
      'This little world is still being painted. It opens the moment your birthday begins.',
      `${CONFIG.fromName} says: not yet. ${CONFIG.herName} says: pretty please. ${CONFIG.fromName} still says: not yet.`,
      'I’d open it now, but I spent weeks on this and I’m being dramatic about it.',
      `Midnight, ${WHEN}. Set an alarm. Or don’t. I’ll remind you.`,
      'Spoiler: it’s about you. That’s all you get for now.',
      `The clock says no. My heart says yes. The clock wins, until ${DAY}.`,
      'Some things are better at midnight. You, mostly. Come back then.',
      `Patience, my favourite person. You’ll be hearing those last three words a lot on ${DAY}.`,
      `You found the link early. Of course you did. Come back on ${WHEN} and I’ll show you everything.`,
    ];
    let order = [], tick = 0, opened = false, ready = false;

    const unlocked = () => sessionStorage.getItem(KEY) === '1';
    const rehearsal = () => !!CONFIG.rehearsalParam && new URLSearchParams(location.search).has(CONFIG.rehearsalParam);

    function nextLine() {
      if (!order.length) order = LINES.map((_, i) => i).sort(() => Math.random() - .5);
      const line = $('#gate-line');
      line.textContent = LINES[order.pop()];
      line.style.animation = 'none';
      void line.offsetWidth;
      line.style.animation = '';
    }

    function countdown() {
      const left = Math.max(0, OPEN_AT - Date.now());
      const d = Math.floor(left / 864e5), h = Math.floor(left / 36e5) % 24, m = Math.floor(left / 6e4) % 60, s = Math.floor(left / 1e3) % 60;
      const pad = n => String(n).padStart(2, '0');
      $('#gate-count').innerHTML = (d > 0 ? `<div><b>${d}</b><span>${d === 1 ? 'day' : 'days'}</span></div>` : '') +
        `<div><b>${pad(h)}</b><span>hrs</span></div><div><b>${pad(m)}</b><span>min</span></div><div><b>${pad(s)}</b><span>sec</span></div>`;
      if (left === 0) showReady();
    }

    async function hashOf(text) {
      if (window.crypto && crypto.subtle && window.isSecureContext) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
      let h = 0x811c9dc5;
      for (const c of new TextEncoder().encode(text)) { h ^= c; h = Math.imul(h, 0x01000193) >>> 0; }
      return h.toString(16).padStart(8, '0');
    }

    function open() {
      if (opened) return;
      opened = true;
      clearInterval(tick);
      Hoop.stop();
      sessionStorage.setItem(KEY, '1');
      const o = centerOf($('.gate-lock'));
      FX.hearts(o.x, o.y, 30, 1.1);
      FX.sparkles(o.x, o.y, 24, 1.2);
      Sound.sfx('chime');
      el.classList.add('is-opening');
      document.body.classList.remove('is-gated');
      setTimeout(() => { el.hidden = true; }, 1000);
      intro();
    }

    function showGame() {
      $('#gate-msg').hidden = true;
      $('#gate-game').hidden = false;
      Hoop.start();
    }
    function showMessage() {
      Hoop.stop();
      $('#gate-game').hidden = true;
      $('#gate-msg').hidden = false;
      nextLine();
    }
    // Midnight has come: the countdown gives way to the password.
    function showReady() {
      if (ready) return;
      ready = true;
      clearInterval(tick);
      Hoop.stop();
      $('#gate-msg').hidden = true;
      $('#gate-game').hidden = true;
      $('#gate-count').hidden = true;
      $('#gate-opens').textContent = 'It’s time.';
      $('#gate-ready').hidden = false;
      const o = centerOf($('.gate-lock'));
      FX.sparkles(o.x, o.y, 18, 1);
      setTimeout(() => $('#gate-input').focus({ preventScroll: true }), 400);
    }

    function init() {
      if (!CONFIG.gateEnabled || !OPEN_AT || unlocked()) { intro(); return; }
      document.body.classList.add('is-gated');
      el.hidden = false;
      $('#gate-date').textContent = new Date(OPEN_AT).toLocaleString(undefined, { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' });

      $('#gate-another').addEventListener('click', () => { if (Math.random() < .2) showGame(); else nextLine(); });
      $('#hoop-done').addEventListener('click', showMessage);
      $('#gate-pass').addEventListener('submit', async e => {
        e.preventDefault();
        if (Date.now() < OPEN_AT && !rehearsal()) { $('#gate-hint').textContent = 'Not until midnight.'; return; }
        const v = $('#gate-input').value.trim();
        const h = await hashOf(v);
        if (h === CONFIG.passwordHash || h === CONFIG.passwordHashShort) { open(); return; }
        const f = $('#gate-pass');
        f.classList.remove('is-wrong'); void f.offsetWidth; f.classList.add('is-wrong');
        $('#gate-input').value = '';
        $('#gate-hint').textContent = pick(['Nice try, princess.', 'That’s not it. Try again.', 'Wrong password. Right person, though.', 'Close. Probably. Try again.']);
      });

      if (Date.now() >= OPEN_AT || rehearsal()) { showReady(); return; }
      countdown();
      tick = setInterval(countdown, 1000);
      if (Math.random() < .3) showGame(); else nextLine();
    }
    return { init };
  })();

  /* ---------- A little basketball court, with a twist ---------- */

  const Hoop = (() => {
    const c = $('#hoop');
    const W = 300, H = 400, R = 13, FLOOR = 352;
    const RIM = { x1: 196, x2: 246, y: 128 }, BOARD = { x: 250, y1: 56, y2: 150 }, HOME = { x: 72, y: FLOOR - R };
    const ball = { x: HOME.x, y: HOME.y, vx: 0, vy: 0, live: false, rest: 0, prevY: 0, rot: 0 };
    const net = { sway: 0, vel: 0, drop: 0, dvel: 0 };
    const trail = [];
    let g = null, raf = 0, score = 0, shots = 0, drag = null, fooled = false, resetT = 0, lastT = 0, swish = 0, pop = 0, popText = '', rimShake = 0, t = 0;
    const LINES = ['Put it in the basket 3 times and maybe, just maybe, it opens.', 'One. Keep going.', 'Two! One more and… we’ll see.'];
    const CHEERS = ['Swish!', 'Nothing but net!', 'Oh, she’s good.'];

    function size() {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = W * dpr; c.height = H * dpr;
      g = c.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function reset() {
      Object.assign(ball, { x: HOME.x, y: HOME.y, vx: 0, vy: 0, live: false, rest: 0 });
      trail.length = 0;
      swish = 0;
    }
    function bounce(px, py) {
      const dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy);
      if (d >= R + 3.5 || d === 0) return;
      const nx = dx / d, ny = dy / d, dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) { ball.vx -= 1.6 * dot * nx; ball.vy -= 1.6 * dot * ny; ball.vx *= .88; ball.vy *= .88; rimShake = 1; Sound.sfx('tink'); }
      ball.x = px + nx * (R + 3.5); ball.y = py + ny * (R + 3.5);
    }
    function step(dt) {
      const f = dt * 60;
      t += dt;
      rimShake *= Math.pow(.86, f);
      pop = Math.max(0, pop - dt);
      net.vel += (-net.sway * 9 - net.vel * 2.2) * dt; net.sway += net.vel * dt;
      net.dvel += (-net.drop * 12 - net.dvel * 3) * dt; net.drop += net.dvel * dt;
      if (!ball.live) return;
      ball.prevY = ball.y;
      ball.vy += .42 * f;
      ball.x += ball.vx * f; ball.y += ball.vy * f;
      ball.rot += ball.vx / R * f * .9;
      trail.push([ball.x, ball.y]); if (trail.length > 14) trail.shift();
      if (ball.x + R > BOARD.x && ball.y > BOARD.y1 && ball.y < BOARD.y2 && ball.vx > 0) { ball.x = BOARD.x - R; ball.vx = -ball.vx * .55; rimShake = .5; Sound.sfx('pop'); }
      bounce(RIM.x1, RIM.y); bounce(RIM.x2, RIM.y);
      if (ball.x < R) { ball.x = R; ball.vx = -ball.vx * .6; }
      if (ball.x > W - R) { ball.x = W - R; ball.vx = -ball.vx * .6; }
      if (ball.y > FLOOR - R) { ball.y = FLOOR - R; ball.vy = -ball.vy * .45; ball.vx *= .92; if (Math.abs(ball.vy) < .8) ball.vy = 0; else Sound.sfx('puff'); }
      // through the hoop: the net catches and swings
      if (ball.y > RIM.y && ball.y < RIM.y + 40 && ball.x > RIM.x1 && ball.x < RIM.x2) { net.vel += ball.vx * 1.2; net.dvel += Math.max(0, ball.vy) * .6; ball.vx *= .97; }
      if (ball.prevY < RIM.y && ball.y >= RIM.y && ball.vy > 0 && ball.x > RIM.x1 + R * .6 && ball.x < RIM.x2 - R * .6 && !swish) {
        swish = 1;
        score++;
        pop = 1.4; popText = CHEERS[(score - 1) % CHEERS.length];
        Sound.sfx('chime');
        const r = c.getBoundingClientRect();
        FX.sparkles(r.left + r.width * (ball.x / W), r.top + r.height * (ball.y / H), 18, 1);
        FX.hearts(r.left + r.width * (ball.x / W), r.top + r.height * (ball.y / H), 8, .6);
        $('#hoop-score').textContent = `${Math.min(score, 3)} of 3`;
        if (score >= 3) fool(); else $('#hoop-line').textContent = LINES[score];
      }
      if (Math.abs(ball.vx) < .25 && ball.vy === 0) ball.rest += dt; else ball.rest = 0;
      if (ball.rest > .6 || ball.y > H + 60) { ball.live = false; clearTimeout(resetT); resetT = setTimeout(reset, 250); }
    }
    function fool() {
      fooled = true;
      $('#hoop-line').textContent = 'Made you a fool.';
      $('#hoop-score').textContent = `It still opens on ${WHEN()}. Nice shot, though.`;
      const o = centerOf(c);
      FX.hearts(o.x, o.y, 30, 1.1);
      FX.confetti(o.x, o.y, 40);
      setTimeout(() => { $('#hoop-done').hidden = false; }, 900);
    }

    function drawCourt() {
      const sky = g.createLinearGradient(0, 0, 0, FLOOR);
      sky.addColorStop(0, '#F3D4E3'); sky.addColorStop(1, '#FBE7EF');
      g.fillStyle = sky; g.fillRect(0, 0, W, FLOOR);
      for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(255,255,255,${.5 + (i % 3) * .15})`; g.beginPath(); g.arc(20 + i * 24 + (i % 2) * 7, 26 + (i * 37) % 70, 1.2 + (i % 3) * .5, 0, TAU); g.fill(); }
      // crowd of hearts, far back
      for (let i = 0; i < 9; i++) { const x = 18 + i * 22, y = 300 + Math.sin(t * 2 + i) * 3; g.save(); g.translate(x - 7, y - 7); g.scale(.55, .55); g.fillStyle = i % 2 ? '#F3B6C9' : '#E89BB6'; g.fill(HEART); g.restore(); }
      // floor
      const wood = g.createLinearGradient(0, FLOOR, 0, H);
      wood.addColorStop(0, '#E7C39B'); wood.addColorStop(1, '#C99A6B');
      g.fillStyle = wood; g.fillRect(0, FLOOR, W, H - FLOOR);
      g.strokeStyle = 'rgba(120,70,30,.22)'; g.lineWidth = 1;
      for (let y = FLOOR + 10; y < H; y += 10) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
      for (let i = 0; i < 9; i++) { const x = (i * 41 + (Math.floor((i * 7) % 3)) * 13) % W; g.beginPath(); g.moveTo(x + .5, FLOOR + (i % 2) * 10); g.lineTo(x + .5, FLOOR + (i % 2) * 10 + 10); g.stroke(); }
      g.strokeStyle = 'rgba(184,73,111,.55)'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, FLOOR + 1); g.lineTo(W, FLOOR + 1); g.stroke();
      g.beginPath(); g.ellipse(W - 30, FLOOR + 24, 120, 22, 0, Math.PI * .9, Math.PI * 1.5); g.stroke();
      g.beginPath(); g.moveTo(170, FLOOR + 2); g.lineTo(190, H); g.moveTo(300, FLOOR + 2); g.lineTo(300, H); g.stroke();
      // pole and backboard
      g.fillStyle = '#9A5F76'; g.fillRect(286, 110, 7, FLOOR - 110);
      g.fillStyle = '#7F4B60'; g.fillRect(256, 112, 34, 6);
      g.save(); g.translate(rimShake * (Math.random() - .5) * 2, rimShake * (Math.random() - .5) * 2);
      const glass = g.createLinearGradient(BOARD.x, BOARD.y1, BOARD.x + 10, BOARD.y2);
      glass.addColorStop(0, 'rgba(255,255,255,.85)'); glass.addColorStop(.5, 'rgba(255,255,255,.55)'); glass.addColorStop(1, 'rgba(255,255,255,.8)');
      g.fillStyle = glass; g.fillRect(BOARD.x, BOARD.y1, 10, BOARD.y2 - BOARD.y1);
      g.strokeStyle = '#B8496F'; g.lineWidth = 2; g.strokeRect(BOARD.x + 1, BOARD.y1 + 1, 8, BOARD.y2 - BOARD.y1 - 2);
      g.strokeStyle = 'rgba(184,73,111,.6)'; g.lineWidth = 1.5; g.strokeRect(BOARD.x - 18, RIM.y - 28, 18, 24);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(BOARD.x + 2, BOARD.y1 + 6, 2, 30);
      // net
      const strands = 7, depth = 44 + net.drop * 10;
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.3; g.lineCap = 'round';
      const pts = [];
      for (let lvl = 0; lvl <= 4; lvl++) {
        const k = lvl / 4, y = RIM.y + k * depth, inset = k * 9, sw = net.sway * k * k * 6;
        const row = [];
        for (let s = 0; s <= strands; s++) row.push([RIM.x1 + inset + (RIM.x2 - RIM.x1 - inset * 2) * s / strands + sw, y]);
        pts.push(row);
      }
      for (let lvl = 0; lvl < 4; lvl++) for (let s = 0; s <= strands; s++) {
        const a = pts[lvl][s];
        if (s < strands) { const b = pts[lvl + 1][s + (lvl % 2 ? 1 : 0)]; if (b) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
        if (s > 0) { const b = pts[lvl + 1][s - (lvl % 2 ? 0 : 1)]; if (b) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }
      }
      g.strokeStyle = 'rgba(184,73,111,.35)'; g.beginPath(); const last = pts[4]; g.moveTo(last[0][0], last[0][1]); g.lineTo(last[strands][0], last[strands][1]); g.stroke();
      // rim
      g.strokeStyle = '#D9436F'; g.lineWidth = 5; g.beginPath(); g.moveTo(RIM.x1, RIM.y); g.lineTo(RIM.x2, RIM.y); g.stroke();
      g.strokeStyle = '#FFB3C8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(RIM.x1 + 2, RIM.y - 1.5); g.lineTo(RIM.x2 - 2, RIM.y - 1.5); g.stroke();
      g.strokeStyle = '#B8496F'; g.lineWidth = 4; g.beginPath(); g.moveTo(RIM.x2, RIM.y); g.lineTo(BOARD.x + 2, RIM.y); g.stroke();
      g.fillStyle = '#B8496F'; for (let s = 0; s <= strands; s++) { g.beginPath(); g.arc(pts[0][s][0], RIM.y + 2.5, 1.6, 0, TAU); g.fill(); }
      g.restore();
    }
    function drawBall() {
      // shadow on the floor
      const h = clamp((FLOOR - R - ball.y) / 220, 0, 1);
      g.fillStyle = `rgba(90,40,20,${(.28 - h * .18).toFixed(3)})`;
      g.beginPath(); g.ellipse(ball.x, FLOOR + 3, R * (1.1 - h * .5), 4 - h * 2, 0, 0, TAU); g.fill();
      // trail
      trail.forEach(([x, y], i) => { g.fillStyle = `rgba(224,106,43,${(i / trail.length * .25).toFixed(3)})`; g.beginPath(); g.arc(x, y, R * .55 * (i / trail.length), 0, TAU); g.fill(); });
      g.save(); g.translate(ball.x, ball.y); g.rotate(ball.rot);
      const grd = g.createRadialGradient(-4, -5, 2, 0, 0, R);
      grd.addColorStop(0, '#FFB36A'); grd.addColorStop(.7, '#EE7A35'); grd.addColorStop(1, '#C8541F');
      g.fillStyle = grd; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(0, 0, R - .4, 0, TAU); g.clip();
      g.strokeStyle = 'rgba(100,35,8,.75)'; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.moveTo(0, -R); g.lineTo(0, R); g.stroke();
      g.beginPath(); g.arc(-R * 1.15, 0, R * 1.2, -1, 1); g.stroke();
      g.beginPath(); g.arc(R * 1.15, 0, R * 1.2, Math.PI - 1, Math.PI + 1); g.stroke();
      g.restore();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-4.5, -5.5, 4, 2.6, -.7, 0, TAU); g.fill();
      g.restore();
    }
    function draw() {
      drawCourt();
      if (drag && drag.moved) {
        const [vx, vy] = launchVel();
        let x = ball.x, y = ball.y, sx = vx, sy = vy;
        for (let i = 0; i < 16; i++) { sy += .42 * 2; x += sx * 2; y += sy * 2; g.fillStyle = `rgba(184,73,111,${(.6 - i * .03).toFixed(2)})`; g.beginPath(); g.arc(x, y, 2.4 - i * .08, 0, TAU); g.fill(); }
        g.strokeStyle = 'rgba(184,73,111,.35)'; g.lineWidth = 1.5; g.setLineDash([4, 4]);
        g.beginPath(); g.moveTo(ball.x, ball.y); g.lineTo(ball.x + (drag.cx - ball.x), ball.y + (drag.cy - ball.y)); g.stroke(); g.setLineDash([]);
      }
      drawBall();
      // scoreboard
      g.fillStyle = 'rgba(74,35,64,.82)'; g.beginPath(); g.moveTo(22, 12); g.lineTo(86, 12); g.quadraticCurveTo(96, 12, 96, 22); g.lineTo(96, 36); g.quadraticCurveTo(96, 46, 86, 46); g.lineTo(22, 46); g.quadraticCurveTo(12, 46, 12, 36); g.lineTo(12, 22); g.quadraticCurveTo(12, 12, 22, 12); g.fill();
      g.fillStyle = '#FFD1E0'; g.font = '700 11px Figtree, sans-serif'; g.textAlign = 'left'; g.fillText('BASKETS', 22, 26);
      g.fillStyle = '#FFF4F8'; g.font = '700 15px Figtree, sans-serif'; g.fillText(`${Math.min(score, 3)} / 3`, 22, 41);
      g.fillStyle = 'rgba(255,255,255,.65)'; g.font = '600 10px Figtree, sans-serif'; g.textAlign = 'right'; g.fillText(`${shots} ${shots === 1 ? 'shot' : 'shots'}`, 94, 41);
      if (pop > 0) {
        const k = 1 - pop / 1.4, sc = k < .15 ? k / .15 : 1;
        g.save(); g.translate(150, 210); g.scale(sc, sc); g.globalAlpha = k > .7 ? 1 - (k - .7) / .3 : 1;
        g.fillStyle = '#B8496F'; g.font = 'italic 400 30px "Instrument Serif", Georgia, serif'; g.textAlign = 'center'; g.fillText(popText, 0, 0);
        g.restore();
      }
      if (!ball.live && !drag && !fooled) {
        g.fillStyle = 'rgba(74,35,64,.75)'; g.font = '600 12px Figtree, sans-serif'; g.textAlign = 'center';
        g.fillText('drag the ball back, let go to shoot', ball.x + 60, ball.y - 30);
      }
    }
    function launchVel() {
      const dx = drag.x - drag.cx, dy = drag.y - drag.cy; // pull back, like a slingshot
      const L = Math.hypot(dx, dy) || 1, p = Math.min(L, 150) * .115;
      return [dx / L * p, dy / L * p];
    }
    function pt(e) { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
    c.addEventListener('pointerdown', e => {
      if (ball.live || fooled) return;
      const [x, y] = pt(e);
      drag = { x, y, cx: x, cy: y, moved: false };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', e => {
      if (!drag) return;
      [drag.cx, drag.cy] = pt(e);
      if (Math.hypot(drag.cx - drag.x, drag.cy - drag.y) > 6) drag.moved = true;
    });
    const up = () => {
      if (!drag) return;
      const d = drag;
      const [vx, vy] = d.moved ? launchVel() : [0, 0];
      drag = null;
      if (!d.moved || Math.hypot(vx, vy) < 1.5) return;
      Object.assign(ball, { vx, vy, live: true, rest: 0 });
      shots++;
      Sound.sfx('swish');
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    function loop(now) {
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      step(dt); draw();
      raf = requestAnimationFrame(loop);
    }
    function start() {
      size();
      score = 0; shots = 0; fooled = false; pop = 0;
      $('#hoop-line').textContent = LINES[0];
      $('#hoop-score').textContent = '0 of 3';
      $('#hoop-done').hidden = true;
      reset();
      cancelAnimationFrame(raf);
      lastT = performance.now();
      raf = requestAnimationFrame(loop);
    }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    return { start, stop };
  })();

  /* =============================================================
     Start
     ============================================================= */

  (() => {
    const S = CONFIG.shayari;
    if (!S || !S.lines) return;
    $('#shayari-lines').innerHTML = S.lines.map(l => `<p>${esc(l)}</p>`).join('');
    $('#shayari-roman').innerHTML = (S.roman || []).map(l => `<p>${esc(l)}</p>`).join('');
    const last = (S.roman || S.lines).slice(-2);
    $('#f-shayari').innerHTML = last.map(esc).join('<br>');
  })();
  buildLetter();
  buildDeck();
  buildLanterns();
  buildCake();
  buildConstellation();
  Clouds.resize();
  Sky.resize();
  FX.resize();

  let resizeT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      Clouds.resize();
      Sky.resize();
      FX.resize();
      if (ids[current] === 'garden') layoutGarden();
    }, 160);
  });

  let lastT = performance.now();
  function frame(now) {
    const dt = Math.min(.05, Math.max(0, (now - lastT) / 1000));
    lastT = now;
    Clouds.draw(dt);
    Sky.draw(now / 1000, dt);
    FX.draw(dt, now);
    Pointer.update();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  Gate.init();
})();
