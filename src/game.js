'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const render = mountain($('world'));
  const music = $('music');
  const keys = new Set(), fingers = new Map(), taps = new Set();
  const labels = ['1st', '2nd', '3rd', '4th'];
  const format = n => n.toLocaleString('en-US');
  let scene = 'menu', state, count = 0, menuReturn, previous, accumulator = 0;
  let slowFrames = 0, quality = 1;
  let ctx, wind, windGain, filter;
  let best = { time: 0, score: 0, mute: false };
  try {
    Object.assign(best, JSON.parse(localStorage.getItem('driftline.records.v1') || '{}'));
  } catch {}

  function store() {
    try {
      localStorage.setItem('driftline.records.v1', JSON.stringify(best));
    } catch {}
    $('bestTime').textContent = best.time ? Ride.clock(best.time) : '–:––.––';
    $('bestScore').textContent = format(best.score);
  }

  function setupAudio() {
    if (!window.AudioContext || best.mute) return;
    if (ctx) {
      ctx.resume().catch (() => {});
      return;
    }
    ctx = new AudioContext();
    const sample = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = sample.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    wind = ctx.createBufferSource();
    wind.buffer = sample;
    wind.loop = true;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    wind.connect(filter).connect(windGain).connect(ctx.destination);
    wind.start();
  }

  function syncAudio() {
    const active = (scene === 'ride' || scene === 'count') && !best.mute;
    $('sound').querySelector('use').setAttribute('href', best.mute ? '#muted' : '#volume');
    const label = best.mute ? 'Enable sound' : 'Mute sound';
    $('sound').title = label + ' (M)';
    $('sound').setAttribute('aria-label', label);
    music.volume = 0.51;
    if (active) {
      setupAudio();
      music.play().catch (() => {});
    } else {
      music.pause();
      if (windGain) windGain.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
    }
  }

  function mute() {
    best.mute = !best.mute;
    store();
    syncAudio();
  }
  const noises = {
    orbit: [1840, 140, 0.78],
    ring: [1620, 2030, 0.18],
    signature: [224, 1920, 0.52],
    pop: [190, 710, 0.13],
    land: [114, 40, 0.11],
    bank: [420, 1230, 0.23],
    bail: [265, 41, 0.42],
    pad: [190, 690, 0.32],
    rail: [1200, 570, 0.17],
    finish: [290, 1120, 0.54],
    tick: [590, 590, 0.09],
    start: [880, 880, 0.22]
  };

  function fx(name) {
    if (!ctx || best.mute || !noises[name]) return;
    const [lo, hi, t] = noises[name], o = ctx.createOscillator(), g = ctx.createGain(), now = ctx.currentTime;
    o.type = name === 'bail' ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(lo, now);
    o.frequency.exponentialRampToValueAtTime(hi, now + t);
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(now + t + 0.01);
  }

  function view(name) {
    scene = name;
    document.body.dataset.view = name === 'menu' ? 'menu' : 'run';
    $('overlay').hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    taps.clear();
    keys.clear();
    fingers.clear();
    for (const b of document.querySelectorAll('#touch button')) b.classList.remove('active');
    syncAudio();
  }

  function menu() {
    view('menu');
    state = null;
    store();
  }

  function start(mode) {
    state = Ride.start(mode);
    count = 2.1;
    accumulator = 0;
    previous = undefined;
    music.currentTime = 0;
    view('count');
    window.dispatchEvent(new Event('resize'));
    fx('tick');
    paint();
  }

  function dialog(title, label, content, actions) {
    $('overlay').hidden = false;
    $('heading').textContent = title;
    $('label').textContent = label;
    $('details').replaceChildren(content);
    const buttons = actions.map(([text, cb]) => {
      const el = document.createElement('button');
      el.textContent = text;
      el.onclick = cb;
      return el;
    });
    $('actions').replaceChildren(...buttons);
    $('dialog').scrollTop = 0;
    buttons[0].focus({ preventScroll: true });
  }

  function help() {
    menuReturn = scene === 'pause' ? showPause : menu;
    scene = 'help';
    dialog('How to play', 'Kestrel Ridge', $('guide').content.cloneNode(true), [['Back', menuReturn]]);
  }

  function showPause() {
    if (!state || state.finish) return;
    view('pause');
    dialog('Paused', state.mode === 'race' ? 'Race · Kestrel Ridge' : 'Trick Run · Kestrel Ridge', document.createTextNode(Ride.clock(state.time) + '   /   ' + Math.round(state.z) + ' m   /   ' + format(state.score) + ' pts'), [['Resume', resume], ['Controls', help], ['Restart', restart], ['Menu', menu]]);
  }

  function resume() {
    previous = undefined;
    view(count > 0 ? 'count' : 'ride');
  }

  function restart() {
    if (state) start(state.mode);
  }

  function finish() {
    const s = state, race = s.mode === 'race';
    const record = race ? (!best.time || s.time < best.time) : s.score > best.score;
    if (record) {
      if (race) best.time = s.time;
      else best.score = s.score;
      store();
    }
    view('result');
    const panel = document.createElement('div');
    const rows = [
      ['Race time', Ride.clock(s.time)],
      ['Trick score', format(s.score)],
      ['Tricks / Grinds / Bails', [s.landed, s.grinds, s.bails].join(' / ')],
      ['Top chain', '×' + s.maxCombo]
    ];
    if (!race) {
      rows[0][0] = 'Run time';
      rows.splice(3, 0, ['Bonus rings', s.stars]);
    }
    rows.push([record ? 'New personal best' : 'Personal best', race ? Ride.clock(best.time) : format(best.score)]);
    for (const [name, val] of rows) {
      const row = document.createElement('div'), v = document.createElement('strong');
      row.className = 'stat';
      v.textContent = val;
      row.append(name, v);
      panel.append(row);
    }
    const title = race ? labels[s.place - 1] + ' place' : s.score >= 20000 ? 'Gold run' : s.score >= 12000 ? 'Silver run' : s.score >= 6000 ? 'Bronze run' : 'Run complete';
    const msg = document.createElement('p');
    msg.textContent = race ? (s.place === 1 ? 'You beat the field. Can you trim another second?' : 'Save boost for the flats and follow the blue pads.') : 'Medals start at 6,000, 12,000 and 20,000 points.';
    panel.append(msg);
    dialog(title, (race ? 'Race' : 'Trick Run') + ' · Kestrel Ridge', panel, [['Ride again', restart], [race ? 'Trick Run' : 'Race', () => start(race ? 'style' : 'race')], ['Menu', menu]]);
  }

  function say(title, detail = '', left = 0) {
    $('call').textContent = title;
    $('note').textContent = detail;
    $('airbar').classList.toggle('on', left > 0);
    $('airbar').style.background = 'linear-gradient(to right,' + (left < 0.34 ? '#ff5921' : '#e0ff18') + ' ' + 100 * left + '%,#071737 ' + 100 * left + '%)';
  }

  function paint() {
    const s = state;
    if (scene !== 'count') render(s);
    $('pos').textContent = s.mode === 'race' ? labels[s.place - 1] + ' / 4' : 'Solo';
    $('metres').textContent = format(Math.max(0, Math.ceil(Ride.length - s.z))) + ' m left';
    $('clock').textContent = Ride.clock(s.time);
    $('speed').textContent = scene === 'count' ? 0 : Math.round(s.v * 3.6);
    $('banter').textContent = s.talk ? s.taunt : '';
    $('energy').classList.toggle('ready', s.charge >= 100);
    $('pts').textContent = format(s.score);
    $('mult').textContent = s.link > 0 ? '×' + s.chain + '  ·  ' + s.link.toFixed(1) + ' s' : s.mode === 'race' ? 'Trick pts' : 'Goal 20,000';
    $('done').style.width = $('mark').style.left = (100 * s.z / Ride.length) + '%';
    $('charge').style.width = s.charge + '%';
    const touch = matchMedia('(pointer:coarse)').matches;
    $('hint').textContent = s.charge >= 100 ? (touch ? 'Tap grab in air' : 'Tap X in air') + ' · Orbit Break' : s.boost ? 'Boosting' : s.charge < 1 ? 'Land tricks to refill' : touch ? 'Boost' : 'Shift · Boost';
    if (scene === 'count') say(Math.ceil(count / 0.7), s.mode === 'race' ? 'Beat three rivals' : 'Aim for 20,000 pts');
    else if (s.time < 0.64) say('Go!');
    else if (s.down) say(s.notice, s.note);
    else if (s.windup > 0.16) say('', s.windup === 1 ? 'Fully loaded · release jump' : 'Hold to charge', s.windup);
    else if (s.rail) {
      const high = s.rail.end - s.rail.z >= 50;
      say(high ? 'Sky grind' : 'Boardslide', Math.round(s.railTime * (high ? 680 : 500)) + ' pts  /  Jump to exit');
    } else if (s.air) {
      const left = Math.max(0, s.airLength - s.air), name = Ride.names(s);
      const tip = left < 0.47 ? 'Land it' : s.signature ? 'Signature' : s.hand > 0.2 ? 'Grab' : s.charge >= 100 && left > 1.04 ? 'Tap grab for special' : touch ? 'Hold grab' : 'X to grab';
      say((s.ring ? '2× ' : '') + (name || (s.pitch ? 'Flip' : s.roll ? 'Spin' : 'Airborne')), left.toFixed(1) + ' s  /  ' + tip, left / s.airLength);
    } else if (s.flash > 0) say(s.notice, s.note);
    else if (s.z < 60) say('', s.mode === 'race' ? 'Blue for speed  /  Center for air' : 'Center ramp  /  Spin in the air');
    else say('');
  }

  function pauseToggle() {
    if (scene === 'help') menuReturn();
    else if (scene === 'pause') resume();
    else if (scene === 'ride' || scene === 'count') showPause();
    else if (scene === 'result') menu();
  }

  async function full() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {}
  }
  if (!document.fullscreenEnabled) $('full').hidden = true;
  $('full').onclick = full;
  $('sound').onclick = mute;
  $('pause').onclick = pauseToggle;
  $('race').onclick = () => start('race');
  $('style').onclick = () => start('style');
  $('help').onclick = help;
  window.addEventListener('blur', () => {
    if (scene === 'ride' || scene === 'count') showPause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (scene === 'ride' || scene === 'count')) showPause();
  });
  window.addEventListener('resize', () => {
    if (state) render(state);
  });

  function cycle(dir) {
    const buttons = Array.from(document.querySelectorAll($('overlay').hidden ? '.options button' : '#actions button'));
    let i = buttons.indexOf(document.activeElement);
    if (i < 0) i = dir > 0 ? -1 : 0;
    buttons[(i + dir + buttons.length) % buttons.length].focus({ preventScroll: true });
  }

  function confirmAction() {
    if (document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
    else if (scene === 'menu') start('race');
    else if (!$('overlay').hidden) $('actions').firstChild.click();
  }
  window.addEventListener('keydown', e => {
    const k = e.code;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Space', 'Enter'].includes(k)) e.preventDefault();
    if (k === 'Tab' && !$('overlay').hidden) {
      e.preventDefault();
      cycle(e.shiftKey ? -1 : 1);
      return;
    }
    if (e.repeat) return;
    if (k === 'KeyM') mute();
    else if (k === 'KeyF') full();
    else if (k === 'Escape' || k === 'KeyP') pauseToggle();
    else if (k === 'KeyR' && state && scene !== 'help') restart();
    else if (scene === 'ride' || scene === 'count') {
      keys.add(k);
      if (scene === 'ride' && state.air) taps.add(k);
    }
    else if (k === 'Enter' || k === 'Space') confirmAction();
    else if (k === 'ArrowDown' || k === 'ArrowRight') cycle(1);
    else if (k === 'ArrowUp' || k === 'ArrowLeft') cycle(-1);
  });
  window.addEventListener('keyup', e => {
    // A quick jump tap can start and end between two render frames.
    if (e.code === 'Space' && scene === 'ride' && keys.has('Space') && !state.prevJump) state.buffer = 0.17;
    keys.delete(e.code);
  });
  for (const btn of document.querySelectorAll('[data-key]')) {
    btn.onpointerdown = e => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, btn.dataset.key);
      if (state.air) taps.add(btn.dataset.key);
      btn.classList.add('active');
    };
    btn.onlostpointercapture = btn.onpointercancel = btn.onpointerup = e => {
      if (fingers.get(e.pointerId) === 'Space' && scene === 'ride' && !state.prevJump) {
        state.buffer = 0.17;
      }
      fingers.delete(e.pointerId);
      btn.classList.remove('active');
    };
  }
  let navHeld = false;

  function controls() {
    const down = k => keys.has(k) || taps.has(k) || (fingers.size > 0 && [...fingers.values()].includes(k));
    const k = Ride.empty();
    k.x = Number(down('ArrowRight') || down('KeyD')) - Number(down('ArrowLeft') || down('KeyA'));
    k.y = Number(down('ArrowUp') || down('KeyW')) - Number(down('ArrowDown') || down('KeyS'));
    k.grab = down('KeyX');
    k.jump = down('Space');
    k.boost = down('ShiftLeft') || down('ShiftRight');
    let pad;
    try {
      pad = navigator.getGamepads?.()?.[0];
    } catch {}
    if (pad) {
      const b = i => !!pad.buttons[i]?.pressed, axis = i => Math.abs(pad.axes[i]) > 0.23 ? pad.axes[i] : 0;
      k.x = k.x || (+b(15) - b(14)) || axis(0);
      k.y = k.y || (+b(12) - b(13)) || -axis(1);
      k.jump ||= b(0);
      k.grab ||= b(2);
      k.boost ||= b(7);
      const nav = b(9) || b(1) || b(0) || axis(1) || b(12) || b(13);
      if (nav && !navHeld) {
        if (b(9) || b(1)) pauseToggle();
        else if (scene !== 'count' && scene !== 'ride') {
          if (b(0)) confirmAction();
          else cycle(b(12) || axis(1) < 0 ? -1 : 1);
        }
      }
      navHeld = !!nav;
    }
    return k;
  }

  function frame(ms) {
    const dt = previous === undefined ? 0 : Math.min(0.18, (ms - previous) / 1000);
    previous = ms;
    const k = controls();
    if (scene === 'count') {
      const n = Math.ceil(count / 0.7);
      count = Math.max(0, count - dt);
      if (count <= 0) {
        scene = 'ride';
        fx('start');
      } else if (n !== Math.ceil(count / 0.7)) fx('tick');
      paint();
    } else if (scene === 'ride') {
      slowFrames = Ride.clamp(slowFrames + (dt > 0.045 ? 1 : -1), 0, 12);
      if (quality && slowFrames >= 10) {
        quality = 0;
        render.setQuality(quality);
      }
      accumulator += dt;
      if (accumulator >= Ride.dt) taps.clear();
      while (accumulator >= Ride.dt && !state.finish) {
        Ride.tick(state, k);
        accumulator -= Ride.dt;
      }
      for (const event of state.events) fx(event);
      state.events.length = 0;
      if (windGain && !best.mute) {
        windGain.gain.setTargetAtTime(state.air ? 0.033 : 0.052 + 0.046 * Math.abs(state.lean), ctx.currentTime, 0.05);
        filter.frequency.setTargetAtTime(290 + 18 * state.v + (state.rail ? 1500 : 0) + (state.boost ? 610 : 0), ctx.currentTime, 0.05);
      }

      // The track recedes on takeoff. A landing or a pass brings the beat forward.
      const volume = state.down ? 0.13 : state.air ? 0.24 : state.burst > 1.55 ? 0.77 : state.mode === 'race' && state.place === 1 ? 0.65 : 0.49;
      music.volume += (volume - music.volume) * Math.min(1, dt * 11);
      paint();
      if (state.finish) finish();
    }
    requestAnimationFrame(frame);
  }
  store();
  syncAudio();
  requestAnimationFrame(frame);
})();
