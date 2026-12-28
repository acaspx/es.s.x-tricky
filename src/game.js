'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  let render,
    graphics,
    preview = false,
    capture = null,
    lastFocus,
    network = null,
    lastLineup,
    beforeTick,
    trailHint;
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
    const lineup = [
      { id: state.rider, gear: state.gear },
      ...state.rivals.map((a) => ({ id: a.name, model: a.rider, gear: a.gear }))
    ];
    const sceneKey = JSON.stringify([Ride.course, lineup]);
    if (render && graphics === best.graphics && sceneKey === lastLineup) return;
    lastLineup = sceneKey;
    if (render) {
      render.dispose?.();
      const old = $('world');
      const fresh = old.cloneNode(false);
      fresh.removeAttribute('style');
      old.replaceWith(fresh);
    }
    graphics = best.graphics;
    render = createCourse($('world'), slowDevice && graphics === 'auto' ? 'classic' : graphics, lineup);
    if ($('world').dataset.graphics === '3D')
      $('world').addEventListener(
        'webglcontextlost',
        (event) => {
          if (event.target !== $('world')) return;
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
    quality = slowDevice && graphics === 'auto' ? 0 : 1;
    if (!quality) render.setQuality(0);
    slowFrames = 0;
  }
  const music = $('music');
  const keys = new Set(),
    fingers = new Map(),
    taps = new Set();
  const labels = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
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
    light: 'day',
    lines: {},
    tourBest: 0,
    showGhost: true,
    track: 'kickflip',
    musicLevel: 75,
    effects: 75,
    tips: true,
    extraTouch: false,
    medals: {},
    course: 0,
    records: {},
    stamps: {},
    rumble: false,
    gear: {},
    announcer: true,
    captions: true
  };
  try {
    Object.assign(best, JSON.parse(localStorage.getItem('driftline.records.v1') || '{}'));
  } catch {}

  best.keys = { ...defaults, ...best.keys };
  const booth = commentary(best, $('caption'));
  const outfit = () => Locker.kit(best.rider, best.gear[best.rider], best.medals[best.rider]?.length || 0);
  const mountainName = () => Ride.courses[Ride.course].name;
  let ghostKey;
  let replay = null,
    recording = null;
  best.course = Ride.setCourse(best.course);
  function selectCourse(id) {
    best.records[best.course] = { time: best.time, score: best.score, splits: best.splits };
    best.course = Ride.setCourse(id);
    Object.assign(best, { score: 0, time: 0, splits: [] }, best.records[best.course]);
    ghostKey = 'driftline.ghost.v1' + (best.course ? '.' + best.course : '');
    replay = null;
    try {
      const saved = JSON.parse(localStorage.getItem(ghostKey));
      if (Ghost.valid(saved) && saved.time === best.time) replay = saved;
    } catch {}
  }
  selectCourse(best.course);
  function store() {
    best.records[best.course] = { time: best.time, score: best.score, splits: best.splits };
    $('courseName').textContent = Ride.courses[best.course].name;
    $('mountains').setAttribute('aria-label', 'Choose mountain · ' + $('courseName').textContent);
    document.body.classList.toggle('still', best.reduced);
    for (const button of document.querySelectorAll('[data-rider]')) {
      const id = button.dataset.rider;
      button.querySelector('i').style.background = Locker.kit(id, best.gear[id]).color;
    }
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
    $('bestTime').textContent = best.time ? 'Best ' + Ride.clock(best.time) : '5 rivals';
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
    if (best.mute || !best.announcer) booth.stop();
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
    swap: [660, 1880, 0.13],
    press: [275, 690, 0.115],
    passGate: [560, 1540, 0.35],
    finish: [290, 1120, 0.54],
    tick: [590, 590, 0.09],
    start: [880, 880, 0.22]
  };

  function fx(name) {
    if (!ctx || best.mute || !best.effects || !noises[name]) return;
    if (name === 'signature' || name === 'rush' || (name === 'finish' && !state?.practice)) {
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
    booth.stop();
    $('netStatus').textContent = '';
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
    network?.close();
    network = null;
    Ride.setCourse(best.course);
    $('pause').title = 'Pause (P)';
    $('pause').setAttribute('aria-label', 'Pause');
    $('pause').querySelector('use').setAttribute('href', '#pauseMark');
    store();
    const backTo = lastFocus && $('menu').contains(lastFocus) ? lastFocus : $('race');
    backTo.focus({ preventScroll: true });
  }

  function start(mode, quick = false, live = null, line = null) {
    const tour = mode === 'tour';
    lastFocus = $(live ? 'online' : tour || line ? 'mountains' : mode);
    state =
      live ||
      (tour ? Ride.summit(best.rider) : line ? Ride.practice(line, best.rider) : Ride.start(mode, best.rider));
    if (!live) state.gear = outfit();
    graphicsForRun();
    $('world').setAttribute('aria-label', mountainName() + ' downhill course');
    if (live) {
      $('pause').title = 'Leave race (Esc)';
      $('pause').setAttribute('aria-label', 'Leave race');
      $('pause').querySelector('use').setAttribute('href', '#exitMark');
    }
    recording = mode === 'race' && !live ? Ghost.begin(state) : null;
    applyOptions();
    count = live ? Math.max(0.01, -network.elapsed()) : quick ? 0 : 2.09;
    $('hud').dataset.mode = state.mode;
    beforeTick = undefined;
    const challenge = Run.goals(Ride.course, best.stamps[Ride.course], state);
    trailHint = state.practice ? state.practice.goal : challenge.next?.eligible ? challenge.hint : '';
    $('field').replaceChildren(...state.rivals.map(() => document.createElement('b')));
    accumulator = 0;
    previous = undefined;
    if (!quick && !line) music.currentTime = 0;
    view(quick ? 'ride' : 'count');
    render.resize?.();
    if (!quick) render(state);
    if (quick && !line) booth.begin();
    fx(quick ? 'start' : 'tick');
    paint();
  }

  function dialog(title, label, content, actions) {
    if ($('overlay').hidden && $('menu').contains(document.activeElement)) lastFocus = document.activeElement;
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
    $('dialog').classList.toggle('results', scene === 'result');
  }

  function applyOptions() {
    state.night = state.online ? network.snapshot().night : best.light === 'night';
    state.ghost = recording && best.showGhost ? Ghost.playback(replay, state.time) : null;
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
      (assisted ? 'Assisted' : 'Manual') + ' · ' + mountainName(),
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
    if (!state || state.finish || state.online) return;
    view('pause');
    dialog(
      'Paused',
      (state.tour ? 'Summit Tour' : state.practice?.title || (state.mode === 'race' ? 'Race' : 'Trick Run')) +
        ' · ' +
        mountainName(),
      document.createTextNode(
        Ride.clock(state.time + (state.tour?.legs.reduce((n, l) => n + l.time, 0) ?? 0)) +
          '   /   ' +
          Math.round(state.z - (state.practice?.start ?? 0) + (state.tour?.stage ?? 0) * Ride.length) +
          ' m   /   ' +
          format(state.tour ? Ride.total(state) : state.score) +
          ' pts'
      ),
      [
        ['Resume', resume],
        ['Controls', help],
        ['Settings', settings],
        [state.tour ? 'Restart tour' : 'Restart', restart],
        ...(!state.tour ? [['Practice lines', practiceMenu]] : []),
        ['Menu', menu]
      ]
    );
  }

  function resume() {
    previous = undefined;
    view(count > 0 ? 'count' : 'ride');
  }

  function restart() {
    if (state && !state.online) start(state.tour ? 'tour' : state.mode, true, null, state.practice?.id);
  }

  function practiceMenu() {
    const paused = scene === 'pause';
    menuReturn = paused ? showPause : mountains;
    scene = 'practice';
    const choices = document.createElement('div');
    choices.className = 'lines';
    for (const line of Ride.lines()) {
      const option = document.createElement('button');
      const title = document.createElement('strong'),
        target = document.createElement('span'),
        record = document.createElement('small');
      title.textContent = line.title;
      target.textContent = line.goal;
      const bestLine = best.lines[Ride.course + '-' + line.id];
      record.textContent = bestLine
        ? 'Clear · ' + format(bestLine) + ' pts'
        : Math.round(line.end - line.start) + ' m';
      option.append(title, target, record);
      option.onclick = () => start('style', false, null, line.id);
      choices.append(option);
    }
    dialog(
      'Practice lines',
      mountainName() + (paused ? ' · Starting a line ends this run' : ' · Separate from full runs'),
      choices,
      [['Back', menuReturn]]
    );
    choices.firstChild.focus({ preventScroll: true });
  }
  function finishLine(s) {
    const line = s.practice,
      success = s[line.stat] > 0;
    const key = Ride.course + '-' + line.id;
    const previous = best.lines[key];
    if (success && (!previous || s.score > previous)) {
      best.lines[key] = s.score;
      store();
    }
    const tips = {
      switch: 'Take the middle ramp. Start a grab at takeoff, then tap again near the top of the jump.',
      press: 'Stay straight until the grind starts. Hold left or right until the press locks, then jump and grab.',
      sky: 'Aim left for the gold rail. Boost past 98 km/h and stay on until the end.'
    };
    view('result');
    const info = document.createElement('div');
    const summary = document.createElement('p');
    summary.textContent = success
      ? format(s.score) + ' pts  ·  ' + (previous >= s.score ? 'Best ' + format(previous) : 'New line best')
      : tips[line.id];
    info.append(summary);
    if (success && s.bestLine.length) info.append(s.bestLine.join('  /  '));
    const lines = Ride.lines();
    const next = lines[(lines.findIndex((l) => l.id === line.id) + 1) % lines.length];
    dialog(success ? 'Line complete' : 'Try again', mountainName() + ' · ' + line.title, info, [
      ['Retry', restart],
      ['Next line', () => start('style', false, null, next.id)],
      ['Trick Run', () => start('style')],
      ['Menu', menu]
    ]);
  }
  function tourFinish(s) {
    const tour = s.tour;
    if (tour.stage < Ride.courses.length - 1) {
      state = Ride.summit(s.rider, s);
      beforeTick = undefined;
      accumulator = 0;
      previous = undefined;
      booth.stop();
      graphicsForRun();
      const canvas = $('world');
      canvas.setAttribute('aria-label', mountainName() + ' downhill course');
      render.resize?.();
      if (!state.reduced) canvas.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: 370 });
      $('status').textContent = mountainName() + ' · ' + state.tour.goal;
      paint();
      return;
    }
    view('result');
    const score = Ride.total(s);
    const record = score > best.tourBest;
    if (record) {
      best.tourBest = score;
      store();
    }
    const cleared = tour.legs.filter((l) => l.cleared).length;
    const panel = document.createElement('div');
    for (const leg of tour.legs) {
      const row = document.createElement('div');
      row.className = 'stat';
      const points = document.createElement('strong');
      points.textContent = format(leg.points);
      row.append(leg.name + (leg.cleared ? ' ✓' : ''), points);
      panel.append(row);
    }
    const summary = document.createElement('p');
    summary.textContent =
      cleared +
      '/3 goals · ' +
      Ride.clock(tour.legs.reduce((n, leg) => n + leg.time, 0)) +
      ' · ' +
      (record ? 'New tour best' : 'Best ' + format(best.tourBest));
    panel.append(summary);
    booth.call(record ? 'record' : 'finish');
    dialog(format(score) + ' pts', 'Summit Tour · 5.04 km', panel, [
      ['Ride again', restart],
      ['Menu', menu]
    ]);
  }
  function finish() {
    const s = state,
      race = s.mode === 'race';
    if (s.online) return standings(network.snapshot());
    if (s.practice) return finishLine(s);
    if (s.tour) return tourFinish(s);
    const stamps = Run.goals(Ride.course, best.stamps[Ride.course], s);
    best.stamps[Ride.course] = stamps.saved;
    const prior = race ? best.time : best.score;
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
    const previousBadges = goals.length;
    const badges = [
      ['Rush', s.rushes],
      ['Skyline', s.shortcuts],
      [Ride.signatures[s.rider], s.specials],
      ['Race win', race && s.place === 1],
      ['Gold', !race && Run.medal(s.score).gold]
    ];
    for (const [goal, won] of badges) if (won && !goals.includes(goal)) goals.push(goal);
    best.medals[s.rider] = goals;
    store();
    view('result');
    booth.call(race && s.place === 1 ? 'win' : record ? 'record' : 'finish');
    if (best.effects && !best.mute) crowd.play().catch(() => {});
    const panel = document.createElement('div');
    const diff = race ? Number((prior - s.time).toFixed(2)) : s.score - prior;
    const comparison =
      diff === 0
        ? 'Matched best'
        : race
          ? Math.abs(diff).toFixed(2) + ' s ' + (diff > 0 ? 'faster' : 'slower')
          : (diff > 0 ? '+' : '−') + format(Math.abs(diff)) + ' pts';
    const rows = [
      [
        record ? 'New personal best' : race ? 'Race time' : 'Trick score',
        race ? Ride.clock(s.time) : format(s.score)
      ],
      ...(prior ? [['vs previous best', comparison]] : []),
      [race ? 'Draft passes' : 'Top chain', race ? s.passes : '×' + s.maxCombo],
      [s.rider + ' · Badges', goals.length + ' / ' + badges.length],
      ['Mountain stamps', stamps.saved.length + ' / 3']
    ];
    for (const [name, val] of rows) {
      const row = document.createElement('div'),
        v = document.createElement('strong');
      row.className = 'stat';
      v.textContent = val;
      row.append(name, v);
      panel.append(row);
    }
    const title = race ? labels[s.place - 1] + ' place' : Run.medal(s.score).title;
    const msg = document.createElement('p');

    const breakdown = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Run details';
    const detail = document.createElement('p');
    detail.textContent =
      [
        race ? format(s.score) + ' pts' : Ride.clock(s.time),
        ...(race ? [] : [s.stars + ' rings']),
        s.pads + ' pads',
        s.transfers + ' transfers',
        s.landed + ' tricks',
        s.grinds + ' grinds',
        s.switches + ' grab switches',
        s.presses + ' presses',
        s.railLinks + ' rail links',
        s.bails + ' bails',
        s.rushes + ' Rush boosts',
        s.specials + ' specials'
      ].join(' · ') + '.';
    breakdown.append(summary, detail);
    if (s.bestLine.length) {
      const sequence = document.createElement('p');
      sequence.textContent = 'Best line · ' + format(s.bestLinePoints) + ' pts · ' + s.bestLine.join('  /  ');
      breakdown.append(sequence);
    }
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
    if (stamps.earned.length) {
      const earned = document.createElement('strong');
      earned.className = 'unlocked';
      earned.textContent = 'Stamped · ' + stamps.earned.map((item) => item.label).join(' / ');
      panel.prepend(earned);
    }
    msg.textContent = stamps.next
      ? 'Next stamp · ' + stamps.hint
      : target
        ? 'Next badge · ' +
          target[0] +
          ' — ' +
          (tips[target[0]] || 'With a full meter, tap Trick or Grab at takeoff.')
        : 'Mountain complete · Try the next course!';
    for (const [name, , required] of Locker.decks) {
      if (required > previousBadges && required <= goals.length) {
        const unlock = document.createElement('strong');
        unlock.className = 'unlocked';
        unlock.textContent = 'Board unlocked · ' + name;
        panel.prepend(unlock);
      }
    }
    panel.append(msg);
    dialog(title, (race ? 'Race' : 'Trick Run') + ' · ' + mountainName(), panel, [
      ['Ride again', restart],
      [race ? 'Trick Run' : 'Race', () => start(race ? 'style' : 'race')],
      [
        'Next mountain',
        () => {
          selectCourse((Ride.course + 1) % Ride.courses.length);
          store();
          start(s.mode);
        }
      ],
      ['Menu', menu]
    ]);
  }

  function show(id, value) {
    const el = $(id),
      text = String(value);
    if (el.textContent !== text) el.textContent = text;
  }
  function say(title, detail = '', left = 0) {
    $('call').classList.toggle('long', String(title).length > 17);
    show('call', title);
    show('note', detail);
    $('airbar').classList.toggle('on', left > 0);
    if (!left) return;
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
    $('hud').classList.toggle('counting', scene === 'count');
    if (scene !== 'count') render(Run.present(beforeTick, s, accumulator / Ride.dt));
    const line = s.practice,
      tour = s.tour;
    const dots = $('field').children;
    for (let i = 0; i < dots.length; i++) {
      const r = s.rivals[i];
      dots[i].hidden = !r;
      if (r) dots[i].style.left = Ride.clamp((100 * r.z) / Ride.length, 0, 100) + '%';
    }
    const race = s.mode === 'race';
    show(
      'pos',
      race
        ? labels[s.place - 1] + ' / ' + (s.field || s.rivals.length + 1)
        : format(tour ? Ride.total(s) : s.score) + ' PTS'
    );
    $('keys').hidden = !!line || padActive || !best.tips || s.time > 5 || s.air > 0;
    $('scoreBox').hidden = !s.link || (race && !s.flash);

    $('energy').classList.toggle('boosting', !!s.boost);
    $('hint').hidden = !best.tips && !s.boost && s.charge > 0 && s.charge < 100;
    const remaining = tour
      ? (Ride.courses.length - tour.stage) * Ride.length - s.z
      : (line?.end ?? Ride.length) - s.z;
    show('metres', format(Math.max(0, Math.ceil(remaining))) + ' m left');
    show(
      'clock',
      tour
        ? tour.stage + 1 + '/3' + (s[tour.stat] ? ' ✓' : '')
        : line
          ? s[line.stat]
            ? '✓ Cleared'
            : line.title
          : race
            ? Ride.clock(s.time)
            : Run.medal(s.score).target
    );
    show('speed', scene === 'count' ? 0 : Math.round(s.v * 3.6));
    show('banter', s.talk && !s.air ? s.taunt : '');
    const gap = s.ghost ? Math.round(s.z - s.ghost.z) : 0;
    show(
      'gap',
      s.ghost && s.time > 1 && Math.abs(gap) >= 1 && !s.talk && !s.air
        ? 'Best · ' + Math.abs(gap) + ' m ' + (gap > 0 ? 'behind' : 'ahead')
        : ''
    );
    const index = s.splits.length - 1;
    const delta = s.splits[index] - best.splits?.[index];
    show(
      'split',
      recording && Number.isFinite(delta) && s.time - s.splits[index] < 2.5
        ? 'Split ' + (index + 1) + '  /  ' + (delta > 0 ? '+' : '') + delta.toFixed(2) + ' s vs best'
        : ''
    );
    $('split').classList.toggle('ahead', delta < 0);
    $('gap').hidden = !!$('split').textContent;
    $('energy').classList.toggle('ready', s.charge >= 100);

    show('mult', '×' + s.chain + '  ·  ' + s.link.toFixed(1) + ' s');
    const progress = tour
      ? (tour.stage + s.z / Ride.length) / Ride.courses.length
      : line
        ? (s.z - line.start) / (line.end - line.start)
        : s.z / Ride.length;
    $('done').style.width = $('mark').style.left = 100 * progress + '%';
    $('charge').style.width = s.charge + '%';
    const touch = matchMedia('(pointer:coarse),(max-aspect-ratio:1/1)').matches;
    const trick = padActive ? 'X' : touch ? (s.assist ? 'Trick' : 'Grab') : binding('KeyX');
    const jump = padActive ? 'A' : touch ? 'Jump' : binding('Space');
    const steer = touch || padActive ? '← or →' : binding('ArrowLeft') + ' or ' + binding('ArrowRight');
    $('message').classList.toggle('switch', best.tips && Ride.switchOpen(s));
    show(
      'rush',
      s.rush
        ? 'Rush  ' + s.rush.toFixed(1) + ' s'
        : s.draft
          ? 'Draft boost'
          : s.inWake
            ? 'Drafting'
            : s.trickSet.size
              ? 'Rush  ' + s.trickSet.size + ' / 3'
              : ''
    );
    $('rush').classList.toggle('live', !!s.rush);
    show(
      'hint',
      s.charge >= 100
        ? trick + ' · ' + Ride.signatures[s.rider]
        : s.boost
          ? 'Boosting'
          : s.charge < 1
            ? 'Land tricks to refill'
            : touch
              ? 'Boost'
              : (padActive ? 'RT' : binding('ShiftLeft')) + ' · Boost'
    );
    if (scene === 'count')
      say(
        s.online && count > 3 ? 'Ready' : Math.ceil(count / (s.online ? 1 : 0.7)),
        s.online
          ? 'P' + network.snapshot().me + ' · ' + mountainName()
          : tour
            ? 'Summit Tour · ' + tour.goal
            : line
              ? line.goal
              : best.tips && trailHint
                ? 'Stamp · ' + trailHint
                : s.mode === 'race'
                  ? 'Beat five rivals'
                  : 'Aim for 20,000 pts'
      );
    else if (tour && s.time < 1.55 && !s.air && !s.rail) say(mountainName(), tour.goal + ' · +5,000');
    else if (s.time < 0.64 && !line) say('Go!');
    else if (s.down) say(s.notice, s.note);
    else if (s.windup > 0.16) say('', s.windup === 1 ? 'Fully loaded · release jump' : 'Hold to charge', s.windup);
    else if (s.rail) {
      const sky = s.rail === Ride.skyline;
      const name = s.press
        ? s.press > 0
          ? 'Nose press'
          : 'Tail press'
        : s.transfer && s.railTime < 0.6
          ? 'Rail transfer'
          : sky
            ? 'Skyline Express'
            : s.rail.end - s.rail.z >= 50
              ? 'Sky grind'
              : 'Boardslide';
      const points = Math.round(s.railTime * (s.rail.end - s.rail.z >= 50 ? 680 : 500)) + (s.press ? 360 : 0);
      const hint = sky
        ? 'Ride to the end'
        : s.press
          ? (s.assist ? trick : 'Release ' + jump) + ' · Pop out'
          : 'Hold ' + steer + ' to press';
      say(
        name,
        format(points) + ' pts' + (best.tips ? '  /  ' + hint : ''),
        !s.press ? Math.min(1, Math.abs(s.pressHeld) / 0.28) : 0
      );
    } else if (s.air) {
      const left = Math.max(0, s.airLength - s.air),
        name = Ride.names(s);
      const tip = Ride.switchOpen(s)
        ? 'Tap ' + trick + ' · Switch grab'
        : s.swapFrom
          ? 'Switch · Land it'
          : left < 0.47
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
    else if (tour && !s[tour.stat] && s.z < 80) say('', tour.goal + ' · +5,000');
    else if (line && s[line.stat]) say('', 'Line cleared · Ride it out');
    else if (line?.id === 'press') say('', 'Stay straight · Hold ' + steer + ' on the rail');
    else if (line?.id === 'switch')
      say('', 'Center ramp · ' + (s.assist ? 'Tap ' : 'Hold ') + trick + ' at takeoff');
    else if (s.z > 815 && s.z < 882) say('', '← Skyline · Boost left at 98 km/h');
    else if (s.z < 60 && s.assist) say('', touch ? 'Tap Trick for air' : 'Tap ' + trick + ' to trick');
    else if (s.z < 60)
      say('', s.mode === 'race' ? 'Blue for speed  /  Center for air' : 'Center ramp  /  Spin in the air');
    else say('');
  }

  function mountains() {
    scene = 'mountains';
    menuReturn = menu;
    const choices = document.createElement('div');
    choices.className = 'trails';
    Ride.courses.forEach(({ name, line }, i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-pressed', best.course === i);
      const title = document.createElement('strong');
      title.textContent = name;
      const sub = document.createElement('span');
      sub.textContent = line;
      const stamps = Run.goals(i, best.stamps[i]);
      const progress = document.createElement('small');
      progress.textContent = stamps.saved.length + '/3 stamps · ' + stamps.hint;
      button.append(title, sub, progress);
      button.onclick = () => {
        selectCourse(i);
        menu();
      };
      choices.append(button);
    });
    const tour = document.createElement('button');
    tour.className = 'tour';
    const title = document.createElement('strong'),
      description = document.createElement('span');
    title.textContent = 'Summit Tour · 5.04 km';
    description.textContent =
      'Three mountains in a row · ' + (best.tourBest ? 'Best ' + format(best.tourBest) : '5,000 per goal');
    tour.append(title, description);
    tour.onclick = () => start('tour');
    choices.append(tour);
    dialog('Select mountain', 'Three runs · 1,680 m each', choices, [
      ['Practice lines', practiceMenu],
      ['Back', menu]
    ]);
    choices.children[best.course].focus({ preventScroll: true });
  }

  function locker() {
    scene = 'locker';
    let stand;
    menuReturn = () => {
      stand.dispose();
      menu();
    };
    dialog('Rider locker', 'Team Driftline', $('garage').content.cloneNode(true), [['Done', menuReturn]]);
    stand = Locker.preview($('model'), best);
    function update() {
      const id = best.rider,
        gear = outfit(),
        badges = best.medals[id] || [];
      $('signature').textContent = Ride.signatures[id];
      $('coatName').textContent = Locker.coats[gear.coat][0];
      $('badgeCount').textContent = badges.length + ' / 5 badges';
      $('goals').textContent =
        badges.length === 5
          ? 'Every board unlocked.'
          : 'Badges left · ' +
            ['Rush', 'Skyline', Ride.signatures[id], 'Race win', 'Gold']
              .filter((b) => !badges.includes(b))
              .join(' · ');
      for (const button of $('riderPick').children) button.setAttribute('aria-pressed', button.value === id);
      for (const [i, b] of [...$('coats').children].entries()) {
        b.setAttribute('aria-pressed', i === gear.coat);
        b.style.setProperty('--paint', Locker.kit(id, { coat: i }).color);
      }
      for (const [i, b] of [...$('boards').children].entries()) {
        const [name, , need] = Locker.decks[i];
        b.disabled = badges.length < need;
        b.setAttribute('aria-pressed', i === gear.board);
        b.style.setProperty('--paint', Locker.kit(id, { board: i }, 5).deck);
        b.lastChild.textContent = b.disabled
          ? need + (need === 1 ? ' badge' : ' badges')
          : i === gear.board
            ? 'Equipped'
            : '';
        b.setAttribute('aria-label', name + ' ' + b.lastChild.textContent);
      }
      stand.start(id, gear);
      store();
    }
    function choice(parent, name, cb) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = name;
      b.setAttribute('aria-label', name);
      b.onclick = () => {
        cb();
        update();
      };
      $(parent).append(b);
      return b;
    }
    for (const id of ['nova', 'jett']) choice('riderPick', id, () => (best.rider = id)).value = id;
    Locker.coats.forEach(([name], i) => (choice('coats', name, () => equip('coat', i)).title = name));
    Locker.decks.forEach(([name], i) =>
      choice('boards', name, () => equip('board', i)).append(document.createElement('span'))
    );
    function equip(key, value) {
      best.gear[best.rider] = { ...best.gear[best.rider], [key]: value };
    }
    update();
  }

  function online(message = '') {
    scene = 'online';
    $('netStatus').textContent = '';
    menuReturn = menu;
    dialog('Online race', 'Private · 2–6 riders', $('joinPanel').content.cloneNode(true), [['Back', menu]]);
    $('venue').textContent = mountainName();
    const local = location.protocol === 'file:';
    $('roomHint').textContent = local
      ? 'Private rooms need a server. Use npm start and open http://localhost:8000.'
      : message || 'Race at 100% speed. Online runs do not affect solo records.';
    $('host').disabled = $('enterRoom').querySelector('button').disabled = local;
    const enter = (action) => {
      if (network || local) return;
      const code = $('code').value.trim().toUpperCase();
      if (action === 'join' && !/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
        $('roomHint').textContent = 'Check the 8-character room code.';
        $('code').focus();
        return;
      }
      setupAudio();
      $('roomHint').textContent = 'Connecting…';
      network = privateRace({
        onLobby: lobby,
        onStart: (rider, info) => {
          Ride.setCourse(info.course);
          start('race', false, rider);
        },
        onResults: standings,
        onConnection: (msg) => {
          if ($('roomHint') && msg) $('roomHint').textContent = msg;
          if (!(state?.leaveUntil > performance.now())) $('netStatus').textContent = msg;
        },
        onError: (msg) => {
          const riding = !!state;
          network?.close();
          network = null;
          if (riding) {
            view('result');
            dialog('Disconnected', 'Private race', document.createTextNode(msg), [['Menu', menu]]);
          } else online(msg);
        }
      });
      const { coat, board } = outfit();
      network.enter(action, {
        code,
        rider: best.rider,
        coat,
        board,
        course: best.course,
        night: best.light === 'night'
      });
    };
    $('host').onclick = () => enter('create');
    $('enterRoom').onsubmit = (e) => {
      e.preventDefault();
      enter('join');
    };
  }
  function lobby(info) {
    const host = info.host === info.me;
    if (scene !== 'lobby' || !$('rosterList')) {
      scene = 'lobby';
      const panel = document.createElement('div');
      panel.innerHTML =
        '<button id="copyCode" class="invite" title="Copy room code"></button><div id="rosterList"></div><p id="roomHint" role="status"></p>';
      dialog('Race room', Ride.courses[info.course].name + ' · ' + (info.night ? 'Aurora' : 'Daylight'), panel, [
        [
          'Start race',
          () => {
            if (network) {
              network.begin();
              $('actions').firstChild.disabled = true;
            }
          }
        ],
        ['Leave', menu]
      ]);
      $('copyCode').textContent = info.code + ' · Copy';
      $('copyCode').onclick = async () => {
        try {
          await navigator.clipboard.writeText(info.code);
          $('copyCode').textContent = info.code + ' · Copied';
        } catch {
          $('copyCode').textContent = info.code;
          window.prompt('Copy this room code', info.code);
        }
      };
      $('copyCode').focus();
    }
    const startButton = $('actions').firstChild;
    startButton.hidden = !host;
    startButton.disabled = info.players.length < 2;
    const hint =
      info.players.length < 2
        ? 'Share the code with a friend to start.'
        : host
          ? 'Start when everyone is here.'
          : 'Waiting for the host to start.';
    if ($('roomHint').textContent !== hint) $('roomHint').textContent = hint;
    playerRows(info, false);
  }
  function playerRows(info, results) {
    const score = (p) => p.done || (p.out ? Infinity : 4000 - p.z);
    const sorted = [...info.players].sort((a, b) => score(a) - score(b) || a.id - b.id);
    const rows = sorted.map((p, i) => {
      const row = document.createElement('div'),
        stat = document.createElement('strong');
      row.className = 'stat';
      stat.textContent = results
        ? p.done
          ? Ride.clock(p.done)
          : p.out
            ? 'Left'
            : Math.floor(p.z) + ' m'
        : info.host === p.id
          ? 'Host'
          : 'Ready';
      row.append(
        (results && p.done ? labels[i] + ' · ' : '') +
          'P' +
          p.id +
          ' ' +
          p.rider +
          (p.id === info.me ? ' (you)' : ''),
        stat
      );
      return row;
    });
    $('rosterList').replaceChildren(...rows);
    return sorted;
  }
  function standings(info) {
    if (scene !== 'result') {
      view('result');
      const panel = document.createElement('div');
      panel.innerHTML = '<div id="rosterList"></div><p id="roomHint" role="status"></p>';
      dialog('Across the line', mountainName() + ' · Private race', panel, [['Menu', menu]]);
      booth.call('finish');
    }
    const sorted = playerRows(info, true);
    const final = sorted.every((p) => p.done || p.out);
    $('heading').textContent = final
      ? labels[sorted.findIndex((p) => p.id === info.me)] + ' place'
      : 'Across the line';
    const hint = final ? 'Final standings' : 'Waiting for finish times…';
    if ($('roomHint').textContent !== hint) $('roomHint').textContent = hint;
  }
  window.addEventListener('pagehide', () => network?.close());

  function pauseToggle() {
    if (['locker', 'lobby', 'mountains', 'online', 'practice'].includes(scene)) return menuReturn();
    if (state?.online && scene !== 'result') {
      if (performance.now() < (state.leaveUntil || 0)) return menu();
      state.leaveUntil = performance.now() + 3500;
      $('netStatus').textContent = 'Race continues · press again to leave';
      const active = state;
      setTimeout(() => {
        if (active === state) $('netStatus').textContent = '';
      }, 3500);
      return;
    }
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
  $('mountains').onclick = mountains;
  $('locker').onclick = locker;
  $('online').onclick = () => online();
  $('lighting').onclick = () => {
    best.light = best.light === 'night' ? 'day' : 'night';
    store();
  };
  for (const button of document.querySelectorAll('[data-rider]'))
    button.onclick = () => {
      best.rider = button.dataset.rider;
      if (!best.reduced)
        button.animate?.(
          [{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }],
          { duration: 245 }
        );
      store();
      setupAudio();
      fx('tick');
    };
  window.addEventListener('blur', () => {
    keys.clear();
    fingers.clear();
    taps.clear();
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
          ? '.options button,#mountains,#lighting'
          : '#dialog button,#dialog select,#dialog input,#dialog summary'
      )
    ).filter((el) => !el.disabled && el.getClientRects().length);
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
    padActive = false;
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
    if (document.activeElement.matches('#code') && k !== 'Escape') return;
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
    if ((k === 'Enter' || k === 'Space') && document.activeElement.matches('#tools button')) confirmAction();
    else if (k === 'KeyM') mute();
    else if (k === 'KeyF') full();
    else if (k === 'Escape' || k === 'KeyP') pauseToggle();
    else if (k === 'KeyR' && state && ['count', 'ride', 'result', 'pause'].includes(scene)) restart();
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
      padActive = false;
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
  let navHeld = '',
    pad = null,
    padActive = false,
    suppressJump = false;

  function controls() {
    const down = (k) => keys.has(k) || taps.has(k) || (fingers.size > 0 && [...fingers.values()].includes(k));
    const k = Ride.empty();
    k.x = Number(down('ArrowRight') || down('KeyD')) - Number(down('ArrowLeft') || down('KeyA'));
    k.y = Number(down('ArrowUp') || down('KeyW')) - Number(down('ArrowDown') || down('KeyS'));
    k.grab = down('KeyX');
    k.jump = down('Space');
    k.boost = down('ShiftLeft') || down('ShiftRight');
    pad = null;
    try {
      if (document.hasFocus()) pad = RidePad.read(navigator.getGamepads?.());
    } catch {}
    if (!pad) {
      navHeld = '';
      padActive = suppressJump = false;
      return k;
    }
    if (pad.x || pad.y || pad.nav || pad.boost || pad.trick) padActive = true;
    if (!pad.a) suppressJump = false;
    const riding = scene === 'ride' || scene === 'count';
    const nav = pad.nav;
    if (nav && nav !== navHeld) {
      if (nav === 'back') pauseToggle();
      else if (nav === 'retry' && (riding || scene === 'result' || scene === 'pause')) restart();
      else if (!riding && nav !== 'retry') {
        const el = document.activeElement;
        const adjust = Math.abs(pad.x) > 0.52 && Math.abs(pad.x) > Math.abs(pad.y) ? Math.sign(pad.x) : 0;
        if (nav === 'accept') {
          suppressJump = true;
          if (el.matches('[data-rider]')) {
            el.click();
            $('race').focus();
          } else if (el.matches('select,input[type=range]')) cycle(1);
          else confirmAction();
        } else if (adjust && el.matches('select,input[type=range]')) {
          if (el.matches('select'))
            el.selectedIndex = Ride.clamp(el.selectedIndex + adjust, 0, el.options.length - 1);
          else if (adjust > 0) el.stepUp();
          else el.stepDown();
          el.dispatchEvent(new Event('input'));
        } else cycle(nav === 'previous' ? -1 : 1);
      }
    }
    navHeld = nav;
    k.x ||= state?.air && Math.abs(pad.x) < 0.35 ? 0 : pad.x;
    k.y ||= Math.abs(pad.y) > 0.35 ? Math.sign(pad.y) : 0;
    k.jump ||= pad.a && !suppressJump;
    k.grab ||= pad.trick;
    k.boost ||= pad.boost;
    return k;
  }

  function frame(ms) {
    const dt = previous === undefined ? 0 : Math.min(0.18, (ms - previous) / 1000);
    previous = ms;
    const activeState = state,
      activeScene = scene;
    const k = controls();
    // A controller menu action may have created a run during this frame.
    if (state !== activeState || scene !== activeScene) {
      requestAnimationFrame(frame);
      return;
    }
    if (scene === 'count') {
      const beat = state.online ? 1 : 0.7;
      const n = Math.ceil(count / beat);
      count = Math.max(0, state.online ? -network.elapsed() : count - dt);
      if (count <= 0) {
        scene = 'ride';
        fx('start');
        if (!state.practice) booth.begin();
      } else if (n !== Math.ceil(count / beat)) fx('tick');
      paint();
    } else if (scene === 'ride') {
      // Count sustained misses, weighting unusually long frames more than
      // small jitter. Ignore one isolated stall on a new slope.
      slowFrames = Run.load(slowFrames, dt, quality);
      if (quality && slowFrames >= 9) {
        quality = 0;
        render.setQuality(quality);
        slowFrames = 0;
      } else if (!quality && graphics === 'auto' && $('world').dataset.graphics === '3D' && slowFrames >= 15) {
        slowDevice = true;
        graphics = null;
        graphicsForRun();
        $('status').textContent = 'Switched to classic graphics for smoother playback.';
      }
      if (state.online) {
        network.interpolate(dt);
        accumulator = Ride.clamp(network.elapsed() - state.time, 0, 1);
      } else accumulator += dt * Number(best.pace);
      const wasFull = state.charge >= 100;
      const beforeGoal = state.tour && state[state.tour.stat];
      if (accumulator >= Ride.dt) taps.clear();
      while (accumulator >= Ride.dt && !state.finish) {
        // Only the poses either side of the last complete step enter the renderer.
        if (accumulator < 2 * Ride.dt) beforeTick = Run.capture(state, beforeTick);
        Ride.tick(state, k);
        if (recording) Ghost.record(recording, state);
        accumulator -= Ride.dt;
      }
      if (state.tour && !beforeGoal && state[state.tour.stat]) {
        state.note = 'Tour goal · +5,000';
        state.notice = state.tour.goal;
        state.flash = 1.48;
        state.events.push('passGate');
        $('status').textContent = 'Tour goal cleared · 5,000 points';
      }
      if (recording && best.showGhost) state.ghost = Ghost.playback(replay, state.time);
      if (!wasFull && state.charge >= 100) {
        fx('ready');
        $('status').textContent = 'Signature ready';
      }
      if (best.rumble && padActive) RidePad.feedback(pad, state.events);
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
      if (!state.practice) booth.observe(state);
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
        (booth.active() ? 0.4 : 1) *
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
