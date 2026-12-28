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
    const fallback = slowDevice && graphics === 'auto';
    render = createCourse($('world'), fallback ? 'classic' : graphics, lineup, fallback);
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
    // Give the replacement renderer a full-quality trial, independent of
    // the GPU's overload history. It has its own rendering budget.
    quality = 1;
    meter = Run.meter();
    $('fps').textContent = '';
  }
  const music = $('music');
  const keys = new Set(),
    fingers = new Map(),
    taps = new Set();
  const labels = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
  const format = new Intl.NumberFormat('en-US').format;
  const touchScreen = matchMedia('(pointer:coarse),(max-aspect-ratio:1/1)');
  let scene = 'menu',
    state,
    count = 0,
    menuReturn,
    previous,
    accumulator = 0;
  let meter = Run.meter(),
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
    segments: {},
    segmentTimes: {},
    daily: {},
    discoveries: {},
    fourPeakBest: 0,
    showFPS: false,
    seasons: {},
    titles: {},
    routes: {},
    mastered: {},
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
  for (const id of Roster.ids) best.seasons[id] = Cup.restore(best.seasons[id], id);
  const booth = commentary(best, $('caption'));
  const outfit = () => Locker.kit(best.rider, best.gear[best.rider], best.medals[best.rider]?.length || 0);
  const tourLength = (Ride.courses.length * Ride.length / 1000).toFixed(2) + ' km';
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
  const access = (id) => Roster.progress(id, best);
  if (!access(best.rider).open) best.rider = 'nova';
  function ratings(host, id) {
    const stats = Roster.get(id).stats;
    if (host.dataset.pilot === id) return;
    host.dataset.pilot = id;
    host.replaceChildren();
    for (const [key, label, description] of [
      ['boost', 'Boost', 'Top boost speed'],
      ['turn', 'Turn', 'Edge response'],
      ['air', 'Air', 'Ramp airtime']
    ]) {
      const row = node('div');
      row.title = description + ' · ' + stats[key] + ' / 10';
      row.setAttribute('role', 'meter');
      row.setAttribute('aria-label', label + ' · ' + description);
      row.setAttribute('aria-valuemin', 0);
      row.setAttribute('aria-valuemax', 10);
      row.setAttribute('aria-valuenow', stats[key]);
      row.style.setProperty('--level', stats[key] * 10 + '%');
      row.append(node('span', label), node('i'), node('b', stats[key]));
      host.append(row);
    }
  }
  function picker(host, select) {
    for (const id of Roster.ids) {
      const b = node('button');
      b.type = 'button';
      b.dataset.pilot = id;
      b.append(node('i', null, 'photo'), node('b', Roster.get(id).name));
      b.onclick = () => select(id, b);
      host.append(b);
    }
  }
  function markRiders(host, current) {
    for (const b of host.children) {
      const id = b.dataset.pilot;
      const { open, hint } = access(id);
      b.classList.toggle('locked', !open);
      b.classList.toggle('champion', !!best.titles[id]);
      b.setAttribute('aria-pressed', current === id);
      const title =
        Roster.get(id).name +
        (open ? (best.titles[id] ? ' · Cup champion' : '') : ' · Preview locked rider · ' + hint);
      b.title = title;
      b.setAttribute('aria-label', title);
    }
  }
  const updatePlates = Plates.bind(Ride, Locker);
  function store() {
    best.records[best.course] = { time: best.time, score: best.score, splits: best.splits };
    $('courseName').textContent = Ride.courses[best.course].name;
    document.body.classList.toggle('still', best.reduced);
    markRiders($('homeRiders'), best.rider);
    ratings($('homeStats'), best.rider);
    try {
      localStorage.setItem('driftline.records.v1', JSON.stringify(best));
    } catch {}
    const rounds = best.seasons[best.rider].length;
    $('season').textContent =
      rounds === Cup.events.length ? 'Finals' : rounds ? 'Round ' + (rounds + 1) + '/' + Cup.events.length : 'Career';
    updatePlates(best, outfit());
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
    const home = name === 'menu';
    document.body.dataset.view = home ? 'menu' : 'run';
    const dock = home ? $('menuTools') : document.body;
    if ($('tools').parentElement !== dock) dock.append($('tools'));
    $('overlay').hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    taps.clear();
    keys.clear();
    fingers.clear();
    chord = false;
    boostAt = 0;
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

  function start(mode, quick = false, live = null, line = null, round = null, attempt = null) {
    const tour = mode === 'tour';
    if (round !== null) Ride.setCourse(Cup.events[round].course);
    lastFocus = $(round !== null ? 'cup' : live ? 'online' : tour || line ? 'mountains' : mode);
    state =
      live ||
      (tour ? Ride.summit(best.rider) : line ? Ride.practice(line, best.rider) : Ride.start(mode, best.rider));
    state.round = round;
    if (attempt) {
      state.challenge = { ...attempt };
      lastFocus = $('challenges');
      state.assist = attempt.assist;
      state.challenge.log = Challenges.begin(state);
    }
    displayPose = {};
    meter = Run.meter();
    show('fps', '');
    if (!live) state.gear = outfit();
    graphicsForRun();
    $('world').setAttribute('aria-label', mountainName() + ' downhill course');
    if (live) {
      $('pause').title = 'Leave race (Esc)';
      $('pause').setAttribute('aria-label', 'Leave race');
      $('pause').querySelector('use').setAttribute('href', '#exitMark');
    }
    recording = mode === 'race' && !live && round === null ? Ghost.begin(state) : null;
    applyOptions();
    count = live ? Math.max(0.01, -network.elapsed()) : quick ? 0 : 2.09;
    $('hud').dataset.mode = state.mode;
    beforeTick = undefined;
    const challenge = Run.goals(Ride.course, best.stamps[Ride.course], state);
    trailHint = state.practice ? state.practice.goal : challenge.next?.eligible ? challenge.hint : '';
    if (round != null) {
      const event = Cup.events[round];
      trailHint =
        'Round ' +
        (round + 1) +
        ' · ' +
        (event.scores ? 'Beat ' + format(Math.max(...event.scores)) + ' pts' : mountainName());
    }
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
    state.ghost = state.challenge
      ? Ghost.playback(state.challenge.target?.track, state.time)
      : recording && best.showGhost
        ? Ghost.playback(replay, state.time)
        : null;
    state.assist = state.challenge?.assist ?? best.scheme === 'assist';
    state.reduced = best.reduced;
    if (!state.challenge) {
      state.boostLatch = false;
      state.windup = state.load = state.buffer = state.queueTrick = 0;
      state.prevJump = state.prevGrab = state.prevBoost = state.autoGrab = state.prevSpecial = false;
      state.signatureQueue = 0;
    }
    $('powerName').textContent = Roster.get(state.rider).signature;
    $('trickButton').textContent = state.assist ? 'Trick' : 'Grab';
    $('touch').classList.toggle('simple', state.assist && !best.extraTouch);
    $('status').textContent = '';
    $('fps').hidden = !best.showFPS;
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
    if (state?.challenge) {
      // A replay uses a single scheme. Keep sound, graphics, layout and
      // accessibility settings available during a timed section.
      $('scheme').disabled = true;
      $('scheme').title = 'Change controls between challenge runs';
    }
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
    const assisted = state?.challenge?.assist ?? best.scheme === 'assist';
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

  function rendererLabel() {
    const canvas = $('world');
    return canvas.dataset.graphics + ' ' + canvas.width + '×' + canvas.height;
  }
  function timing(prefix = '  /  ') {
    if (!meter.samples) return '';
    const report = Run.timing(meter);
    return (
      prefix +
      report.fps +
      ' FPS · ' +
      (best.showFPS
        ? rendererLabel() + ' · p95 ' + report.p95.toFixed(1) + ' ms · ' + meter.stalls + ' over 25 ms'
        : $('world').dataset.graphics)
    );
  }
  function showPause() {
    if (!state || state.finish || state.online) return;
    view('pause');
    dialog(
      'Paused',
      (state.round != null
        ? 'Cup · ' + (state.round + 1) + '/' + Cup.events.length
        : state.tour
          ? 'Summit Tour'
          : state.practice?.title || (state.mode === 'race' ? 'Race' : 'Trick Run')) +
        ' · ' +
        mountainName(),
      document.createTextNode(
        Ride.clock(state.time + (state.tour?.legs.reduce((n, l) => n + l.time, 0) ?? 0)) +
          '   /   ' +
          Math.round(state.z - (state.practice?.start ?? 0) + (state.tour?.stage ?? 0) * Ride.length) +
          ' m   /   ' +
          format(state.tour ? Ride.total(state) : state.score) +
          ' pts' +
          timing()
      ),
      [
        ['Resume', resume],
        ['Controls', help],
        ['Settings', settings],
        [state.tour ? 'Restart tour' : 'Restart', restart],
        ...(state.round != null
          ? [['Cup standings', cup]]
          : !state.tour && !state.challenge
            ? [['Practice lines', practiceMenu]]
            : []),
        ['Menu', menu]
      ]
    );
  }

  function resume() {
    previous = undefined;
    view(count > 0 ? 'count' : 'ride');
  }

  function restart() {
    if (state?.challenge && state.finish && state.challenge.label !== 'Rival') {
      const c = state.challenge;
      const prior = localRival(c.id);
      if (prior) {
        c.target = prior;
        c.label = 'Best';
        c.prior = prior.time;
      }
    }
    if (state && !state.online)
      start(state.tour ? 'tour' : state.mode, true, null, state.practice?.id, state.round, state.challenge);
  }

  // Challenge runs have their own records. Changing mountains for a shared
  // run is temporary. The rider's home mountain and race ghost stay intact.
  function challengeKey(id) {
    return Ride.course + '-' + id;
  }
  function localRival(id) {
    const code = best.segments[challengeKey(id)];
    if (code)
      try {
        const prior = Challenges.resolve(code);
        if (prior.id === id) return prior;
      } catch {}
    return null;
  }
  function playSection(id, day = null, friend = null) {
    const prior = localRival(id);
    const target = friend || prior || (id === 'sprint' ? Challenges.pacer() : null);
    start('style', false, null, id, null, {
      id,
      day,
      target,
      prior: prior?.time,
      assist: best.scheme === 'assist',
      label: friend ? 'Rival' : prior ? 'Best' : 'Pacer'
    });
  }
  function challenges() {
    scene = 'challenges';
    menuReturn = menu;
    const daily = Challenges.daily(Ride.course),
      line = Challenges.section(daily.id);
    const panel = node('div', null, 'challengeHub');
    const today = best.daily[Ride.course];
    const completed = today?.day === daily.day && today.id === daily.id;
    const card = node('button', null, 'dailyCard');
    card.style.setProperty('--mountain', 'url(../assets/peaks/' + Ride.course + '.webp)');
    card.append(
      node('small', completed ? '✓ Today · ' + Ride.clock(today.time) : 'Daily · ' + mountainName()),
      node('strong', line.title),
      node('span', line.goal)
    );
    card.onclick = () => playSection(daily.id, daily.day);
    const sprint = node('button', null, 'raceCard');
    sprint.append(node('strong', 'Ghost race'), node('span', '244 m sprint · Race a ghost and share your time'));
    sprint.onclick = () => playSection('sprint');
    panel.append(card, sprint);
    const choose = node('button', 'All sections', 'hubLink');
    choose.onclick = sections;
    const input = node('button', 'Enter a link', 'hubLink');
    input.onclick = () => invite();
    panel.append(choose, input);
    dialog('Challenges', 'New daily at 00:00 UTC', panel, [['Back', menu]]);
    card.focus({ preventScroll: true });
  }
  function sections() {
    scene = 'challenges';
    menuReturn = challenges;
    const panel = node('div', null, 'sectionGrid');
    for (const id of Challenges.ids) {
      const line = Challenges.section(id);
      const saved = best.segmentTimes[challengeKey(id)];
      const b = node('button');
      b.append(
        node('strong', line.title),
        node('span', line.goal),
        node('small', saved ? 'Best ' + Ride.clock(saved) : Math.round(line.end - line.start) + ' m')
      );
      b.onclick = () => playSection(id);
      panel.append(b);
    }
    dialog('Sections', mountainName() + ' · Clear a line to share it', panel, [['Back', challenges]]);
    panel.firstChild.focus({ preventScroll: true });
  }
  function invite(value = '') {
    scene = 'challenges';
    menuReturn = () => {
      Ride.setCourse(best.course);
      challenges();
    };
    const panel = node('div'),
      input = node('input', null, 'ghostLink');
    input.type = 'text';
    input.maxLength = 15000;
    input.placeholder = 'Paste a Driftline link or code';
    input.setAttribute('aria-label', input.placeholder);
    input.autocomplete = 'off';
    const message = node('p', 'You can also open a shared link directly in your browser.');
    message.setAttribute('role', 'status');
    panel.append(input, message);
    function open() {
      const code = input.value.trim().split('#ride=').at(-1);
      try {
        const { course, id } = Challenges.inspect(code);
        Ride.setCourse(course);
        const rival = Challenges.resolve(code);
        const line = Challenges.section(id);
        const info = node('div');
        info.append(
          node('div', line.title + ' · ' + Ride.clock(rival.time), 'rivalTarget'),
          node('p', line.goal + '. Clear the section faster than your rival.')
        );
        menuReturn = menu;
        dialog('Rival challenge', mountainName(), info, [
          ['Race ghost', () => playSection(id, null, rival)],
          ['Back', menu]
        ]);
      } catch {
        Ride.setCourse(best.course);
        message.textContent = 'This ghost is incomplete or from another version. Paste a new link.';
        input.focus();
        input.select();
      }
    }
    dialog('Race a friend', 'Ghost link', panel, [
      ['Load ghost', open],
      ['Back', menuReturn]
    ]);
    input.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        open();
      }
    };
    if (value) {
      input.value = value;
      open();
    } else input.focus();
  }
  function openInvitation() {
    if (!location.hash.startsWith('#ride=') || scene !== 'menu') return;
    const code = location.hash.slice(6);
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch {}
    invite(code);
  }
  function finishChallenge(s) {
    const c = s.challenge,
      line = s.practice,
      key = challengeKey(c.id);
    const success = !!s[line.stat];
    const winner = success && c.target && s.time < c.target.time;
    const personal = success && (!c.prior || s.time < c.prior);
    if (personal) c.prior = s.time;
    const code = success && c.log.ticks <= Challenges.maxTicks ? Challenges.encode(c.log) : null;
    if (personal && code) {
      best.segments[key] = code;
      best.segmentTimes[key] = s.time;
    }
    const previous = best.daily[Ride.course];
    if (
      success &&
      c.day != null &&
      (!previous || c.day > previous.day || (c.day === previous.day && s.time < previous.time))
    )
      best.daily[Ride.course] = { day: c.day, id: c.id, time: s.time };
    if (success && s.secrets) best.discoveries[s.course] = true;
    if (success) store();
    view('result');
    const panel = node('div');
    const row = (label, val) => {
      const el = node('div', label, 'stat');
      el.append(node('strong', val));
      panel.append(el);
    };
    row(personal ? 'New section best' : 'Your time', Ride.clock(s.time));
    if (c.target) {
      row(c.label, Ride.clock(c.target.time));
      if (success) {
        const diff = Math.round((s.time - c.target.time) * 1000);
        row(
          'Gap',
          diff ? Math.abs(diff / 1000).toFixed(3) + ' s ' + (diff < 0 ? 'faster' : 'slower') : 'Dead heat'
        );
      }
    }
    row('Trick score', format(s.score));
    if (c.day != null && success) panel.prepend(node('strong', '✓ Daily cleared', 'unlocked'));
    const msg = node(
      'p',
      success
        ? code
          ? 'Share this run so a friend can chase your ghost.'
          : 'Finish in 30 seconds to share.'
        : line.goal + '. Retry from the same start.'
    );
    msg.setAttribute('role', 'status');
    panel.append(msg);
    if (best.showFPS && meter.samples) panel.append(node('p', timing(''), 'padGuide'));
    const share = async () => {
      const link = location.protocol.startsWith('http')
        ? location.origin + location.pathname + '#ride=' + code
        : code;
      try {
        await navigator.clipboard.writeText(link);
        msg.textContent = 'Copied. Send it to a friend to race this section.';
      } catch {
        let input = panel.querySelector('input');
        if (!input) {
          input = node('input', null, 'ghostLink');
          input.readOnly = true;
          input.value = link;
          input.setAttribute('aria-label', 'Ghost link');
          panel.append(input);
        }
        msg.textContent = 'Copy this link or code and send it to a friend.';
        input.focus();
        input.select();
      }
    };
    dialog(
      !success
        ? 'Try again'
        : winner
          ? 'Ghost beaten'
          : c.target && s.time === c.target.time
            ? 'Dead heat'
            : c.target
              ? 'Ghost ahead'
              : 'Section clear',
      mountainName() + ' · ' + line.title,
      panel,
      [
        ['Retry', restart],
        ...(code ? [['Copy ghost', share]] : []),
        [
          'Challenges',
          () => {
            menu();
            challenges();
          }
        ],
        ['Menu', menu]
      ]
    );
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
  function finishFork(s) {
    const line = s.practice,
      key = Ride.course + '-' + line.id;
    view('result');
    const bestTime = best.lines[key];
    if (s.routeCleared && (!bestTime || s.time < bestTime)) {
      best.lines[key] = s.time;
      store();
    }
    const other = Ride.branchLine(line.key ^ 1);
    const panel = node('div');
    panel.append(
      node(
        'p',
        s.routeCleared
          ? Ride.clock(s.time) + ' · Best ' + Ride.clock(best.lines[key])
          : line.goal + '. Stay on the ' + (line.key % 2 ? 'right' : 'left') + ' at the fork.'
      )
    );
    panel.append(node('p', 'Practice only · Finish a full run to mark this trail on your map.'));
    dialog(s.routeCleared ? 'Route clear' : 'Try again', mountainName() + ' · ' + line.title, panel, [
      ['Retry', restart],
      ['Try ' + other.title, () => start('style', false, null, other.id)],
      [
        'Trail map',
        () => {
          menu();
          trailMap();
        }
      ],
      ['Menu', menu]
    ]);
  }
  function finishLine(s) {
    if (s.practice.key != null) return finishFork(s);
    const line = s.practice,
      success = s[line.stat] > 0;
    const key = Ride.course + '-' + line.id;
    const previous = best.lines[key];
    if (success && (!previous || s.score > previous)) {
      best.lines[key] = s.score;
      store();
    }
    const tips = {
      signature: 'Press Shift + Return, RB or Special at takeoff. Your signature meter starts full here.',
      switch: 'Take the middle ramp. Start a grab at takeoff, then tap again near the top of the jump.',
      press: 'Stay straight until the grind starts. Hold left or right until the press locks, then jump and grab.',
      gapTricks: 'Boost onto the orange ramp. Grab in the air and land beyond the flags.',
      sky: 'Aim left for the gold rail. Boost past 98 km/h and stay on until the end.'
    };
    view('result');
    const info = document.createElement('div');
    const summary = document.createElement('p');
    summary.textContent = success
      ? format(s.score) + ' pts  ·  ' + (previous >= s.score ? 'Best ' + format(previous) : 'New line best')
      : tips[line.id] || tips[line.stat];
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
      displayPose = {};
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
    const record = score > best.fourPeakBest;
    if (record) {
      best.fourPeakBest = score;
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
      '/' + Ride.courses.length + ' goals · ' +
      Ride.clock(tour.legs.reduce((n, leg) => n + leg.time, 0)) +
      ' · ' +
      (record ? 'New tour best' : 'Best ' + format(best.fourPeakBest));
    panel.append(summary);
    booth.call(record ? 'record' : 'finish');
    dialog(format(score) + ' pts', 'Summit Tour · ' + tourLength, panel, [
      ['Ride again', restart],
      ['Menu', menu]
    ]);
  }
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function saveRoutes(s) {
    if (s.secrets) best.discoveries[s.course] = true;
    for (const key of ['routes', 'mastered']) {
      best[key][Ride.course] = [...new Set([...(best[key][Ride.course] || []), ...s[key]])];
    }
  }
  function tableFor(history, id) {
    const table = node('div', null, 'standings');
    const current = history.at(-1);
    const rows = Cup.standings(history, id);
    for (const [i, r] of rows.entries()) {
      const row = node('div', null, r.name === id ? 'you' : '');
      const earned = current ? '+' + r.results.at(-1) : '';
      row.append(
        node('span', current ? i + 1 : '–'),
        node('strong', r.name + (id === r.name ? ' · You' : '')),
        node('small', earned),
        node('b', r.total + ' pts')
      );
      table.append(row);
    }
    return table;
  }
  function seasonPanel(history, id) {
    const panel = node('div', null, 'season');
    const chart = node('div', null, 'calendar');
    for (const [i, event] of Cup.events.entries()) {
      const result = history[i];
      const label = event.mode === 'race' ? 'Race' : 'Tricks';
      const mark = result ? labels[result.order.indexOf(id)] : label;
      const item = node('div', null, result ? 'done' : i === history.length ? 'next' : '');
      item.append(node('small', Ride.courses[event.course].name.split(' ')[0]), node('b', mark));
      item.title =
        Cup.title(event) +
        (result ? ' · ' + (event.scores ? format(result.mark) + ' pts' : Ride.clock(result.mark)) : '');
      chart.append(item);
    }
    panel.append(chart);
    return panel;
  }
  function cup() {
    menu();
    scene = 'cup';
    lastFocus = $('cup');
    menuReturn = menu;
    const id = best.rider;
    const history = best.seasons[id],
      n = history.length,
      event = Cup.events[n];
    const panel = seasonPanel(history, id);
    const name = Roster.get(id).name;
    const lead = Cup.standings(history, id)[0].name;
    const label = event ? name + ' · Round ' + (n + 1) + ' / ' + Cup.events.length : name + ' · Final standings';
    const next = event
      ? Ride.courses[event.course].name + '  /  ' + Cup.title(event)
      : lead === id
        ? 'Champion · ' + name + ' earned the gold crown'
        : lead + ' takes the cup';
    panel.append(node('strong', next, 'nextEvent'));
    if (event) {
      const tip = event.scores
        ? 'Trick target for first place · ' + format(Math.max(...event.scores)) + ' pts'
        : 'Finish ahead of five rivals. Your place earns 12, 9, 7, 5, 3 or 1 point.';
      panel.append(node('p', tip));
    }
    panel.append(tableFor(history, id));
    panel.append(
      node(
        'p',
        'Ties go to the higher finisher in the latest round. ' +
          (best.titles[id] ? 'Cup wins · ' + best.titles[id] : 'Win the cup to crown your rider.')
      )
    );
    const go = () => {
      if (!event) {
        best.seasons[id] = [];
        store();
        return cup();
      }
      start(event.mode, false, null, null, n);
    };
    dialog('Peak Cup', label, panel, [
      [!event ? 'New season' : n ? 'Continue' : 'Start season', go],
      ['Menu', menu]
    ]);
  }
  function cupFinish(s) {
    view('result');
    const id = s.rider;
    const history = Cup.accept(best.seasons[id], s);
    const result = history.at(-1),
      rank = result.order.indexOf(id);
    const panel = seasonPanel(history, id);
    const mark = s.mode === 'race' ? Ride.clock(s.time) : format(s.score) + ' pts';
    panel.append(
      node('strong', mountainName() + ' · ' + mark + ' · +' + Cup.points[rank] + ' pts', 'nextEvent'),
      tableFor(history, id)
    );
    const last = history.length === Cup.events.length;
    panel.append(
      node(
        'p',
        last
          ? 'Save to finish the season. Retry to improve this round.'
          : 'Save to advance. Retry leaves the standings unchanged.'
      )
    );
    booth.call(rank === 0 ? 'win' : 'finish');
    function commit() {
      if (s !== state || best.seasons[id].length !== s.round) return;
      best.seasons[id] = history;
      if (last && Cup.standings(history, id)[0].name === id) best.titles[id] = (best.titles[id] || 0) + 1;
      saveRoutes(s);
      store();
      cup();
    }
    dialog(labels[rank] + ' place', 'Peak Cup · Round ' + history.length + '/' + Cup.events.length, panel, [
      [last ? 'Save final' : 'Save round', commit],
      ['Retry', restart],
      ['Discard', cup]
    ]);
  }
  function finish() {
    const s = state,
      race = s.mode === 'race';
    if (s.online) return standings(network.snapshot());
    if (s.challenge) return finishChallenge(s);
    if (s.practice) return finishLine(s);
    if (s.tour) return tourFinish(s);
    if (s.round != null) return cupFinish(s);
    const locked = Roster.ids.filter((id) => !access(id).open);
    saveRoutes(s);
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
      ['Gaps cleared', s.gaps + ' / ' + Ride.courses[s.course].gaps.length],
      ['Mountain stamps', stamps.saved.length + ' / 3'],
      ['Routes mastered', best.mastered[Ride.course].length + ' / 4']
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
        s.carves + ' landing carves',
        s.grinds + ' grinds',
        s.switches + ' grab switches',
        s.presses + ' presses',
        s.railLinks + ' rail links',
        s.bails + ' bails',
        s.rushes + ' Rush boosts',
        s.specials + ' specials'
      ].join(' · ') + '.';
    if (best.showFPS && meter.samples) detail.append(timing(' '));
    const routeSummary = s.routes
      .map((key) => Ride.branchLine(key).title + (s.mastered.includes(key) ? ' ★' : ''))
      .join(' → ');
    breakdown.append(summary, node('p', routeSummary), detail);
    if (s.secrets)
      panel.prepend(
        node('strong', '◆ ' + Ride.shelf.name + ' · Hidden line' + (s.secretTricks ? ' ★' : ''), 'unlocked')
      );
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
          (tips[target[0]] || 'Fill the cyan meter. Use Shift + Return, RB or Special at takeoff.')
        : 'Mountain complete · Try the next course!';
    for (const [name, , required] of Locker.decks) {
      if (required > previousBadges && required <= goals.length) {
        const unlock = document.createElement('strong');
        unlock.className = 'unlocked';
        unlock.textContent = 'Board unlocked · ' + name;
        panel.prepend(unlock);
      }
    }
    for (const id of locked)
      if (access(id).open) {
        const r = Roster.get(id);
        panel.prepend(node('strong', 'Rider unlocked · ' + r.name + ' / ' + r.signature, 'unlocked'));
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
    const style = $('airbar').style;
    style.setProperty('--left', Ride.clamp(left, 0, 1));
    style.setProperty('--fill', left < 0.34 ? '#ff5921' : '#e0ff18');
  }

  let displayPose = {};
  function paint() {
    const s = state;
    $('hud').classList.toggle('counting', scene === 'count');
    if (scene !== 'count') render(Run.present(beforeTick, s, accumulator / Ride.dt, displayPose));
    const line = s.practice,
      tour = s.tour;
    const dots = $('field').children;
    for (let i = 0; i < dots.length; i++) {
      const r = s.rivals[i];
      dots[i].hidden = !r;
      if (r) dots[i].style.transform = 'translateX(' + Ride.clamp((100 * r.z) / Ride.length, 0, 100) + '%)';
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
    $('hint').hidden = !best.tips && !s.boost && s.charge > 0;
    const remaining = tour
      ? (Ride.courses.length - tour.stage) * Ride.length - s.z
      : (line?.end ?? Ride.length) - s.z;
    show('metres', format(Math.max(0, Math.ceil(remaining))) + ' m left');
    show(
      'clock',
      tour
        ? tour.stage + 1 + '/' + Ride.courses.length + (s[tour.stat] ? ' ✓' : '')
        : line
          ? s.challenge
            ? Ride.clock(s.time)
            : s[line.stat]
              ? '✓ Cleared'
              : line.title
          : race
            ? Ride.clock(s.time)
            : s.round != null
              ? '1st · ' + format(Math.max(...Cup.events[s.round].scores))
              : Run.medal(s.score).target
    );
    show('speed', scene === 'count' ? 0 : Math.round(s.v * 3.6));
    const gapAhead = !s.air && Ride.courses[s.course].gaps.find(g => s.z > g.start - 83 && s.z < g.start);
    const nextFork = (line?.key != null || !line) && Ride.forks.find((f) => s.z < f.start && s.z >= f.start - 98);
    const fork = $('fork');
    fork.hidden = !nextFork;
    if (nextFork) {
      const pick = s.x < 0 ? -1 : 1;
      if (fork.dataset.next !== Ride.course + '-' + nextFork.id) {
        fork.dataset.next = Ride.course + '-' + nextFork.id;
        for (const side of [-1, 1]) {
          const r = Ride.route(nextFork, side),
            sign = fork.children[side < 0 ? 0 : 1];
          sign.className = r.high ? 'high' : 'low';
          sign.replaceChildren(
            node('span', side < 0 ? '← ' + r.name : r.name + ' →'),
            node('small', r.high ? 'High · Trick' : 'Low · Boost')
          );
        }
      }
      if (fork.dataset.side !== String(pick)) fork.dataset.side = pick;
      const cue = Ride.course + '-' + nextFork.id;
      if (s.routeCue !== cue && scene === 'ride') {
        s.routeCue = cue;
        const describe = (side) => {
          const r = Ride.route(nextFork, side);
          return r.name + (r.high ? ', high trick' : ', low boost');
        };
        $('status').textContent = 'Fork ahead. Left, ' + describe(-1) + '. Right, ' + describe(1) + '.';
      }
    }
    const shelf = Ride.shelf;
    const approaching = s.z > shelf.start - 68 && s.z < shelf.start;
    const secretTip = approaching
      ? (shelf.side < 0 ? '◀ ' : '') +
        '◆ ' +
        (best.discoveries[s.course] ? shelf.name : 'Follow the diamonds') +
        (shelf.side > 0 ? ' ▶' : '')
      : s.onShelf
        ? '◆ ' + shelf.name
        : '';
    const guidance =
      s.route && !s.mastered.includes(s.route.key) && best.tips
        ? s.route.name + ' · ' + (s.route.high ? 'Land a ramp trick' : s.gates + '/2 gates')
        : '';
    show(
      'banter',
      nextFork ? '' : (s.onShelf || best.tips) && secretTip ? secretTip : s.talk && !s.air ? s.taunt : guidance
    );
    $('banter').classList.toggle('diamond', !!secretTip);
    const attempt = s.challenge;
    const gap = s.ghost ? Math.round(s.z - s.ghost.z) : 0;
    show(
      'gap',
      attempt?.target && s.time >= attempt.target.time
        ? attempt.label + ' finished · ' + Ride.clock(attempt.target.time)
        : s.ghost && s.time > 1 && Math.abs(gap) >= 1 && !s.talk && (!s.air || attempt)
          ? (attempt?.label || 'Best') + ' · ' + Math.abs(gap) + ' m ' + (gap > 0 ? 'behind' : 'ahead')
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
    $('gap').hidden = !!$('split').textContent || !!$('banter').textContent;
    const ready = s.stylePower === 100;
    const specialKey = padActive ? 'RB' : touchScreen.matches ? 'Special' : 'Shift + Return';
    $('stylePanel').classList.toggle('charged', ready);
    $('stylePanel').classList.toggle('paid', s.styleFlash > 0);
    show('powerValue', ready ? 'Ready' : s.stylePower + '%');
    const gauge = $('powerGauge');
    if (gauge.getAttribute('aria-valuenow') !== String(s.stylePower)) {
      gauge.setAttribute('aria-valuenow', s.stylePower);
      gauge.firstElementChild.style.transform = 'scaleX(' + s.stylePower / 100 + ')';
    }
    show(
      'powerHint',
      s.styleTipTime
        ? s.styleTip
        : s.signature
          ? 'In flight'
          : ready
            ? specialKey
            : s.styleFlash
              ? '+' + s.styleGain + ' signature'
              : best.tips
                ? 'Land tricks to fill'
                : ''
    );
    $('specialButton').hidden = !ready;

    show('mult', '×' + s.chain + '  ·  ' + s.link.toFixed(1) + ' s');
    const progress = tour
      ? (tour.stage + s.z / Ride.length) / Ride.courses.length
      : line
        ? (s.z - line.start) / (line.end - line.start)
        : s.z / Ride.length;
    $('done').style.transform = 'scaleX(' + progress + ')';
    $('mark').style.transform = 'translateX(' + 100 * progress + '%)';
    $('charge').style.transform = 'scaleX(' + s.charge / 100 + ')';
    const touch = touchScreen.matches;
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
      s.boost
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
          : s.round != null
            ? trailHint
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
      const tip = s.edgeIntent
        ? s.edgeIntent < 0
          ? '← Carve'
          : 'Carve →'
        : Ride.canCarve(s)
          ? 'Tap ' + steer + ' · Carve'
          : Ride.switchOpen(s)
            ? 'Tap ' + trick + ' · Switch grab'
            : s.swapFrom
              ? 'Switch · Land it'
              : left < 0.47
                ? 'Land it'
                : s.signature
                  ? 'Signature'
                  : s.hand > 0.2
                    ? 'Grab'
                    : !s.stale && ready && left > 1.04
                      ? specialKey + ' · ' + Ride.signatures[s.rider]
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
    else if (line && s[line.stat]) say('', '✓ Line cleared · Ride it out');
    else if (line?.id === 'signature') say('', specialKey + ' · ' + Ride.signatures[s.rider] + ' at takeoff');
    else if (line?.id === 'carve') say('', 'Center ramp · ' + trick + ' at takeoff, then tap a turn');
    else if (line?.id === 'hidden' && s.z < shelf.start) say('', line.goal);
    else if (line?.id === 'sprint' && s.time < 2.3)
      say('', attempt.label + ' · ' + Ride.clock(attempt.target.time));
    else if (line?.id === 'press') say('', 'Stay straight · Hold ' + steer + ' on the rail');
    else if (line?.id === 'switch')
      say('', 'Center ramp · ' + (s.assist ? 'Tap ' : 'Hold ') + trick + ' at takeoff');
    else if (gapAhead)
      say('', (gapAhead.x < 0 ? '← Left' : gapAhead.x > 0 ? 'Right →' : 'Center') + ' · ' + gapAhead.name + ' · ' +
        gapAhead.span + ' m gap' + (gapAhead.span >= 52 ? ' · Boost!' : ''));
    else if (s.z > 815 && s.z < 882) say('', '← Skyline · Boost left at 98 km/h');
    else if (s.z < 60 && s.assist) say('', touch ? 'Tap Trick for air' : 'Tap ' + trick + ' to trick');
    else if (s.z < 60)
      say('', s.mode === 'race' ? 'Blue for speed  /  Center for air' : 'Center ramp  /  Spin in the air');
    else say('');
  }

  function trailMap() {
    scene = 'trails';
    menuReturn = mountains;
    const id = Ride.course,
      panel = node('div', null, 'routeMap');
    for (const f of Ride.forks) {
      const section = node('section');
      section.append(node('strong', 'Fork ' + (f.id + 1) + ' · ' + f.start + ' m'));
      for (const d of [-1, 1]) {
        const r = Ride.route(f, d, id);
        const found = best.routes[id]?.includes(r.key),
          won = best.mastered[id]?.includes(r.key);
        const line = Ride.branchLine(r.key);
        const record = best.lines[id + '-' + line.id];
        const box = node('button', null, (r.high ? 'high' : 'low') + (won ? ' mastered' : ''));
        box.append(
          node('b', (d < 0 ? '← ' : '') + r.name + (d > 0 ? ' →' : '')),
          node('span', r.high ? 'High · Ramp trick' : 'Low · Two gates'),
          node('small', won ? '★ Mastered' : found ? 'Explored' : 'New'),
          node('strong', record ? 'Best ' + Ride.clock(record) : 'Practice')
        );
        box.onclick = () => start('style', false, null, line.id);
        section.append(box);
      }
      panel.append(section);
    }
    panel.append(
      node(
        'p',
        'Pick a route to practice. Land a ramp trick for +700 base points or clear both gates for speed. Finish a Race, Trick Run or saved cup round to keep discoveries.'
      )
    );
    const secret = node(
      'button',
      best.discoveries[id]
        ? '◆ ' + Ride.shelf.name + ' · Ride again'
        : '◆ Secret trail · Follow the violet diamonds',
      'secretTrail'
    );
    secret.onclick = () => playSection('hidden');
    panel.append(secret);
    dialog('Trail map', mountainName(), panel, [
      ['Back', mountains],
      ['Full run', () => start('style')]
    ]);
  }
  function mountains() {
    scene = 'mountains';
    menuReturn = menu;
    const choices = document.createElement('div');
    choices.className = 'trails';
    Ride.courses.forEach(({ name, conditions, temperature, level, gaps }, i) => {
      const button = document.createElement('button');
      button.setAttribute('aria-pressed', best.course === i);
      const title = document.createElement('strong');
      title.textContent = name;
      const sub = document.createElement('span');
      button.style.setProperty('--peak', 'url(../assets/peaks/' + i + '.webp)');
      sub.textContent = conditions + ' · ' + temperature + '°C · ' + level + ' · ' + gaps.length + ' gaps';
      const stamps = Run.goals(i, best.stamps[i]);
      const progress = document.createElement('small');
      progress.textContent = (best.routes[i]?.length || 0) + '/4 routes · ' + stamps.saved.length + '/3 stamps · ' + stamps.hint;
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
    title.textContent = 'Summit Tour · ' + tourLength;
    description.textContent =
      'Four mountains in a row · ' + (best.fourPeakBest ? 'Best ' + format(best.fourPeakBest) : '5,000 per goal');
    tour.append(title, description);
    tour.onclick = () => start('tour');
    choices.append(tour);
    dialog('Select mountain', Ride.courses.length + ' runs · 1,680 m each', choices, [
      ['Practice lines', practiceMenu],
      ['Trail map', trailMap],
      ['Back', menu]
    ]);
    choices.children[best.course].focus({ preventScroll: true });
  }

  function locker(inspecting = best.rider, preview = false) {
    scene = 'locker';
    let stand;
    menuReturn = () => {
      stand.dispose();
      menu();
    };
    dialog('Rider locker', 'Team Driftline', $('garage').content.cloneNode(true), [
      ['Done', menuReturn],
      [
        'Practice signature',
        () => {
          if (!access(inspecting).open) return;
          stand.dispose();
          start('style', false, null, 'signature');
          lastFocus = $('locker');
        }
      ]
    ]);
    stand = Locker.preview($('model'), best);
    let underside = false;
    function showDeck() {
      const kit = kitForPreview(),
        art = FieldPrint.sample(document, inspecting, kit);
      $('deckPreview')
        .getContext('2d')
        .drawImage(underside ? art.base : art.top, 0, 0);
      $('deckView').setAttribute(
        'aria-label',
        Locker.decks[kit.board][0] + ' · Show board ' + (underside ? 'top' : 'base')
      );
    }
    $('deckView').onclick = () => {
      underside = !underside;
      showDeck();
    };
    function kitForPreview() {
      return Locker.kit(inspecting, best.gear[inspecting], best.medals[inspecting]?.length || 0);
    }
    $('signature').onclick = () => stand.start(inspecting, kitForPreview(), true);
    function update(show = false) {
      const id = inspecting,
        gear = kitForPreview(),
        badges = best.medals[id] || [];
      const { open, hint } = access(id);
      const r = Roster.get(id);
      $('actions').lastElementChild.disabled = !open;
      $('actions').lastElementChild.textContent = open ? 'Practice signature' : 'Practice locked';
      ratings($('lockerStats'), id);
      markRiders($('riderPick'), id);
      $('pilotStatus').classList.toggle('locked', !open);
      $('pilotStatus').textContent = r.name + ' / ' + r.role + ' · ' + (open ? 'Equipped' : 'Locked · ' + hint);
      $('bio').textContent = r.signature + ' · ' + r.move;
      $('signature').textContent = '▶ ' + r.signature;
      $('signature').setAttribute('aria-label', 'Preview ' + r.signature);
      $('model').setAttribute('aria-label', r.name + ' · ' + r.signature);
      $('coatName').textContent = Locker.coats[gear.coat][0];
      $('goals').textContent =
        badges.length === 5
          ? 'Every board unlocked.'
          : 'Badges left · ' +
            ['Rush', 'Skyline', Ride.signatures[id], 'Race win', 'Gold']
              .filter((b) => !badges.includes(b))
              .join(' · ');
      if (!open) $('goals').textContent = 'Preview only · Still riding as ' + Roster.get(best.rider).name;
      $('badgeCount').textContent = open ? badges.length + ' / 5 badges' : 'Locked';
      for (const [i, b] of [...$('coats').children].entries()) {
        b.disabled = !open;
        b.setAttribute('aria-pressed', i === gear.coat);
        b.style.setProperty('--paint', Locker.kit(id, { coat: i }).color);
      }
      for (const [i, b] of [...$('boards').children].entries()) {
        const [name, , need] = Locker.decks[i];
        b.disabled = !open || badges.length < need;
        b.setAttribute('aria-pressed', i === gear.board);
        b.style.setProperty('--paint', Locker.kit(id, { board: i }, 5).deck);
        b.lastChild.textContent = !open
          ? 'Locked'
          : b.disabled
            ? need + (need === 1 ? ' badge' : ' badges')
            : i === gear.board
              ? 'Equipped'
              : '';
        b.setAttribute('aria-label', name + ' ' + b.lastChild.textContent);
      }
      showDeck();
      stand.start(id, gear, show);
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
    picker($('riderPick'), (id) => {
      inspecting = id;
      if (access(id).open) best.rider = id;
      update(true);
    });
    Locker.coats.forEach(([name], i) => (choice('coats', name, () => equip('coat', i)).title = name));
    Locker.decks.forEach(([name], i) =>
      choice('boards', name, () => equip('board', i)).append(document.createElement('span'))
    );
    function equip(key, value) {
      best.gear[best.rider] = { ...best.gear[best.rider], [key]: value };
    }
    update(preview);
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
      dialog('Race room', Ride.courses[info.course].name + ' · ' + Ride.lighting(info.course, info.night), panel, [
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
    if (['challenges', 'locker', 'lobby', 'mountains', 'online', 'practice', 'cup', 'trails'].includes(scene))
      return menuReturn();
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
    else if (scene === 'result') state?.round != null ? cup() : menu();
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
  $('cup').onclick = cup;
  $('challenges').onclick = challenges;
  $('style').onclick = () => start('style');
  $('help').onclick = help;
  $('settings').onclick = settings;
  $('mountains').onclick = mountains;
  $('locker').onclick = () => locker();
  $('watchMove').onclick = () => locker(best.rider, true);
  $('online').onclick = () => online();
  picker($('homeRiders'), (id, button) => {
    if (!access(id).open) return locker(id, true);
    best.rider = id;
    if (!best.reduced)
      button.animate?.(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }],
        { duration: 245 }
      );
    store();
    setupAudio();
    fx('tick');
  });
  window.addEventListener('blur', () => {
    keys.clear();
    fingers.clear();
    chord = false;
    boostAt = 0;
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
        $('overlay').hidden ? '#menu button' : '#dialog button,#dialog select,#dialog input,#dialog summary'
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
    if (document.activeElement.matches('#code,.ghostLink') && k !== 'Escape') return;
    if (scene === 'settings' && k !== 'Escape' && k !== 'KeyP') return;
    if (
      scene === 'menu' &&
      (k === 'Space' || k === 'Enter') &&
      document.activeElement.matches('#homeRiders button')
    ) {
      e.preventDefault();
      if (!e.repeat) {
        document.activeElement.click();
        if (scene === 'menu') $('race').focus();
      }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'Space', 'Enter'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (
      (k === 'Enter' || k === 'NumpadEnter') &&
      scene === 'ride' &&
      (e.shiftKey || !document.activeElement.matches('#tools button'))
    ) {
      e.preventDefault();
      taps.add('Signature');
      if (e.shiftKey && (keys.has('ShiftLeft') || taps.has('ShiftLeft'))) {
        chord = true;
        taps.delete('ShiftLeft');
      }
      return;
    }
    if ((k === 'Enter' || k === 'Space') && document.activeElement.matches('#tools button')) confirmAction();
    else if (k === 'KeyM') mute();
    else if (k === 'KeyF') full();
    else if (k === 'Escape' || k === 'KeyP') pauseToggle();
    else if (k === 'KeyR' && state && ['count', 'ride', 'result', 'pause'].includes(scene)) restart();
    else if (scene === 'ride' || scene === 'count') {
      const key = resolve(k);
      if (key) {
        if (key === 'ShiftLeft' && state.stylePower === 100 && e.shiftKey) boostAt = performance.now() + 130;
        keys.add(key);
        if (scene === 'ride') taps.add(key);
      }
    } else if (k === 'Enter' || k === 'Space') confirmAction();
    else if (k === 'ArrowDown' || k === 'ArrowRight') cycle(1);
    else if (k === 'ArrowUp' || k === 'ArrowLeft') cycle(-1);
  });
  window.addEventListener('keyup', (e) => {
    // A quick jump tap can start and end between two render frames.
    const key = resolve(e.code);
    if (key === 'ShiftLeft') {
      if (!chord && boostAt && scene === 'ride') taps.add('ShiftLeft');
      boostAt = 0;
      chord = false;
    }
    keys.delete(key);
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

  // Briefly reserve Shift for the chord while ready. A quick solo tap
  // still reaches assisted boost on release, even between render frames.
  let chord = false,
    boostAt = 0;
  function controls() {
    const down = (k) => keys.has(k) || taps.has(k) || (fingers.size > 0 && [...fingers.values()].includes(k));
    const k = Ride.empty();
    k.x = Number(down('ArrowRight') || down('KeyD')) - Number(down('ArrowLeft') || down('KeyA'));
    k.y = Number(down('ArrowUp') || down('KeyW')) - Number(down('ArrowDown') || down('KeyS'));
    k.grab = down('KeyX');
    k.jump = down('Space');
    k.special = down('Signature');
    if (boostAt && performance.now() >= boostAt) boostAt = 0;
    k.boost = !chord && !boostAt && !k.special && (down('ShiftLeft') || down('ShiftRight'));
    pad = null;
    try {
      if (document.hasFocus()) pad = RidePad.read(navigator.getGamepads?.());
    } catch {}
    if (!pad) {
      navHeld = '';
      padActive = suppressJump = false;
      return k;
    }
    if (pad.x || pad.y || pad.nav || pad.boost || pad.trick || pad.special) padActive = true;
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
          if (el.matches('#homeRiders button')) {
            el.click();
            if (scene === 'menu') $('race').focus();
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
    k.special ||= pad.special;
    return k;
  }

  function frame(ms) {
    const elapsed = previous === undefined ? 0 : (ms - previous) / 1000;
    const dt = Math.min(0.18, elapsed);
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
      const budget = Run.frame(meter, elapsed, quality, graphics === 'full');
      if (budget !== quality) {
        quality = budget;
        render.setQuality(quality);
      } else if (!quality && graphics === 'auto' && $('world').dataset.graphics === '3D' && meter.debt >= 15) {
        slowDevice = true;
        graphics = null;
        graphicsForRun();
        $('status').textContent = 'Switched to classic graphics for smoother playback.';
      }
      if (best.showFPS && meter.samples && !meter.frames) {
        show('fps', meter.fps + ' FPS · ' + rendererLabel());
      }
      if (state.online) {
        network.interpolate(dt);
        accumulator = Ride.clamp(network.elapsed() - state.time, 0, 1);
      } else accumulator += dt * Number(best.pace);
      const wasFull = state.stylePower === 100;
      const beforeGoal = state.tour && state[state.tour.stat];
      if (accumulator >= Ride.dt) taps.clear();
      while (accumulator >= Ride.dt && !state.finish) {
        // Only the poses either side of the last complete step enter the renderer.
        if (accumulator < 2 * Ride.dt) beforeTick = Run.capture(state, beforeTick);
        if (state.challenge) Challenges.input(state.challenge.log, k);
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
      if (state.challenge) state.ghost = Ghost.playback(state.challenge.target?.track, state.time);
      else if (recording && best.showGhost) state.ghost = Ghost.playback(replay, state.time);
      if (best.rumble && padActive) RidePad.feedback(pad, state.events);
      if (state.events.includes('bank') || state.events.includes('bail'))
        $('status').textContent = state.notice + ' ' + state.note;
      if (!wasFull && state.stylePower === 100) {
        fx('ready');
        $('status').textContent =
          state.notice +
          ' · ' +
          Ride.signatures[state.rider] +
          ' ready. Press Shift plus Return, Special or right bumper.';
      }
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
          ((((state.air
            ? 0.026
            : 0.052 +
              0.046 * state.edgeLoad +
              0.043 * state.braking +
              0.047 * state.looseSnow +
              0.075 * state.powder * state.squat) *
            best.effects * (state.course === 3 ? 1 + Festival.weather(3, state.z) * 0.48 : 1)) /
            75) *
            state.v) /
            30,
          ctx.currentTime,
          0.05
        );
        filter.frequency.setTargetAtTime(
          290 +
            18 * state.v +
            650 * state.edgeLoad +
            850 * state.braking -
            295 * state.looseSnow +
            (state.rail ? 1500 : 0) +
            (state.boost ? 610 : 0),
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
  openInvitation();
  window.addEventListener('hashchange', openInvitation);
  requestAnimationFrame(frame);
})();
