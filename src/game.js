'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  let render,
    graphics,
    preview = false,
    capture = null,
    lastFocus;
  const crowd = $('crowd');
  const actions = {
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    ArrowUp: 'Flip forward',
    ArrowDown: 'Brake / flip back',
    Space: 'Jump',
    KeyX: 'Trick / grab',
    ShiftLeft: 'Boost'
  };
  const aliases = {
    KeyA: 'ArrowLeft',
    KeyD: 'ArrowRight',
    KeyW: 'ArrowUp',
    KeyS: 'ArrowDown',
    ShiftRight: 'ShiftLeft'
  };
  const defaults = Object.fromEntries(Object.keys(actions).map((key) => [key, key]));
  const displayKey = (code) =>
    ({ ArrowLeft: '←', ArrowRight: '→', ArrowDown: '↓', ArrowUp: '↑', ShiftLeft: 'Shift', ShiftRight: 'R Shift' })[
      code
    ] || code.replace(/^Key|^Digit/, '');
  const binding = (code) => displayKey(best.keys[code]);
  function resolve(code) {
    const explicit = Object.keys(actions).find((key) => best.keys[key] === code);
    if (explicit) return explicit;
    const alias = aliases[code];
    return alias && best.keys[alias] === alias ? alias : null;
  }
  function graphicsForRun() {
    if (render && graphics === best.graphics) return;
    if (render) {
      render.dispose?.();
      const old = $('world');
      const fresh = old.cloneNode(false);
      fresh.removeAttribute('style');
      old.replaceWith(fresh);
    }
    graphics = best.graphics;
    render = createCourse($('world'), slowDevice && graphics === 'auto' ? 'classic' : graphics);
    if ($('world').dataset.graphics === '3D')
      $('world').addEventListener(
        'webglcontextlost',
        () => {
          if (!state) {
            graphics = null;
            return;
          }
          if (scene === 'count' || scene === 'ride') showPause();
          best.graphics = 'classic';
          graphicsForRun();
          render(state);
        },
        { once: true }
      );
    quality = 1;
    slowFrames = 0;
  }
  const music = $('music');
  const keys = new Set(),
    fingers = new Map(),
    taps = new Set();
  const labels = ['1st', '2nd', '3rd', '4th'];
  const format = (n) => n.toLocaleString('en-US');
  let scene = 'menu',
    state,
    count = 0,
    menuReturn,
    previous,
    accumulator = 0;
  let slowFrames = 0,
    quality = 1,
    slowDevice = false;
  let ctx, wind, windGain, filter, musicFilter;
  let best = {
    time: 0,
    score: 0,
    mute: false,
    rider: 'nova',
    keys: { ...defaults },
    scheme: 'assist',
    pace: '1',
    reduced: matchMedia('(prefers-reduced-motion:reduce)').matches,
    graphics: 'auto',
    light: 'night',
    showGhost: true,
    track: 'kickflip',
    musicLevel: 75,
    effects: 75,
    tips: true,
    extraTouch: false,
    medals: {}
  };
  try {
    Object.assign(best, JSON.parse(localStorage.getItem('driftline.records.v1') || '{}'));
  } catch {}

  best.keys = { ...defaults, ...best.keys };
  const ghostKey = 'driftline.ghost.v1';
  let replay = null,
    recording = null;
  try {
    const saved = JSON.parse(localStorage.getItem(ghostKey));
    if (Ghost.valid(saved) && saved.time === best.time) replay = saved;
  } catch {}
  function store() {
    const night = best.light === 'night';
    $('lightName').textContent = night ? 'Aurora' : 'Daylight';
    $('lighting').setAttribute('aria-pressed', night);
    $('lighting')
      .querySelector('path')
      .setAttribute(
        'd',
        night
          ? 'M21 14a9 9 0 0 1-11-11 9.2 9.2 0 1 0 11 11Z'
          : 'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'
      );
    for (const button of document.querySelectorAll('[data-rider]'))
      button.setAttribute('aria-pressed', button.dataset.rider === best.rider);
    try {
      localStorage.setItem('driftline.records.v1', JSON.stringify(best));
    } catch {}
    $('bestTime').textContent = best.time ? 'Best ' + Ride.clock(best.time) : '3 rivals';
    $('bestScore').textContent = best.score ? 'Best ' + format(best.score) : 'Solo';
  }

  function setupAudio() {
    if (!window.AudioContext || best.mute) return;
    if (ctx) {
      ctx.resume().catch(() => {});
      return;
    }
    ctx = new AudioContext();
    // Keep file:// playback native where an origin-restricted source can be silent.
    if (location.protocol !== 'file:' && ctx.createMediaElementSource) {
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 18500;
      ctx.createMediaElementSource(music).connect(musicFilter).connect(ctx.destination);
    }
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
    const active = (scene === 'ride' || scene === 'count' || preview) && !best.mute;
    const track = 'assets/' + best.track + '.mp3';
    if (music.getAttribute('src') !== track) music.src = track;
    if (scene !== 'ride' || best.mute) crowd.pause();
    $('sound')
      .querySelector('use')
      .setAttribute('href', best.mute ? '#muted' : '#volume');
    const label = best.mute ? 'Enable sound' : 'Mute sound';
    $('sound').title = label + ' (M)';
    $('sound').setAttribute('aria-label', label);
    music.volume = best.musicLevel * 0.007;
    crowd.volume = best.effects * 0.007;
    if (active) {
      setupAudio();
      if (musicFilter) musicFilter.frequency.setTargetAtTime(18500, ctx.currentTime, 0.05);
      music.play().catch(() => {});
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
    snap: [129, 36, 0.24],
    rush: [335, 2460, 0.44],
    ready: [822, 1670, 0.3],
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
    if (!ctx || best.mute || !best.effects || !noises[name]) return;
    if (name === 'signature' || name === 'rush' || name === 'finish') {
      crowd.currentTime = 0;
      crowd.play().catch(() => {});
    }
    const [lo, hi, t] = noises[name],
      o = ctx.createOscillator(),
      g = ctx.createGain(),
      now = ctx.currentTime;
    o.type = name === 'bail' ? 'sawtooth' : 'triangle';
    o.frequency.setValueAtTime(lo, now);
    o.frequency.exponentialRampToValueAtTime(hi, now + t);
    g.gain.setValueAtTime(0.0011 * best.effects, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(now + t + 0.01);
  }

  function view(name) {
    preview = false;
    capture = null;
    for (const el of [$('menu'), $('tools'), $('hud')]) el.inert = false;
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
    if (lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
  }

  function start(mode, quick = false) {
    graphicsForRun();
    state = Ride.start(mode, best.rider);
    recording = mode === 'race' ? Ghost.begin(state) : null;
    applyOptions();
    count = quick ? 0 : 2.09;
    $('hud').dataset.mode = mode;
    accumulator = 0;
    previous = undefined;
    if (!quick) music.currentTime = 0;
    view(quick ? 'ride' : 'count');
    window.dispatchEvent(new Event('resize'));
    fx(quick ? 'start' : 'tick');
    paint();
  }

  function dialog(title, label, content, actions) {
    if ($('overlay').hidden) lastFocus = document.activeElement;
    for (const el of [$('menu'), $('tools'), $('hud')]) el.inert = true;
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
    buttons[0].focus({ preventScroll: true });
    $('dialog').scrollTop = 0;
  }

  function applyOptions() {
    state.night = best.light === 'night';
    state.ghost = state.mode === 'race' && best.showGhost ? Ghost.playback(replay, state.time) : null;
    state.assist = best.scheme === 'assist';
    state.reduced = best.reduced;
    state.boostLatch = false;
    state.windup = state.load = state.buffer = state.queueTrick = 0;
    state.prevJump = state.prevGrab = state.prevBoost = state.autoGrab = false;
    $('trickButton').textContent = state.assist ? 'Trick' : 'Grab';
    $('touch').classList.toggle('simple', state.assist && !best.extraTouch);
    $('status').textContent = '';
    $('keys').replaceChildren();
    for (const [key, text] of [
      [binding('ArrowLeft') + ' ' + binding('ArrowRight'), 'Steer / Spin'],
      [binding('Space'), state.assist ? 'Jump' : 'Hold / Release'],
      [binding('ArrowUp') + ' ' + binding('ArrowDown'), 'Flip'],
      [binding('KeyX'), state.assist ? 'Auto trick' : 'Grab']
    ]) {
      const el = document.createElement('b');
      el.textContent = key;
      $('keys').append(el, ' ' + text + ' ');
    }
  }

  function settings() {
    const paused = scene === 'pause';
    menuReturn = () => {
      capture = null;
      preview = false;
      if (paused) {
        graphicsForRun();
        applyOptions();
        render(state);
        showPause();
      } else menu();
    };
    scene = 'settings';
    dialog('Settings', 'Ride preferences', $('preferences').content.cloneNode(true), [['Done', menuReturn]]);
    const update = () => {
      $('schemeInfo').textContent =
        best.scheme === 'assist'
          ? 'Tap Trick to jump and land a move. Tap Boost to switch it on or off. Late rotations are blocked.'
          : 'Hold jump to charge and release to launch. Hold grab or boost. Late rotations can cause a wipeout.';
      $('musicOut').textContent = best.musicLevel + '%';
      $('fxOut').textContent = best.effects + '%';
      $('listen').textContent = preview ? 'Stop music' : 'Preview music';
    };
    for (const el of document.querySelectorAll('.prefs select,.prefs input')) {
      const prop = el.type === 'checkbox' ? 'checked' : 'value';
      el[prop] = best[el.id];
      el.oninput = () => {
        if (el.id === 'graphics') slowDevice = false;
        best[el.id] = el.type === 'range' ? Number(el.value) : el[prop];
        store();
        update();
        syncAudio();
      };
    }
    $('listen').onclick = () => {
      preview = !preview;
      if (preview && best.mute) {
        best.mute = false;
        store();
      }
      syncAudio();
      update();
    };
    $('testFX').onclick = () => {
      if (best.mute) {
        best.mute = false;
        store();
        syncAudio();
      }
      setupAudio();
      fx('bank');
    };
    $('resetKeys').onclick = () => {
      best.keys = { ...defaults };
      capture = null;
      store();
      refreshBindings();
    };
    for (const [key, title] of Object.entries(actions)) {
      const button = document.createElement('button');
      button.dataset.action = key;
      button.onclick = () => {
        capture = key;
        refreshBindings('Press a key for ' + title + '. Esc cancels.');
      };
      $('bindings').append(button);
    }
    $('mapping').ontoggle = () => {
      capture = null;
      refreshBindings();
    };
    update();
    refreshBindings();
    $('scheme').focus({ preventScroll: true });
  }
  function refreshBindings(message = 'Choose an action, then press a key. Esc cancels.') {
    if (!$('keyStatus')) return;
    $('keyStatus').textContent = message;
    for (const button of document.querySelectorAll('[data-action]')) {
      const key = button.dataset.action;
      const name = document.createElement('b');
      name.textContent = key === capture ? '…' : binding(key);
      button.replaceChildren(actions[key], name);
    }
  }
  function help() {
    menuReturn = scene === 'pause' ? showPause : menu;
    scene = 'help';
    const assisted = best.scheme === 'assist';
    dialog(
      'How to play',
      assisted ? 'Assisted · Kestrel Ridge' : 'Manual · Kestrel Ridge',
      $('guide').content.cloneNode(true),
      [['Back', menuReturn]]
    );
    for (const node of document.querySelectorAll('[data-bind]')) {
      const k = node.dataset.bind;
      node.textContent =
        k === 'steer'
          ? binding('ArrowLeft') + ' ' + binding('ArrowRight')
          : k === 'flip'
            ? binding('ArrowUp') + ' ' + binding('ArrowDown')
            : binding(k);
    }
    $('jumpGuide').textContent = assisted ? 'Tap to jump' : 'Hold to charge, release to jump';
    $('trickGuide').textContent = assisted ? 'Tap for a trick, even from the snow' : 'Hold to grab in the air';
    $('boostGuide').textContent = assisted ? 'Tap to toggle boost' : 'Hold to boost';
    $('move').textContent = Ride.signatures[best.rider];
  }

  function showPause() {
    if (!state || state.finish) return;
    view('pause');
    dialog(
      'Paused',
      state.mode === 'race' ? 'Race · Kestrel Ridge' : 'Trick Run · Kestrel Ridge',
      document.createTextNode(
        Ride.clock(state.time) + '   /   ' + Math.round(state.z) + ' m   /   ' + format(state.score) + ' pts'
      ),
      [
        ['Resume', resume],
        ['Controls', help],
        ['Settings', settings],
        ['Restart', restart],
        ['Menu', menu]
      ]
    );
  }

  function resume() {
    previous = undefined;
    view(count > 0 ? 'count' : 'ride');
  }

  function restart() {
    if (state) start(state.mode, true);
  }

  function finish() {
    const s = state,
      race = s.mode === 'race';
    const record = race ? !best.time || s.time < best.time : s.score > best.score;
    if (record) {
      if (race) {
        best.time = s.time;
        best.splits = s.splits;
        replay = recording;
        replay.time = s.time;
        try {
          localStorage.setItem(ghostKey, JSON.stringify(replay));
        } catch {}
      } else best.score = s.score;
      store();
    }
    const goals = best.medals[s.rider] || [];
    const badges = [
      ['Rush', s.rushes],
      ['Skyline', s.shortcuts],
      [Ride.signatures[s.rider], s.specials],
      ['Race win', race && s.place === 1],
      ['Gold', !race && s.score >= 20000]
    ];
    for (const [goal, won] of badges) if (won && !goals.includes(goal)) goals.push(goal);
    best.medals[s.rider] = goals;
    store();
    view('result');
    if (best.effects && !best.mute) crowd.play().catch(() => {});
    const panel = document.createElement('div');
    const rows = [
      ['Race time', Ride.clock(s.time)],
      ['Trick score', format(s.score)],
      [race ? 'Draft passes' : 'Top chain', race ? s.passes : '×' + s.maxCombo],
      [s.rider + ' · Career badges', goals.length + ' / ' + badges.length]
    ];
    if (!race) {
      rows[0][0] = 'Run time';
      rows.splice(2, 0, ['Bonus rings', s.stars]);
    }
    rows.push([record ? 'New personal best' : 'Personal best', race ? Ride.clock(best.time) : format(best.score)]);
    for (const [name, val] of rows) {
      const row = document.createElement('div'),
        v = document.createElement('strong');
      row.className = 'stat';
      v.textContent = val;
      row.append(name, v);
      panel.append(row);
    }
    const title = race
      ? labels[s.place - 1] + ' place'
      : s.score >= 20000
        ? 'Gold run'
        : s.score >= 12000
          ? 'Silver run'
          : s.score >= 6000
            ? 'Bronze run'
            : 'Run complete';
    const msg = document.createElement('p');

    const breakdown = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Run details';
    const detail = document.createElement('p');
    detail.textContent =
      [
        s.landed + ' tricks',
        s.grinds + ' grinds',
        s.bails + ' bails',
        s.rushes + ' Rush boosts',
        s.specials + ' specials'
      ].join(' · ') + '.';
    breakdown.append(summary, detail);
    panel.append(breakdown);
    const target =
      badges.find(
        ([goal]) => !goals.includes(goal) && !(race && goal === 'Gold') && !(!race && goal === 'Race win')
      ) || badges.find(([goal]) => !goals.includes(goal));
    const tips = {
      Rush: 'Land three different moves in one chain.',
      Skyline: 'Boost onto the left gold rail after the tunnel.',
      'Race win': 'Draft close behind a rival, then pass.',
      Gold: 'Collect rings in Trick Run and reach 20,000.'
    };
    msg.textContent = target
      ? 'Next badge · ' +
        target[0] +
        ' — ' +
        (tips[target[0]] || 'With a full meter, tap Trick or Grab at takeoff.')
      : 'All five badges earned for ' + s.rider.toUpperCase() + '!';
    panel.append(msg);
    dialog(title, (race ? 'Race' : 'Trick Run') + ' · Kestrel Ridge', panel, [
      ['Ride again', restart],
      [race ? 'Trick Run' : 'Race', () => start(race ? 'style' : 'race')],
      ['Menu', menu]
    ]);
  }

  function say(title, detail = '', left = 0) {
    $('call').textContent = title;
    $('note').textContent = detail;
    $('airbar').classList.toggle('on', left > 0);
    $('airbar').style.background =
      'linear-gradient(to right,' +
      (left < 0.34 ? '#ff5921' : '#e0ff18') +
      ' ' +
      100 * left +
      '%,#071737 ' +
      100 * left +
      '%)';
  }

  function paint() {
    const s = state;
    if (scene !== 'count') render(s);
    const race = s.mode === 'race';
    $('pos').textContent = race ? labels[s.place - 1] + ' / 4' : format(s.score) + ' PTS';
    $('keys').hidden = !best.tips || s.time > 5 || s.air > 0;
    $('scoreBox').hidden = !s.link || (race && !s.flash);
    $('scoreBox').classList.toggle('solo', !race);
    $('energy').classList.toggle('boosting', !!s.boost);
    $('hint').hidden = !best.tips && !s.boost && s.charge > 0 && s.charge < 100;
    $('metres').textContent = format(Math.max(0, Math.ceil(Ride.length - s.z))) + ' m left';
    $('clock').textContent = race
      ? Ride.clock(s.time)
      : s.score < 6000
        ? 'Bronze 6K'
        : s.score < 12000
          ? 'Silver 12K'
          : s.score < 20000
            ? 'Gold 20K'
            : 'Gold';
    $('speed').textContent = scene === 'count' ? 0 : Math.round(s.v * 3.6);
    $('banter').textContent = s.talk && !s.air ? s.taunt : '';
    const gap = s.ghost ? Math.round(s.z - s.ghost.z) : 0;
    $('gap').textContent =
      s.ghost && s.time > 1 && Math.abs(gap) >= 1 && !s.talk && !s.air
        ? 'Best · ' + Math.abs(gap) + ' m ' + (gap > 0 ? 'behind' : 'ahead')
        : '';
    const index = s.splits.length - 1;
    const delta = s.splits[index] - best.splits?.[index];
    $('split').textContent =
      s.mode === 'race' && Number.isFinite(delta) && s.time - s.splits[index] < 2.5
        ? 'Split ' + (index + 1) + '  /  ' + (delta > 0 ? '+' : '') + delta.toFixed(2) + ' s vs best'
        : '';
    $('split').classList.toggle('ahead', delta < 0);
    $('gap').hidden = !!$('split').textContent;
    $('energy').classList.toggle('ready', s.charge >= 100);
    $('pts').textContent = format(s.score);
    $('mult').textContent = '×' + s.chain + '  ·  ' + s.link.toFixed(1) + ' s';
    $('done').style.width = $('mark').style.left = (100 * s.z) / Ride.length + '%';
    $('charge').style.width = s.charge + '%';
    const touch = matchMedia('(pointer:coarse),(max-aspect-ratio:1/1)').matches;
    const trick = touch ? (s.assist ? 'Trick' : 'Grab') : binding('KeyX');
    $('rush').textContent = s.rush
      ? 'Rush  ' + s.rush.toFixed(1) + ' s'
      : s.draft
        ? 'Draft boost'
        : s.inWake
          ? 'Drafting'
          : s.trickSet.size
            ? 'Rush  ' + s.trickSet.size + ' / 3'
            : '';
    $('rush').classList.toggle('live', !!s.rush);
    $('hint').textContent =
      s.charge >= 100
        ? trick + ' · ' + Ride.signatures[s.rider]
        : s.boost
          ? 'Boosting'
          : s.charge < 1
            ? 'Land tricks to refill'
            : touch
              ? 'Boost'
              : binding('ShiftLeft') + ' · Boost';
    if (scene === 'count')
      say(Math.ceil(count / 0.7), s.mode === 'race' ? 'Beat three rivals' : 'Aim for 20,000 pts');
    else if (s.time < 0.64) say('Go!');
    else if (s.down) say(s.notice, s.note);
    else if (s.windup > 0.16) say('', s.windup === 1 ? 'Fully loaded · release jump' : 'Hold to charge', s.windup);
    else if (s.rail) {
      const high = s.rail.end - s.rail.z >= 50;
      say(
        s.rail === Ride.skyline ? 'Skyline Express' : high ? 'Sky grind' : 'Boardslide',
        Math.round(s.railTime * (high ? 680 : 500)) + ' pts  /  Jump to exit'
      );
    } else if (s.air) {
      const left = Math.max(0, s.airLength - s.air),
        name = Ride.names(s);
      const tip =
        left < 0.47
          ? 'Land it'
          : s.signature
            ? 'Signature'
            : s.hand > 0.2
              ? 'Grab'
              : !s.stale && s.charge >= 100 && left > 1.04
                ? 'Tap ' + trick + ' for special'
                : s.assist
                  ? 'Tap ' + trick + ' for trick'
                  : 'Hold ' + trick + ' to grab';
      say(
        (s.ring ? '2× ' : '') +
          (name || (s.perfect ? 'Perfect pop' : s.pitch ? 'Flip' : s.roll ? 'Spin' : 'Airborne')),
        left.toFixed(1) + ' s' + (best.tips ? '  /  ' + tip : ''),
        left / s.airLength
      );
    } else if (s.flash > 0) say(s.notice, s.note);
    else if (!best.tips) say('');
    else if (s.z > 815 && s.z < 882) say('', '← Skyline · Boost left at 98 km/h');
    else if (s.z < 60 && s.assist) say('', touch ? 'Tap Trick for air' : 'Tap ' + trick + ' to trick');
    else if (s.z < 60)
      say('', s.mode === 'race' ? 'Blue for speed  /  Center for air' : 'Center ramp  /  Spin in the air');
    else say('');
  }

  function pauseToggle() {
    if (scene === 'help' || scene === 'settings') menuReturn();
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
  $('settings').onclick = settings;
  $('lighting').onclick = () => {
    best.light = best.light === 'night' ? 'day' : 'night';
    store();
  };
  for (const button of document.querySelectorAll('[data-rider]'))
    button.onclick = () => {
      best.rider = button.dataset.rider;
      store();
      setupAudio();
      fx('tick');
    };
  window.addEventListener('blur', () => {
    if (scene === 'ride' || scene === 'count') showPause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (scene === 'ride' || scene === 'count')) showPause();
  });
  window.addEventListener('resize', () => {
    if (state) {
      render.resize?.();
      render(state);
    }
  });

  function cycle(dir) {
    const buttons = Array.from(
      document.querySelectorAll(
        $('overlay').hidden
          ? '.options button,#lighting'
          : '#dialog button,#dialog select,#dialog input,#dialog summary'
      )
    ).filter((el) => el.getClientRects().length);
    let i = buttons.indexOf(document.activeElement);
    if (i < 0) i = dir > 0 ? -1 : 0;
    buttons[(i + dir + buttons.length) % buttons.length].focus();
  }

  function confirmAction() {
    if (
      document.activeElement instanceof HTMLButtonElement ||
      document.activeElement.matches('summary,input[type=checkbox]')
    )
      document.activeElement.click();
    else if (scene === 'menu') start('race');
    else if (!$('overlay').hidden) $('actions').firstChild.click();
  }
  window.addEventListener('keydown', (e) => {
    const k = e.code;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (capture) {
      e.preventDefault();
      if (e.repeat) return;
      if (k === 'Escape') {
        capture = null;
        refreshBindings();
        return;
      }
      if (
        !/^(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Down|Up)|Shift(Left|Right)|Space|Comma|Period|Slash|Semicolon|Bracket(Left|Right))$/.test(
          k
        ) ||
        ['KeyM', 'KeyR', 'KeyP', 'KeyF'].includes(k)
      ) {
        refreshBindings('Reserved key. Choose another key or press Esc.');
        return;
      }
      const other = Object.keys(actions).find((a) => best.keys[a] === k);
      if (other) best.keys[other] = best.keys[capture];
      best.keys[capture] = k;
      capture = null;
      store();
      refreshBindings('Saved. Duplicate bindings swap places.');
      return;
    }
    if (k === 'Tab' && !$('overlay').hidden) {
      e.preventDefault();
      cycle(e.shiftKey ? -1 : 1);
      return;
    }
    if (scene === 'settings' && k !== 'Escape' && k !== 'KeyP') return;
    if (scene === 'menu' && (k === 'Space' || k === 'Enter') && document.activeElement.matches('[data-rider]')) {
      e.preventDefault();
      if (!e.repeat) {
        document.activeElement.click();
        $('race').focus();
      }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Space', 'Enter'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === 'Enter' && document.activeElement.matches('#tools button')) confirmAction();
    else if (k === 'KeyM') mute();
    else if (k === 'KeyF') full();
    else if (k === 'Escape' || k === 'KeyP') pauseToggle();
    else if (k === 'KeyR' && state && !['help', 'settings'].includes(scene)) restart();
    else if (scene === 'ride' || scene === 'count') {
      const key = resolve(k);
      if (key) {
        keys.add(key);
        if (scene === 'ride') taps.add(key);
      }
    } else if (k === 'Enter' || k === 'Space') confirmAction();
    else if (k === 'ArrowDown' || k === 'ArrowRight') cycle(1);
    else if (k === 'ArrowUp' || k === 'ArrowLeft') cycle(-1);
  });
  window.addEventListener('keyup', (e) => {
    // A quick jump tap can start and end between two render frames.
    keys.delete(resolve(e.code));
  });
  for (const btn of document.querySelectorAll('[data-key]')) {
    btn.onpointerdown = (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, btn.dataset.key);
      if (scene === 'ride') taps.add(btn.dataset.key);
      btn.classList.add('active');
    };
    btn.onlostpointercapture =
      btn.onpointercancel =
      btn.onpointerup =
        (e) => {
          fingers.delete(e.pointerId);
          btn.classList.remove('active');
        };
  }
  let navHeld = false;

  function controls() {
    const down = (k) => keys.has(k) || taps.has(k) || (fingers.size > 0 && [...fingers.values()].includes(k));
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
      const b = (i) => !!pad.buttons[i]?.pressed,
        axis = (i) => (Math.abs(pad.axes[i]) > 0.23 ? pad.axes[i] : 0);
      k.x = k.x || +b(15) - b(14) || axis(0);
      k.y = k.y || +b(12) - b(13) || -axis(1);
      k.jump ||= b(0);
      k.grab ||= b(2);
      k.boost ||= b(7);
      const adjust = b(15) - b(14);
      const nav = b(9) || b(1) ? 'back' : b(0) ? 'accept' : axis(1) || b(12) || b(13) || adjust ? 'move' : '';

      if (nav && nav !== navHeld) {
        if (b(9) || b(1)) pauseToggle();
        else if (scene !== 'count' && scene !== 'ride') {
          const el = document.activeElement;
          if (adjust && el.matches('select,input[type=range]')) {
            if (el.matches('select'))
              el.selectedIndex = Ride.clamp(el.selectedIndex + adjust, 0, el.options.length - 1);
            else if (adjust > 0) el.stepUp();
            else el.stepDown();
            el.dispatchEvent(new Event('input'));
          } else if (b(0) && el.matches('select,input[type=range]')) cycle(1);
          else if (b(0)) confirmAction();
          else cycle(b(12) || axis(1) < 0 ? -1 : 1);
        }
      }
      navHeld = nav;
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
      slowFrames = Ride.clamp(slowFrames + (dt > (quality ? 0.045 : 0.1) ? 1 : -1), 0, 12);
      if (quality && slowFrames >= 5) {
        quality = 0;
        render.setQuality(quality);
        slowFrames = 0;
      } else if (!quality && graphics === 'auto' && $('world').dataset.graphics === '3D' && slowFrames >= 12) {
        slowDevice = true;
        graphics = null;
        graphicsForRun();
        $('status').textContent = 'Switched to classic graphics for smoother playback.';
      }
      accumulator += dt * Number(best.pace);
      const wasFull = state.charge >= 100;
      if (accumulator >= Ride.dt) taps.clear();
      while (accumulator >= Ride.dt && !state.finish) {
        Ride.tick(state, k);
        if (recording) Ghost.record(recording, state);
        accumulator -= Ride.dt;
      }
      if (recording && best.showGhost) state.ghost = Ghost.playback(replay, state.time);
      if (!wasFull && state.charge >= 100) {
        fx('ready');
        $('status').textContent = 'Signature ready';
      }
      if (state.events.includes('bank') || state.events.includes('bail'))
        $('status').textContent = state.notice + ' ' + state.note;
      if (musicFilter) {
        const frequency = state.down
          ? 480
          : state.air
            ? 1300 + (3800 * Math.abs(state.vy)) / 18
            : state.z > 576 && state.z < 752
              ? 6300
              : 18500;
        musicFilter.frequency.setTargetAtTime(frequency, ctx.currentTime, 0.082);
      }
      for (const event of state.events) fx(event);
      state.events.length = 0;
      if (windGain && !best.mute) {
        windGain.gain.setTargetAtTime(
          ((((state.air ? 0.026 : 0.052 + 0.046 * Math.abs(state.lean)) * best.effects) / 75) * state.v) / 30,
          ctx.currentTime,
          0.05
        );
        filter.frequency.setTargetAtTime(
          290 + 18 * state.v + (state.rail ? 1500 : 0) + (state.boost ? 610 : 0),
          ctx.currentTime,
          0.05
        );
      }

      // The track recedes on takeoff. A landing or a pass brings the beat forward.
      const volume =
        (best.musicLevel / 100) *
        (state.down
          ? 0.17
          : state.air
            ? 0.32
            : state.rush || state.burst > 1.55
              ? 1
              : state.rail === Ride.skyline
                ? 0.53
                : state.mode === 'race' && state.place === 1
                  ? 0.86
                  : 0.68);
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
