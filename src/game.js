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
  const ovation = $('ovation');
  let podiumBus;
  function classicStage() {
    return lostContext || best.graphics==='classic' || (best.graphics==='auto' && slowDevice);
  }
  function clearCeremony() {
    const panel=$('details').querySelector('.ceremony');
    if (panel) {
      panel.dispose?.();
      panel.remove();
      ovation.pause();
    }
  }
  function cheerPodium(wonRace = false) {
    if (best.mute || !best.effects || document.hidden) return;
    crowd.pause();
    // The crowd has a soft attack and is quieter under the longer win call.
    // Keep it on Effects, independent of both Voice and the radio switch.
    const level = best.effects * (wonRace ? .00155 : .00255);
    if (podiumBus) podiumBus.gain.value = level;
    else ovation.volume = level;
    ovation.currentTime=0;
    ovation.play().catch(()=>{});
  }
  const actions = {
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
    ArrowUp: 'Tuck / flip forward',
    ArrowDown: 'Brake / flip back',
    Space: 'Jump',
    KeyX: 'Trick / grab',
    KeyC: 'Tail press',
    KeyV: 'Arch hold',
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
    ({
      ArrowLeft: '←',
      ArrowRight: '→',
      ArrowDown: '↓',
      ArrowUp: '↑',
      ShiftLeft: 'Shift',
      ShiftRight: 'R Shift'
    })[code] || code.replace(/^Key|^Digit/, '');
  const binding = (code) => displayKey(best.keys[code]);
  function resolve(code) {
    const explicit = Object.keys(actions).find((key) => best.keys[key] === code);
    if (explicit) return explicit;
    const alias = aliases[code];
    return alias && best.keys[alias] === alias ? alias : null;
  }
  let retired;
  function retireAfterRide() {
    if (!retired) return;
    const previousRenderer = retired;
    retired = null;
    previousRenderer.dispose?.();
  }
  function freshCanvas() {
    const old = $('world');
    const fresh = old.cloneNode(false);
    fresh.removeAttribute('style');
    old.replaceWith(fresh);
  }
  function graphicsForRun() {
    const lineup = [
      { id: state.rider, gear: state.gear },
      ...state.rivals.map((a) => ({ id: a.name, model: a.rider, gear: a.gear }))
    ];
    const sceneKey = JSON.stringify([Ride.course, lineup]);
    if (render && graphics === best.graphics && sceneKey === lastLineup) return;
    lastLineup = sceneKey;
    const switching =
      render &&
      slowDevice &&
      graphics == null &&
      (scene === 'ride' || scene === 'count') &&
      best.graphics === 'auto' &&
      $('world').dataset.graphics === '3D';
    if (render) {
      // Retire at most one detached 3D renderer. A synchronous context teardown
      // during an Auto fallback can stall an otherwise recoverable run.
      if (switching) retired = render;
      else render.dispose?.();
      freshCanvas();
    }
    graphics = best.graphics;
    const fallback = lostContext || (slowDevice && graphics === 'auto');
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
          // A memory interruption should never overwrite a saved graphics choice.
          lostContext = true;
          graphics = null;
          graphicsForRun();
          render(state);
        },
        { once: true }
      );
    // After an overloaded GPU, give Classic room to recover before scaling up.
    quality = fallback ? 0 : 1;
    if (fallback) render.setQuality(quality);
    if (!switching) meter = Run.meter();
    else meter.debt = 0;
    $('fps').textContent = '';
  }
  const music = $('music'), airBed = $('airBed');
  const mix = { solo: 0, effects: 1 };
  // Keep a signature flourish from double-ducking a long jump, including
  // when resuming mid-flight. User volume and mute remain authoritative.
  const scoreDuck = level => Math.max(slopes?.duck() ?? 1, .54 + .3 * (level?.float || 0));
  const keys = Run.keyHolds(),
    fingers = new Map(),
    taps = new Set(),
    inputClock = Run.inputClock(),
    steering = Run.steeringPad(inputClock);
  const labels = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
  const format = Ride.format;
  const touchScreen = matchMedia('(pointer:coarse),(max-aspect-ratio:1/1)');
  let scene = 'menu',
    state,
    count = 0,
    gridPose = null,
    finishShot = null,
    outing = 0,
    menuReturn,
    previous,
    accumulator = 0;
  const budgetStep = { deferred: 0 };
  let meter = Run.meter(),
    quality = 1,
    slowDevice = false,
    lostContext = false;
  let ctx, wind, windGain, filter, musicFilter, lowCut, presence, effectsBus, railTone, railGain;
  let best = {
    time: 0,
    score: 0,
    mute: false,
    rider: 'nova',
    keys: { ...defaults },
    scheme: 'assist',
    stance: 'regular',
    pace: '1',
    reduced: matchMedia('(prefers-reduced-motion:reduce)').matches,
    graphics: 'auto',
    light: 'day',
    lines: {},
    segments: {},
    segmentTimes: {},
    daily: {},
    discoveries: {},
    fivePeakBest: 0,
    showFPS: false,
    hudLayout: 'standard',
    showSpeed: true,
    showCombo: true,
    touchOpacity: 50,
    seasons: {},
    career: {},
    worldTour: {},
    series: 'peak',
    raceWins: {},
    lineRecords: {},
    titles: {},
    halfway: {},
    everestPodium: false,
    routes: {},
    mastered: {},
    mastery: {},
    showGhost: true,
    track: 'mountain',
    voiceLevel: 45,
    musicLevel: 75,
    menuMusic: true,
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
    riderVoices: true,
    captions: false,
    captionVersion: 1
  };
  // Keep a usable session if the browser refuses storage. A damaged
  // record must not be silently overwritten by the first menu paint.
  const recordKey = 'driftline.records.v1';
  let readable = false, savedRecord;
  try {
    savedRecord = localStorage.getItem(recordKey);
    const saved = JSON.parse(savedRecord ?? '{}');
    if (Roster.restoreProfile(best, saved)) {
      readable = true;
      // Earlier builds saved captions as enabled even on untouched profiles.
      best.captions = saved.captionVersion===1 && saved.captions===true;
      best.captionVersion = 1;
      // The old build persisted Kickflip on first paint, including for
      // players who never opened Settings. Keep both older tracks available.
      for (const [key, fallback] of [['voiceLevel', 45], ['musicLevel', 75], ['effects', 75]])
        best[key] = Number.isFinite(best[key]) ? Math.min(100, Math.max(0, best[key])) : fallback;
      best.touchOpacity = Number.isFinite(best.touchOpacity) ? Ride.clamp(best.touchOpacity, 25, 100) : 50;
      if (saved.voiceLevel === undefined && saved.track === 'kickflip') best.track = 'mountain';
    }
  } catch {}
  function saveProgress() {
    let saved = false;
    if (readable) {
      try {
        // A background tab must not overwrite a newer career on resume.
        if (localStorage.getItem(recordKey) === savedRecord) {
          const next = JSON.stringify(best);
          if (next !== savedRecord) localStorage.setItem(recordKey, next);
          savedRecord = next;
          saved = true;
        } else {
          readable = false;
          $('saveWarning').textContent = 'Progress changed in another tab. Reload to use that save. This run is in memory only.';
        }
      } catch {}
    }
    hide($('saveWarning'), saved);
  }

  best.worldTour = Object.fromEntries(Roster.ids.map(id=>[id,WorldTour.restore(best.worldTour[id],id)]));
  const tourData = () => best.worldTour[best.rider];
  for (const [id,entry] of Object.entries(best.career)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) delete best.career[id];
    else if (!Number.isFinite(entry.score)) delete entry.score;
  }
  Roster.forDistance(best, Ride.length);
  // Older saves may already use a newly added key for another action.
  for (const key of ['KeyC', 'KeyV']) {
    if (!best.keys[key]) {
      const used = Object.keys(defaults).filter(k => k !== key).map(k => best.keys[k] || k);
      best.keys[key] = used.includes(key) ? Object.keys(defaults).find(k => !used.includes(k)) : key;
    }
  }
  best.keys = { ...defaults, ...best.keys };
  if (!Object.hasOwn(Cup.series, best.series)) best.series = 'peak';
  for (const id of Roster.ids) {
    for (const cupId of Object.keys(Cup.series)) {
      const key = Cup.key(id, cupId);
      best.seasons[key] = Cup.restore(best.seasons[key], id, cupId);
      Cup.backfill(best,id,cupId);
    }
    // Import an existing race badge once. A previous career never loses gear.
    best.raceWins[id] = Math.max(
      Number(!!best.medals[id]?.includes('Race win')),
      Number.isSafeInteger(best.raceWins[id]) ? best.raceWins[id] : 0
    );
  }
  const calendar = () => Cup.series[best.series];
  const seasonKey = () => Cup.key(best.rider, best.series);
  const calendarEvents = () => calendar().events;
  const gearFor = (id) =>
    Locker.kit(id, best.gear[id], best.medals[id]?.length || 0, Locker.rewards(id, best));
  function gearBonus(id,slot,value) {
    const stat=Roster.gearStat(id,slot,value);
    return stat ? '+1 ' + stat : '';
  }
  function winsSince(before, id) {
    return Locker.rewards(id, best)
      .filter((prize, i) => prize.open && !before[i].open)
      .map((prize) => prize.name + (prize.slot === 'coat' ? ' jacket' : ' board') +
        (' ' + gearBonus(id,prize.slot,prize.value)).trimEnd());
  }
  const booth = commentary(best, $('caption'), () => {
    if (document.body.dataset.view === 'menu') syncMenuMusic();
  });
  const outfit = () => gearFor(best.rider);
  const mountainName = () => Ride.courses[Ride.course].name;
  let ghostKey;
  let replay = null,
    recording = null;
  best.course = Ride.setCourse(Ride.available(best.course, best) ? best.course : 0);
  function selectCourse(id) {
    if (!Ride.available(id, best)) return;
    best.records[best.course] = { time: best.time, score: best.score, splits: best.splits };
    best.course = Ride.setCourse(id);
    Object.assign(best, Roster.courseRecord(best.records[best.course]));
    ghostKey = 'driftline.ghost.v1.' + Ride.length + (best.course ? '.' + best.course : '');
    replay = null;
    $('ghostWarning').hidden = true;
    try {
      const saved = JSON.parse(localStorage.getItem(ghostKey));
      if (Ghost.valid(saved) && saved.time === best.time) replay = saved;
    } catch {}
  }
  Object.assign(best, Roster.courseRecord(best));
  selectCourse(best.course);
  const access = (id) => Roster.progress(id, best);
  if (best.stance !== 'goofy') best.stance = 'regular';
  if (!access(best.rider).open) best.rider = 'nova';
  function renderGearStats(host, id, kit) {
    const { stats } = Roster.loadout(id, kit);
    const base = Roster.get(id).stats;
    const key = [id, kit.coat, kit.board].join('/');
    if (host.dataset.last === key) return;
    host.dataset.last = key;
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
      row.setAttribute('aria-valuemax', Math.max(10,stats[key]));
      row.setAttribute('aria-valuenow', stats[key]);
      row.setAttribute('aria-valuetext', stats[key] + ' out of 10');
      const dots = node('i');
      dots.setAttribute('aria-hidden', 'true');
      for (let n = 0; n < 10; n++)
        dots.append(node('span', null, n < base[key] ? 'filled' : n < stats[key] ? 'bonus' : ''));
      if (stats[key] > base[key]) {
        row.className = 'improved';
        if (stats[key]>10) dots.lastElementChild.classList.add('bonus');
        row.setAttribute('aria-valuetext', base[key] + ' base plus ' + (stats[key]-base[key]) + ' from gear, ' + stats[key] + ' total');
      }
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const use = document.createElementNS(icon.namespaceURI, 'use');
      use.setAttribute('href', '#stat-' + key);
      icon.setAttribute('aria-hidden', 'true');
      icon.append(use);
      const value = node('b', stats[key]);
      value.append(node('small', '/10'));
      row.append(icon, node('span', label), dots, value);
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
      const champion = Object.keys(Cup.series).some((series) => best.titles[Cup.key(id, series)]);
      b.classList.toggle('champion', champion);
      b.setAttribute('aria-pressed', current === id);
      const title =
        Roster.get(id).name +
        (open ? (champion ? ' · Cup champion' : '') : ' · Preview locked rider · ' + hint);
      b.title = title;
      b.setAttribute('aria-label', title);
    }
  }
  const updatePlates = Plates.bind(Ride, Locker);
  const reel = Showcase.film($('actionShot'), best);
  const homeDeck = Showcase.turntable($('boardArt'), false, best);
  const deckVisible = matchMedia('(min-width: 760px) and (min-height: 510px)');
  let homeKit,
    pausedFilm = false,
    lockerFrame;
  function playLabel() {
    const stopped = pausedFilm;
    $('filmToggle').hidden = best.reduced;
    $('filmToggle').textContent = stopped ? '▶' : 'Ⅱ';
    $('filmToggle').setAttribute('aria-label', stopped ? 'Play rider preview' : 'Pause rider preview');
  }
  function showHome() {
    const kit = outfit();
    const key = [best.rider, kit.coat, kit.board, kit.boots, kit.variation, best.stance, best.course, best.light, best.reduced, best.graphics].join('/');
    if (key !== homeKit) {
      pausedFilm = false;
      reel.restart();
    }
    homeKit = key;
    homeDeck.set(best.rider, kit);
    $('locker').setAttribute('aria-label', 'Locker · ' + $('deckName').textContent + ' equipped');
    reel.select(best.rider, kit, best.course, best.light === 'night');
    playLabel();
  }
  function store() {
    best.records[best.course] = { time: best.time, score: best.score, splits: best.splits };
    $('courseName').textContent = Ride.courses[best.course].name;
    document.body.classList.toggle('still', best.reduced);
    markRiders($('homeRiders'), best.rider);
    saveProgress();
    const progress=WorldTour.status(tourData());
    TourStage.progress($('worldStatus'),progress);
    const rounds = best.seasons[seasonKey()].length;
    $('cup').querySelector('strong').textContent = calendar().name;
    $('cup').classList.toggle('shortSeries', best.series !== 'peak');
    $('season').textContent =
      rounds === calendarEvents().length
        ? 'Finals'
        : rounds
          ? 'Round ' + (rounds + 1) + '/' + calendarEvents().length
          : calendarEvents().length + ' events';
    $('cup').style.setProperty('--cupProgress', (rounds / calendarEvents().length * 100) + '%');
    updatePlates(best, outfit());
    if (scene === 'menu') showHome();
    $('bestScore').textContent = best.score ? 'Best ' + format(best.score) : 'Solo';
  }

  let slopes, playIndex = 0, spoken = '', spokeAt = -10, voiceUntil = -10;
  const cheers = {
    nova: ['Oh yeah!', 'I caught a star!'], jett: ['Crushed it!', 'See you at the bottom!'],
    mika: ['Nailed it!', 'Still got eight!'], rook: ['Shake the mountain!'],
    vesper: ['Lights out!', 'Dead easy!'], riff: ['Turn it up!'], cosmo: ['One more run!'], zen: ['Pura chill!', 'Pura chill!']
  };
  const takes = {}, riderMic = new Audio();
  function prepareLine(id) {
    const n = (takes[id] || 0) % cheers[id].length;
    const path = 'assets/lines/' + id + n + '.mp3';
    if (riderMic.getAttribute('src') !== path) riderMic.src = path;
    return cheers[id][n];
  }
  riderMic.preload = 'auto';
  riderMic.onended = () => {
    if (scene === 'ride' && state) prepareLine(state.rider);
    if (document.body.dataset.view === 'menu') syncMenuMusic();
  };
  riderMic.onplaying = riderMic.onpause = () => { if (document.body.dataset.view === 'menu') syncMenuMusic(); };
  function riderLine(id) {
    const line = prepareLine(id);
    const [lead,duration,trim] = booth.riderTiming(id + ((takes[id] || 0) % cheers[id].length));
    takes[id] = (takes[id] || 0) + 1;
    if (!best.mute && best.voiceLevel && best.riderVoices) {
      booth.stop();
      riderMic.currentTime = lead/1000;
      riderMic.volume = Math.min(1, best.voiceLevel * .01 * trim);
      riderMic.play().catch(() => {});
    }
    return {line,duration};
  }
  function celebrate() {
    slopes?.release();
    superCue.pause();
    if (best.announcer && state.events.includes('iceRank')) return;
    if (!best.riderVoices) return;
    const shout = riderLine(state.rider);
    spoken = shout.line;
    spokeAt = state.time;
    voiceUntil = spokeAt + Math.max(1.2, shout.duration/1000+.18);
    if (!riderMic.paused) {
      radio.level(best.musicLevel*.0019,true);
      crowd.volume *= .33;
    }
  }
  function songURL(slot) {
    const course=preview ? best.course : (state?.course ?? best.course);
    return 'assets/' + Soundscape.track(best.track,course,slot) + '.mp3';
  }
  const radio = radioDeck(music, () => {
    playIndex++;
    syncAudio();
  }, () => songURL(playIndex+1));
  function setupAudio() {
    if (!window.AudioContext || best.mute) return;
    if (ctx) {
      ctx.resume().catch(() => {});
      return;
    }
    ctx = new AudioContext({latencyHint:'interactive'});
    // Keep file:// playback native where an origin-restricted source can be silent.
    if (location.protocol !== 'file:' && ctx.createMediaElementSource) {
      // Some mobile media elements leave the system volume fixed.
      // Keep applause and the streamed host on independent gain nodes.
      podiumBus = ctx.createGain();
      ctx.createMediaElementSource(ovation).connect(podiumBus).connect(ctx.destination);
      booth.attach(ctx);
      musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 18500;
      // Leave the transport running. Thin the low end as the board
      // leaves the snow and open the filter on the descent.
      lowCut = ctx.createBiquadFilter();
      lowCut.type = 'highpass';
      lowCut.frequency.value = 24;
      // Broad, shallow curves preserve the kick and make space around
      // consonants instead of darkening the entire song when the host talks.
      lowCut.Q.value = musicFilter.Q.value = -.3;
      const air = ctx.createBiquadFilter();
      air.type = 'highshelf';
      air.frequency.value = 8900;
      air.gain.value = .85;
      presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2450;
      presence.Q.value = .78;
      radio.attach(ctx, lowCut);
      lowCut.connect(musicFilter).connect(presence).connect(air).connect(ctx.destination);
    }
    effectsBus = ctx.createGain();
    const safety = ctx.createDynamicsCompressor();
    safety.threshold.value = -14;
    safety.knee.value = 8;
    safety.ratio.value = 4;
    safety.attack.value = .006;
    safety.release.value = .16;
    effectsBus.connect(safety).connect(ctx.destination);
    if (location.protocol !== 'file:' && ctx.decodeAudioData) slopes = slopeside(ctx, effectsBus);
    // Narrow metallic resonance on a grind. The board surface is driven
    // by the same noise source as the edge, with its own envelope.
    railTone = ctx.createBiquadFilter();
    railTone.type = 'bandpass';
    railTone.Q.value = 7;
    railGain = ctx.createGain();
    railGain.gain.value = 0;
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
    wind.connect(filter).connect(windGain).connect(effectsBus);
    wind.connect(railTone).connect(railGain).connect(effectsBus);
    wind.start();
  }

  // Pre-spliced PCM loop. Keep phase across menus and stop the source
  // during races rather than mixing a second inaudible stream.
  const lounge = $('lounge');
  let unlocked=false, loungeBus, loop, decode, offset=0, since=0, stopLoop, fallback=false;
  function syncMenuMusic() {
    const allowed = unlocked && document.body.dataset.view === 'menu' && !preview &&
      best.menuMusic && !best.mute && !document.hidden && !!best.musicLevel;
    const duck = booth.active() || !riderMic.paused;
    const target = allowed ? best.musicLevel * .007 * Soundscape.trim('sunup') * (duck ? .36 : 1) : 0;
    if (!unlocked) return;
    if (allowed && (!ctx || ctx.state === 'suspended')) setupAudio();
    if (!ctx || location.protocol === 'file:' || fallback) {
      lounge.volume = target;
      if (allowed) lounge.play().catch(() => { unlocked = false; });
      else lounge.pause();
      return;
    }
    if (!loungeBus && allowed) {
      loungeBus = ctx.createGain();
      loungeBus.gain.value = 0;
      loungeBus.connect(ctx.destination);
    }
    if (!loungeBus) return;
    clearTimeout(stopLoop);
    const now = ctx.currentTime;
    loungeBus.gain.setTargetAtTime(target,now,allowed ? (duck ? .03 : .23) : best.mute || document.hidden ? .004 : .14);
    if (allowed && !loop) {
      if (!decode) decode = fetch(lounge.src).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b));
      decode.then(buffer => {
        if (loop || !best.musicLevel || best.mute || !best.menuMusic || document.hidden || preview || document.body.dataset.view !== 'menu') return;
        loop = ctx.createBufferSource();
        loop.buffer = buffer;
        loop.loop = true;
        loop.connect(loungeBus);
        since = ctx.currentTime;
        loop.start(since,offset);
      }).catch(() => { fallback = true; syncMenuMusic(); });
    } else if (!allowed && loop) {
      stopLoop = setTimeout(() => {
        offset = (offset+ctx.currentTime-since)%loop.buffer.duration;
        loop.stop();
        loop.disconnect();
        loop = null;
      },700);
    }
  }
  // One automatic title per open tab. A normal navigation (including a
  // newly opened tab with cloned storage) starts a new listening session.
  const introKey = 'psx.opening.51';
  let openingHome = true;
  try {
    if (['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type))
      openingHome = sessionStorage.getItem(introKey)!=='played';
    else sessionStorage.removeItem(introKey);
  } catch {} // Restricted storage still has the in-memory guard.
  function welcomeHome() {
    if (!openingHome || scene!=='menu' || document.hidden) return;
    booth.welcome(() => {
      openingHome=false;
      try { sessionStorage.setItem(introKey,'played'); } catch {}
    });
  }
  for (const type of ['pointerdown','keydown','click']) window.addEventListener(type, event => {
    if (!unlocked || ctx?.state === 'suspended') {
      unlocked = true;
      syncMenuMusic();
    }
    if (!$('sound').contains(event.target) && event.code!=='KeyM') welcomeHome();
  }, true);
  document.addEventListener('visibilitychange', () => {
    syncMenuMusic();
    if (!document.hidden) welcomeHome();
  });
  function syncAudio() {
    syncMenuMusic();
    if (best.mute || !best.announcer || document.hidden || !best.voiceLevel) booth.stop();
    if (!best.riderVoices || !best.voiceLevel) riderMic.pause();
    const active = (scene === 'ride' || scene === 'count' || preview) && !best.mute && !document.hidden;
    const track = songURL(playIndex);
    if (scene !== 'ride' || best.mute || document.hidden) {
      crowd.pause();
      ovation.pause();
      superCue.pause();
      // Short practice lines can end before the rider finishes the call.
      if (best.mute || scene !== 'result' || !state?.practice || state.time >= voiceUntil) riderMic.pause();
      slopes?.stop();
    }
    $('sound')
      .querySelector('use')
      .setAttribute('href', best.mute ? '#muted' : '#volume');
    const label = best.mute ? 'Enable sound' : 'Mute sound';
    $('sound').title = label + ' (M)';
    $('sound').setAttribute('aria-label', label);
    const riding = !preview && (scene === 'ride' || scene === 'count');
    const level = riding && state ? Soundscape.mix(state, booth.active(), mix, Ride.shade(state.z,state.x)) : null;
    if (!level) mix.solo = 0;
    if (active) radio.level(best.musicLevel * 0.01 * (level?.music ?? 0.75) *
      scoreDuck(level) * (riderMic.paused ? 1 : .31));
    crowd.volume = best.effects * 0.003 * (level?.effects ?? 1);
    booth.level(level?.effects ?? 1);
    if (active && level && best.effects) {
      airBed.volume = Math.min(1, level.air * best.effects * 0.01);
      if (airBed.paused) airBed.play().catch(() => {});
    } else airBed.pause();
    if (active) {
      setupAudio();
      if (riding && state) slopes?.prepare(state.rider,state.course);
      if (effectsBus) glide(effectsBus.gain, level?.effects ?? 1, ctx.currentTime, 0.012);
      if (lowCut) glide(lowCut.frequency, level?.bass ?? 24, ctx.currentTime, .05);
      if (presence) glide(presence.gain,0,ctx.currentTime,.11);
      if (musicFilter) glide(musicFilter.frequency, level?.cutoff ?? 18500, ctx.currentTime, 0.05);
      radio.play(track,best.track==='mountain');
    } else {
      radio.stop(best.mute || document.hidden,scene === 'result');
      if (railGain) glide(railGain.gain, 0, ctx.currentTime, 0.01);
      if (effectsBus) glide(effectsBus.gain, best.mute ? 0 : 1, ctx.currentTime, 0.01);
      if (windGain) glide(windGain.gain, 0, ctx.currentTime, 0.01);
    }
  }

  function mute() {
    best.mute = !best.mute;
    if (!best.mute) welcomeHome();
    store();
    syncAudio();
  }
  const noises = {
    snap: [129, 36, 0.24],
    rush: [335, 2460, 0.44],
    ready: [822, 1670, 0.3],
    apex: [310, 1180, 0.48],
    orbit: [1840, 140, 0.78],
    ring: [1620, 2030, 0.18],
    signature: [224, 1920, 0.52],
    pop: [190, 710, 0.13],
    land: [114, 40, 0.11],
    bank: [420, 1230, 0.23],
    tree: [162, 43, 0.18],
    bail: [265, 41, 0.42],
    pad: [190, 690, 0.32],
    rail: [1200, 570, 0.17],
    swap: [660, 1880, 0.13],
    press: [275, 690, 0.115],
    switchRail: [485, 1460, .16],
    releaseRail: [1280, 410, .105],
    precision: [670, 2010, .23],
    spinOut: [360, 1230, .17],
    passGate: [560, 1540, 0.35],
    cut: [610, 990, .13],
    finish: [290, 1120, 0.54],
    tick: [468, 468, 0.12],
    set: [622, 622, .13],
    start: [880, 880, 0.22]
  };

  const superCue = new Audio();
  superCue.preload = 'auto';
  function fx(name, charged = false) {
    if (scene === 'ride') {
      if (name === 'iceRank') return;
      if (name === 'bank' && !best.mute && !state.events.includes('apex')) {
        slopes?.reward(charged ? 'surge' : 'shard',
          best.effects*(charged ? .0042 : .0027), charged ? 1 : .91+.045*Math.min(7,state.chain));
      }
      if (name === 'rebound' && !best.mute)
        slopes?.impact('cut',best.effects*.0031,.82+state.v/85);
      if (name === 'precision' && !best.mute)
        slopes?.reward('shard',best.effects*.004,1.35);
      if (name === 'switchRail' && !best.mute)
        slopes?.reward('shard', best.effects*.0036, 1.23);
      if (name === 'superLand') return celebrate();
      if (name === 'apex') {
        if (!state.events.includes('superLand')) celebrate();
        if (!best.mute) {
          slopes?.reward('stomp',best.effects*.0048,state.events.includes('superLand') ? .88 : 1.04);
          slopes?.ovation(best.effects*.006);
        }
      }
      if (name === 'bail') {
        slopes?.release();
        superCue.pause();
      }
      if (!best.mute && (name === 'super' || (name === 'orbit' && state.signature && !state.cork))) {
        booth.stop();
        slopes?.music(state.rider, name === 'super', best.musicLevel);
      }
      if (!best.mute && (name === 'land' || name === 'bail'))
        slopes?.impact('hit', best.effects * (riderMic.paused ? 1 : .44) * (name === 'bail' ? .009 : .003 + .004 * Ride.landingPulse(state)),
          (name === 'bail' ? .74 : 1.1 - .21 * Ride.landingPulse(state)) *
            (.69+.5*Ride.courses[state.course].climate.grain));
    }
    if (name === 'super') {
      if (!best.mute && best.effects && scene === 'ride') {
        superCue.volume = best.effects * .0036;
        superCue.currentTime = 0;
        superCue.play().catch(() => {});
      }
      return;
    }
    if (!ctx || best.mute || !best.effects || !noises[name] || mix.solo === 1) return;
    if ((name === 'signature' && !state?.air) || name === 'rush' || (name === 'finish' && state?.mode !== 'race' && !state?.practice)) {
      crowd.currentTime = 0;
      crowd.play().catch(() => {});
    }
    const [lo, hi, t] = noises[name],
      o = ctx.createOscillator(),
      g = ctx.createGain(),
      now = ctx.currentTime;
    o.type = ['rail','tick','set','press'].includes(name) ? 'triangle' : 'sine';
    const impact = name === 'land' ? state?.powder || 0 : 0;
    const charge = name === 'bank' ? (state?.stylePower || 0) * .01 : 0;
    o.frequency.setValueAtTime(lo * (1 + charge * .45 + impact * .28), now);
    o.frequency.exponentialRampToValueAtTime(hi * (1 + .56 * charge), now + t);
    g.gain.setValueAtTime(0, now);
    const priority = !riderMic.paused ? .24 : booth.active() ? .58 : 1;
    g.gain.linearRampToValueAtTime(.00068 * priority * best.effects * (1 + .64 * impact), now + .007);
    g.gain.exponentialRampToValueAtTime(0.0001, now + t);
    o.connect(g).connect(effectsBus);
    if (scene==='ride' && slopes?.reflection && Ride.shelter(state.x,state.z))
      g.connect(slopes.reflection);
    o.start();
    o.stop(now + t + 0.01);
  }

  function view(name) {
    if (name!=='menu' || scene!=='menu') openingHome=false;
    if (name!=='count' || !state?.chapter || !gridPose?.flyover) $('tourLoad').hidden=true;
    closePrize();
    clearCeremony();
    // A short drill can end one second after the landing. Let the last
    // call finish over results, but cancel it on retry, pause or exit.
    if (!(name === 'result' && state?.practice && state.iceTime)) booth.stop();
    $('netStatus').textContent = '';
    preview = false;
    capture = null;
    for (const el of [$('menu'), $('tools'), $('hud')]) el.inert = false;
    scene = name;
    if (name === 'result' || name === 'menu') signal('');
    if (scene === 'menu' || scene === 'result') retireAfterRide();
    const home = name === 'menu';
    document.body.dataset.view = home ? 'menu' : 'run';
    const dock = home ? $('menuTools') : document.body;
    if ($('tools').parentElement !== dock) dock.append($('tools'));
    $('overlay').hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    clearInput();
    syncAudio();
  }

  function menu() {
    view('menu');
    state = gridPose = null;
    if (render && touchScreen.matches) {
      // Keep fast retries on the active course. Give its buffers back before
      // constructing a second WebGL scene on a compact device.
      freshCanvas();
      render.dispose?.();
      render = null;
    }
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

  function start(mode, quick = false, live = null, line = null, round = null, attempt = null, worldIndex = null, series = false) {
    const tour = mode === 'tour';
    const world = worldIndex !== null;
    if (world) Ride.setCourse(0);
    if (round !== null) Ride.setCourse(calendarEvents()[round].course);
    lastFocus = $(round !== null ? 'cup' : live ? 'online' : line === 'flight' ? 'bigAir' : tour || line ? 'mountains' : mode);
    state =
      live ||
      (tour
        ? Ride.summit(best.rider)
        : line
          ? Ride.practice(line, best.rider)
          : Ride.start(mode, best.rider));
    state.stance = best.stance;
    if (world) {
      lastFocus=$('race');
      WorldTour.setup(state,tourData(),worldIndex,series);
    }
    if (!best.mute && best.effects && state.mode === 'race') ovation.preload = 'auto';
    if (!best.mute && best.announcer && best.voiceLevel) {
      setupAudio();
      booth.warmRanks(location.protocol === 'file:' ? null : ctx,state.course,state);
    }
    finishShot = null;
    state.outing = !live && !line ? outing++ % 4 : 0;
    state.round = round;
    if (round !== null) state.series = best.series;
    if (!live) state.gear = gearFor(state.rider);
    if (attempt) {
      state.challenge = { ...attempt };
      lastFocus = $('challenges');
      state.assist = attempt.assist;
      state.pro = attempt.pro;
      state.challenge.log = Challenges.begin(state);
    }
    displayPose = {};
    meter = Run.meter();
    show('fps', '');
    reel.suspend();
    graphicsForRun();
    $('world').setAttribute('aria-label', mountainName() + ' downhill course');
    if (live) {
      $('pause').title = 'Leave race (Esc)';
      $('pause').setAttribute('aria-label', 'Leave race');
      $('pause').querySelector('use').setAttribute('href', '#exitMark');
    }
    recording = mode === 'race' && !world && !live && round === null ? Ghost.begin(state) : null;
    applyOptions();
    count = live ? Math.max(0.01, -network.elapsed()) : quick ? 0 : line ? 2 : Run.introSeconds;
    state.gate = !line && count > 0;
    superCue.pause();
    riderMic.pause();
    slopes?.stop();
    prepareLine(state.rider);
    voiceUntil = spokeAt = -10;
    if (!quick && !line) playIndex = 0;
    const cue = 'assets/supers/' + state.rider + '.mp3';
    if (superCue.getAttribute('src') !== cue) superCue.src = cue;
    gridPose = state.gate ? Run.grid(state) : null;
    if (gridPose) {
      state.startLanes = gridPose.startLanes;
      Run.stage(gridPose, count, 0, 0, Ride.courses[state.course]);
    }
    $('hud').dataset.mode = state.mode;
    $('hud').style.setProperty('--flash', Roster.get(state.rider).deck);
    beforeTick = undefined;
    const challenge = Run.goals(Ride.course, best.stamps[Ride.course], state);
    trailHint = state.practice ? state.practice.goal : challenge.next?.eligible ? challenge.hint : '';
    if (world) trailHint=TourStage.objective(tourData(),worldIndex);
    if (round != null) {
      const event = calendarEvents()[round];
      trailHint =
        'Round ' +
        (round + 1) +
        ' · ' +
        (event.scores ? 'Beat ' + format(Math.max(...event.scores)) + ' pts' : mountainName());
    }
    $('field').replaceChildren(...state.rivals.map(rival=>{
      const dot=document.createElement('b');
      if (world && rival===state.chapter.rival) dot.style.setProperty('--rival',rival.tourColor);
      return dot;
    }));
    accumulator = budgetStep.deferred = 0;
    previous = undefined;
    view(quick ? 'ride' : 'count');
    render.resize?.();
    if (!quick && !gridPose) render(state);
    if (quick && !line) booth.begin(state);
    if (!gridPose) fx(quick ? 'start' : 'tick');
    paint();
  }

  // Callers declare the default action first. Keep those handles stable
  // even when a secondary action is disabled. DOM order, Tab
  // and the visible left-to-right order agree in every footer.
  let menuActions=[];
  function arrangeActions(primary=menuActions[0]) {
    const footer=$('actions');
    const others=menuActions.filter(b=>b!==primary).reverse();
    const backOnly=!others.length && ['Back','Menu','Leave'].includes(primary.textContent);
    for (const b of menuActions) b.classList.toggle('mainAction',b===primary && !backOnly);
    footer.dataset.count=menuActions.length;
    footer.classList.toggle('backOnly',backOnly);
    footer.replaceChildren(...others,primary);
    primary.focus({preventScroll:true});
  }
  function dialog(title, label, content, actions) {
    clearCeremony();
    if ($('overlay').hidden && $('menu').contains(document.activeElement)) lastFocus = document.activeElement;
    for (const el of [$('menu'), $('tools'), $('hud')]) el.inert = true;
    $('overlay').hidden = false;
    $('heading').textContent = title;
    $('label').textContent = label;
    $('details').replaceChildren(content);
    menuActions = actions.map(([text, cb]) => {
      const el = document.createElement('button');
      el.textContent = text;
      el.onclick = cb;
      return el;
    });
    arrangeActions();
    $('dialog').scrollTop = $('details').scrollTop = 0;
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
    state.pro = state.challenge?.pro ?? best.scheme === 'pro';
    state.stance = best.stance;
    state.reduced = best.reduced;
    if (!state.challenge) {
      state.boostLatch = false;
      state.coilX = state.coilY = state.windTime = state.windup = state.load = state.buffer = state.queueTrick = 0;
      state.prevJump = state.prevGrab = state.prevBoost = state.autoGrab = state.prevSpecial = false;
      state.popWait = state.signatureQueue = 0;
    }
    $('hud').dataset.layout = best.hudLayout;
    $('touch').style.setProperty('--pad-alpha', best.touchOpacity / 100);
    hide($('tach'), !best.showSpeed);
    $('powerName').textContent = Roster.moveFor(state.rider, state.gear?.variation).signature;
    $('trickButton').textContent = state.assist ? 'Trick' : 'Grab';
    $('touch').classList.toggle('simple', state.assist && !best.extraTouch);
    $('status').textContent = '';
    $('fps').hidden = !best.showFPS;
    $('keys').replaceChildren();
    for (const [key, text] of [
      [binding('ArrowLeft') + ' ' + binding('ArrowRight'), 'Steer / Spin'],
      [binding('Space'), state.assist ? 'Jump' : 'Hold / Release'],
      [binding('ArrowUp') + ' ' + binding('ArrowDown'), 'Tuck / Brake · Flip'],
      [binding('KeyX'), state.assist ? 'Air / Rail trick' : 'Grab / Rail trick']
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
    dialog('Settings', mountainName(), $('preferences').content.cloneNode(true), [['Done', menuReturn]]);
    const sections = [...document.querySelectorAll('.prefs section')];
    const tabs = [...document.querySelectorAll('.prefs .switchRow button')];
    tabs.forEach((button, i) => {
      button.onclick = () => {
        capture = null;
        sections.forEach((section, j) => {
          section.hidden = i !== j;
          tabs[j].setAttribute('aria-pressed', i === j);
        });
        if (i !== 2) {
          booth.stop();
          preview = false;
          syncAudio();
          update();
        }
        $('details').scrollTop = 0;
      };
    });
    if (paused && recording) $('stance').disabled = true;
    if (state?.challenge) {
      // A replay uses a single scheme. Keep sound, graphics, layout and
      // accessibility settings available during a timed section.
      $('stance').disabled = true;
      $('scheme').disabled = true;
      $('scheme').title = 'Change controls between challenge runs';
    }
    const update = () => {
      $('hudInfo').textContent = {
        standard: 'Power on the left. Trick timing on the right. Route cues up top.',
        focus: 'Keep jump warnings and trick timing. Hide extra coaching, side goals and split times.',
        large: 'Enlarge prompts and key numbers against dark backgrounds.'
      }[best.hudLayout];
      $('schemeInfo').textContent =
        best.scheme === 'assist'
          ? 'Tap Jump for air. Hold Trick in flight or tap it on a rail. Tap Boost to toggle.'
          : best.scheme === 'pro'
            ? 'Line up first. Hold Jump to lock steering. Aim a spin or flip, then release Jump. Down winds a backflip while charging.'
            : 'Steer while charging. Release Jump to launch. Hold Grab or Boost. Late rotations can cause a wipeout.';
      $('touchOut').textContent = best.touchOpacity + '%';
      $('touchOpacity').setAttribute('aria-valuetext', best.touchOpacity + '%');
      $('voiceOut').textContent = best.voiceLevel + '%';
      $('testFX').disabled = !best.effects;
      $('testVoice').disabled = !best.announcer || !best.voiceLevel;
      $('testRider').disabled = !best.riderVoices || !best.voiceLevel;
      $('musicOut').textContent = best.musicLevel + '%';
      $('fxOut').textContent = best.effects + '%';
      $('listen').textContent = preview ? 'Stop music' : 'Preview music';
    };
    for (const el of document.querySelectorAll('.prefs select,.prefs input')) {
      const prop = el.type === 'checkbox' ? 'checked' : 'value';
      el[prop] = best[el.id];
      el.oninput = () => {
        if (el.id === 'track') playIndex = 0;
        if (el.id === 'graphics') {
          slowDevice = lostContext = false;
          graphics = null;
        }
        best[el.id] = el.type === 'range' ? Number(el.value) : el[prop];
        if (el.id==='captions' && !best.captions) {
          $('caption').textContent='';
          hide($('riderLine'),true);
        }
        store();
        update();
        syncAudio();
      };
    }
    $('listen').onclick = () => {
      booth.stop();
      preview = !preview;
      if (preview && best.mute) {
        best.mute = false;
        store();
      }
      syncAudio();
      update();
    };
    // Audition the actual landing calls without changing the run's
    // shout cooldown, commentary history or player settings.
    const radioChecks = ['Icy','Frosty','Peak','Radio','Win','Intro'];
    let nextCall = 0;
    function previewLine(rider) {
      if (best.mute) {
        best.mute = false;
        store();
      }
      // Solo the requested voice, including from a paused Cup round.
      preview = false;
      syncAudio();
      update();
      if (rider) riderLine(paused ? state.rider : best.rider);
      else {
        riderMic.pause();
        const name = radioChecks[nextCall];
        if (name === 'Radio') booth.preview(paused ? state.course : best.course);
        else if (name === 'Intro') booth.call('lobby',true);
        else {
          booth.call(name.toLowerCase(),true);
          if (name === 'Win') cheerPodium(true);
        }
        nextCall = (nextCall+1)%radioChecks.length;
        $('testVoice').textContent = 'Test ' + radioChecks[nextCall];
      }
    }
    $('testVoice').onclick = () => previewLine(false);
    $('testRider').onclick = () => previewLine(true);
    $('testFX').onclick = () => {
      booth.stop();
      if (best.mute) {
        best.mute = false;
        store();
      }
      syncAudio();
      setupAudio();
      if (slopes) slopes.preview(best.effects * .01, () => fx('bank'));
      else fx('bank');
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
    ($('scheme').disabled ? tabs[0] : $('scheme')).focus({ preventScroll: true });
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
    const pro = state?.challenge?.pro ?? best.scheme === 'pro';
    dialog(
      'How to play',
      (assisted ? 'Assisted' : pro ? 'Pro' : 'Manual') + ' · ' + mountainName(),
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
    $('jumpGuide').textContent = assisted ? 'Tap to jump' : pro ? 'Hold to aim, release to jump' : 'Hold to charge, release to jump';
    if (pro) $('flipGuide').textContent = 'Tuck or brake on snow. Hold Jump and aim to wind a flip.';
    $('trickGuide').textContent = assisted
      ? 'Hold in air or tap on a rail'
      : 'Hold for a grab or tap on a rail';
    $('boostGuide').textContent = (assisted ? 'Tap to toggle boost' : 'Hold to boost') + ' · Watch the bar below your speed';
    $('move').textContent = Roster.moveFor(best.rider, outfit().variation).signature;
    const { gold, platinum } = Run.targets[Ride.course];
    $('medalTargets').textContent = 'Gold ' + format(gold) + ' · Platinum ' + format(platinum);
  }

  function rendererLabel() {
    const canvas = $('world');
    return canvas.dataset.graphics + ' ' + canvas.width + '×' + canvas.height;
  }
  function timing(prefix = '  /  ') {
    if (!meter.samples) return '';
    const report = Run.timing(meter);
    const interval = (label, samples) => samples.samples
      ? ' · ' + label + ' p95 ' + Run.timing(samples).p95.toFixed(1) + ' ms (' + samples.samples + ' frames' +
          (samples.stalls ? ', ' + samples.stalls + ' over 25 ms' : '') + ')'
      : '';
    return (
      prefix +
      report.fps +
      ' FPS · ' +
      (best.showFPS
        ? rendererLabel() + ' · p95 ' + report.p95.toFixed(1) + ' ms · ' + meter.stalls + ' over 25 ms' +
          interval('Game update', meter.update) + interval('Scene + HUD', meter.draw) + interval('Between frames', meter.between) +
          interval('GPU draw sample', meter.gpu) +
          interval('Big air', meter.flight) + interval('Signature', meter.signature) +
          interval('Carving', meter.carving) + interval('Super landing', meter.touchdown) +
          (render.stats ? ' · ' + render.stats.calls + ' draws · ' + format(render.stats.triangles) + ' triangles' : '')
        : $('world').dataset.graphics)
    );
  }
  function showPause() {
    if (!state || state.finish || state.online) return;
    view('pause');
    dialog(
      'Paused',
      (state.chapter ? 'World Tour · '+WorldTour.events[state.chapter.index].title : state.round != null
        ? 'Cup · ' + (state.round + 1) + '/' + calendarEvents().length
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
        ...(state.chapter ? [['World Tour',()=>chapter(state.chapter.index)]] : state.round != null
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
      start(state.tour ? 'tour' : state.mode, true, null, state.practice?.id, state.round, state.challenge, state.chapter?.index ?? null,
        !!(state.chapter?.series && tourData().replay?.length===state.chapter.index));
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
      pro: best.scheme === 'pro',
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
    sprint.append(
      node('strong', 'Ghost race'),
      node('span', '244 m sprint · Race a ghost and share your time')
    );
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
    input.placeholder = 'Paste a link or code';
    input.setAttribute('aria-label', input.placeholder);
    input.autocomplete = 'off';
    const message = node('p', 'You can also open a shared link directly in your browser.');
    message.setAttribute('role', 'status');
    panel.append(input, message);
    function open() {
      const code = input.value.trim().split('#ride=').at(-1);
      try {
        const { course, id } = Challenges.inspect(code);
        if (!Ride.available(course,best)) { message.textContent = course === 6 ? 'Place top 3 on Everest in Race.' : 'Win a Cup to unlock Everest Icefall.'; return; }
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

  function practicePath(current) {
    return Run.practicePath(Ride.practiceLines(), Ride.course, best.lines, current);
  }
  function practiceMenu() {
    const paused = scene === 'pause';
    menuReturn = paused ? showPause : mountains;
    scene = 'practice';
    const choices = document.createElement('div');
    choices.className = 'lines';
    const path = practicePath();
    let suggested;
    for (const line of path.lines) {
      const option = document.createElement('button');
      const title = document.createElement('strong'),
        target = document.createElement('span'),
        record = document.createElement('small');
      title.textContent = line.title;
      target.textContent = line.goal;
      const bestLine = best.lines[Ride.course + '-' + line.id];
      if (path.next === line) {
        suggested = option;
        option.classList.add('nextDrill');
      }
      record.textContent = path.cleared(line)
        ? 'Clear · ' + format(bestLine) + ' pts'
        : (path.next === line ? 'Up next · ' : '') + Math.round(line.end - line.start) + ' m';
      option.append(title, target, record);
      option.onclick = () => start('style', false, null, line.id);
      choices.append(option);
    }
    dialog(
      'Practice lines',
      mountainName() + (paused ? ' · Starting a line ends this run' : ' · ' + path.count + ' / ' + path.lines.length + ' cleared'),
      choices,
      [['Back', menuReturn]]
    );
    const focus = suggested || choices.firstChild;
    focus.focus({ preventScroll: true });
    focus.scrollIntoView({ block: 'nearest' });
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
    const previous = Number.isFinite(best.lines[key]) && best.lines[key] >= 0 ? best.lines[key] : null;
    if (success && (previous == null || s.score > previous)) {
      best.lines[key] = s.score;
      store();
    }
    const tips = {
      carve: 'Land a grab with a turn. Release your edge in the air, then tap left or right when the carve prompt appears.',
      airpair: 'After takeoff hold Jump + Trick until Backdraft locks. Keep Jump held and switch from Trick to Boost for Kickout.',
      cutback: s.cutGates < 2 ? 'Cross both violet gates on snow. Turn toward the opposite flag as soon as you pass the first.' :
        !s.railSwaps ? 'Hold a press on the rail. Switch sides on cyan and hold until the press changes.' :
        'Pop on the gold end of the rail. Tap Jump in Assisted or release Jump in Manual and Pro.',
      super: 'Hit Return, RB or Special on the center lip. You need 2.24 s of air to catch the board.',
      signature: 'Press Enter, RB or Special at takeoff. Your signature meter starts full here.',
      switch: 'Take the middle ramp. Start a grab at takeoff, then tap again near the top of the jump.',
      press:
        'Stay straight until the grind starts. Hold left or right until the press locks, then jump and grab.',
      flight: 'Take the center ramp. Grab, then tap left for speed or right for points near the peak.',
      gapTricks: 'Boost onto the gap ramp. Grab in the air and land beyond the flags.',
      wire: 'Line up with the gold ramp and ride straight. Catch the suspended rail on the way down.',
      drop: 'Keep the ramp centered. Let the cliff launch you, then finish your rotation before touchdown.',
      sky: 'Aim left for the gold rail. Boost past 98 km/h and stay on until the end.'
    };
    view('result');
    const info = document.createElement('div');
    const summary = document.createElement('p');
    const missedLane = !success && line.id === 'flight' && s.landed > 0;
    if (missedLane) {
      info.append(node('p',format(s.score)+' pts  ·  Trick landed outside the lane'));
      tips.flight = 'Near the peak, release steering. When the arrows appear, tap left for speed or right for style.';
    }
    summary.textContent = success
      ? format(s.score) + ' pts  ·  ' + (previous != null && previous >= s.score ? 'Best ' + format(previous) : 'New line best')
      : tips[line.id] || tips[line.stat];
    info.append(summary);
    if ((line.id === 'flight' || line.id === 'drop') && s.bestHeight)
      info.append(node('p', s.bestHeight.toFixed(1) + ' m high  ·  ' + s.bestAir.toFixed(2) + ' s airborne'));
    if (best.showFPS && meter.samples) info.append(node('p', timing(''), 'padGuide'));
    if (success && s.bestLine.length) info.append(s.bestLine.join('  /  '));
    const path = practicePath(line.id);
    const retry = ['Retry', restart], run = ['Trick Run', () => start('style')];
    const advance = path.next ? ['Next · ' + path.next.title, () => start('style', false, null, path.next.id)] : run;
    const firstClear = success && previous == null;
    const title = firstClear && !path.next ? 'All lines cleared' :
      success ? 'Line complete' : missedLane ? 'Lane missed' : 'Try again';
    const label = mountainName() + ' · ' + line.title + ' · ' + path.count + '/' + path.lines.length;
    dialog(title, label, info, [
      ...(success ? [advance, retry] : [retry, run]),
      ['Practice lines', practiceMenu],
      ['Menu', menu]
    ]);
  }
  function tourFinish(s) {
    const tour = s.tour;
    if (tour.stage < Ride.tourLength - 1) {
      state = Ride.summit(s.rider, s);
      displayPose = {};
      beforeTick = undefined;
      accumulator = budgetStep.deferred = 0;
      previous = undefined;
      syncAudio();
      booth.begin(state);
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
    const record = score > best.fivePeakBest;
    if (record) {
      best.fivePeakBest = score;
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
      '/' +
      Ride.tourLength +
      ' goals · ' +
      Ride.clock(tour.legs.reduce((n, leg) => n + leg.time, 0)) +
      ' · ' +
      (record ? 'New tour best' : 'Best ' + format(best.fivePeakBest));
    panel.append(summary);
    booth.call(record ? 'record' : 'finish');
    dialog(format(score) + ' pts', 'Summit Tour', panel, [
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
    Locker.recordMastery(best, s);
    if (s.secrets) best.discoveries[s.course] = true;
    for (const key of ['routes', 'mastered']) {
      best[key][Ride.course] = [...new Set([...(best[key][Ride.course] || []), ...s[key]])];
    }
  }
  // World Tour borrows Kestrel without replacing the player's solo course or ghost.
  let prizeView, loadingTicket = 0;
  let carouselShift;
  function openStory(initial) {
    menu();
    reel.suspend();
    scene='story';
    lastFocus=$('race');
    menuReturn=menu;
    let selected;
    const choose = (id,open,resume) => {
      selected=id;
      const [story,quick]=menuActions;
      const name=Roster.get(id).name;
      story.textContent=!open ? 'Rider locked' : WorldTour.status(best.worldTour[id]).complete
        ? name+' · Tour ratings' : (resume?'Continue as ':'Start as ')+name;
      story.disabled=quick.disabled=!open;
      if (open) story.focus({preventScroll:true});
      else $('details').querySelector('[aria-pressed="true"]').focus({preventScroll:true});
      tourSound('shard');
    };
    const proceed = quick => {
      if (!access(selected).open) return;
      closePrize();
      best.rider=selected;
      store();
      if (quick) start('race');
      else chapter();
    };
    const carouselView=TourStage.carousel(best,access,gearFor,choose,
      Roster.ids.includes(initial) ? initial : best.rider, {
        mode: () => padActive ? 'pad' : touchScreen.matches ? 'touch' : 'keys',
        binding
      });
    prizeView=carouselView;
    carouselShift=carouselView.shift;
    dialog('Choose rider','World Tour',carouselView.panel,[
      ['Start story',()=>proceed(false)],['Quick race',()=>proceed(true)],['Back',menu]
    ]);
    const quick=menuActions[1];
    quick.className='wtQuick';
    quick.append(node('small',mountainName()));
    quick.title=mountainName()+' · '+(best.time?'Best '+Ride.clock(best.time):'5 rivals');
    carouselView.init();
  }
  function closePrize() {
    carouselShift=null;
    prizeView?.dispose?.();
    prizeView = null;
  }
  function tourSound(name) {
    setupAudio();
    if (!best.mute && !document.hidden && best.effects)
      slopes?.reward(name, best.effects*.004, name==='shard' ? 1.16 : .96);
    fx(name==='stomp' ? 'apex' : name==='surge' ? 'ready' : 'press');
  }
  function ratings(i) {
    closePrize();
    if (scene!=='worldTour') menu();
    scene='worldTour';
    lastFocus=$('race');
    menuReturn=()=>openStory();
    const data=tourData(), levels=data.events.map(WorldTour.grade);
    let selected=i ?? data.replay?.length ?? levels.indexOf(Math.min(...levels));
    const replayLabel=()=> 'Replay '+['qualifier','jam','duel'][selected];
    const panel=TourStage.ratings(data,selected,j=>{
      selected=j;
      menuActions[1].textContent=replayLabel();
      tourSound('shard');
    });
    const full=data.replay ? 'Resume · '+WorldTour.events[data.replay.length].title :
      'Replay tour · '+WorldTour.opponent(data,true).name;
    const resume=()=>{
      if (!data.replay) {
        if (!WorldTour.startReplay(data)) return;
        store();
      }
      launchWorld(data.replay.length,true);
    };
    dialog('Tour ratings','Kestrel Ridge',panel,[
      [full,resume],[replayLabel(),()=>launchWorld(selected)],['Riders',menuReturn]
    ]);
  }
  function chapter(i = null, focusTab = false) {
    const progress=WorldTour.status(tourData());
    if (progress.complete) return ratings(i);
    i ??= progress.next;
    closePrize();
    if (scene!=='worldTour') menu();
    scene='worldTour';
    lastFocus=$('race');
    menuReturn=menu;
    const data=tourData(), status=WorldTour.status(data);
    const {panel,preview,locked}=TourStage.chapter(data,i, j=>{
      tourSound('shard');
      chapter(j,true);
    });
    const inspect=()=>showPrize(i,()=>chapter(i));
    preview.onclick=inspect;
    const event=WorldTour.events[i];
    const ready=locked ? status.next : i;
    const cue=locked ? 'Play '+WorldTour.events[ready].title : data.events[i].stars
      ? 'Replay event' : 'Start '+event.title;
    dialog('Kestrel Ridge','Stage 1',
      panel,[[cue,()=>launchWorld(ready)],['Riders',openStory],['Back',menu]]);
    if (focusTab) panel.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  function equipPrize(item, button, focus) {
    best.gear[best.rider]={...best.gear[best.rider],[item.slot]:item.value};
    store();
    tourSound('shard');
    button.textContent='Equipped';
    button.disabled=true;
    focus.focus({preventScroll:true});
  }
  function showPrize(i, next) {
    closePrize();
    const item=WorldTour.prizes[i], owner=!!tourData().events[i].stars;
    const equipped=gearFor(best.rider)[item.slot]===item.value;
    const {panel,display}=TourStage.prize(i,owner,gearFor(best.rider),best);
    prizeView=display;
    menuReturn=next;
    const buttons=[];
    if (owner) buttons.push([equipped?'Equipped':'Equip now',()=>equipPrize(item,menuActions[0],menuActions[1])]);
    buttons.push(['Back',next]);
    dialog(owner?'Tour reward':'Prize locker','World Tour  /  '+WorldTour.events[i].title,panel,buttons);
    if (owner && equipped) {
      menuActions[0].disabled=true;
      menuActions[1].focus({preventScroll:true});
    }
  }
  function launchWorld(i,series=false) {
    closePrize();
    const ticket=++loadingTicket;
    scene='tourLoad';
    $('overlay').hidden=true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    tourSound('shard');
    // Let the artwork reach the screen before a cold course renderer compiles.
    // The reveal uses the existing scout clock, adding no timed wait.
    TourStage.load($('tourLoad'),tourData(),i,skipFlyover,series);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if (scene!=='tourLoad' || ticket!==loadingTicket) return;
      start(WorldTour.events[i].mode,false,null,null,null,null,i,series);
      if (document.hidden) showPause();
    }));
  }
  function recordFeats(s) {
    if (s.activeRide) {
      if (s.chapter) Cup.credit(best,s.course,s.mode,s.mode==='race'?s.time:s.score);
      saveLines(s);
      saveRoutes(s);
    }
    // Cup feats are credited only once the player has accepted that result.
    const stamps=Run.goals(s.course,best.stamps[s.course],s.round==null ? s : {...s,round:null});
    best.stamps[s.course]=stamps.saved;
    const medals=best.medals[s.rider] ||= [];
    const badges=[
      ['Rush',s.rushes],['Skyline',s.shortcuts],[Ride.signatures[s.rider],s.specials],
      ['Race win',s.mode==='race' && s.place===1],
      ['Gold',s.mode==='style' && Run.medal(s.score,s.course).gold]
    ];
    for (const [name,earned] of badges) if (s.activeRide && earned && !medals.includes(name)) medals.push(name);
    return {stamps,badges};
  }
  function worldFinish(s) {
    const before=Locker.rewards(s.rider,best), locked=Roster.ids.filter(id=>!access(id).open);
    const boardCount=best.medals[s.rider]?.length || 0;
    const r=WorldTour.award(tourData(),s);
    if (!r) return;
    if (s.mode==='race' && s.place===1) Cup.recordWin(best,s.rider);
    recordFeats(s);
    store();
    view('result');
    const recruits=locked.filter(id=>access(id).open), extras=[];
    for (const [name,,need] of Locker.decks) {
      if (need>boardCount && need<=best.medals[s.rider].length) extras.push(name+' board');
    }
    extras.push(...winsSince(before,s.rider).filter(name=>name!==WorldTour.events[r.index].reward));
    const next=()=>r.after.complete ? ratings(r.completed || (r.series && r.stars) ? null : r.index) : chapter(r.stars ? r.after.next : r.index);
    const equip=()=>equipPrize(WorldTour.prizes[r.index],menuActions[1],menuActions[0]);
    menuReturn=next;
    const back=[r.after.complete?'Tour ratings':'World Tour',next];
    const buttons=r.unlocked ? [['Next',next],['Equip now',equip],['Retry',restart]]
      : r.series && r.stars && !r.completed
        ? [['Next · '+WorldTour.events[r.index+1].title,()=>launchWorld(r.index+1,true)],back]
        : r.stars ? [back,['Retry',restart]] : [['Retry',restart],back];
    dialog('Kestrel Ridge',r.completed?'Tour complete':WorldTour.events[r.index].title,
      TourStage.result(tourData(),s,r,extras,recruits,openStory),buttons);
    const wonRace = s.mode === 'race' && s.place === 1;
    booth.chapterResult(r, wonRace);
    if (r.stars) {
      cheerPodium(wonRace);
      if (!wonRace) tourSound(r.index===2?'stomp':'surge');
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
        node('strong', (id === r.name ? Roster.get(id).name : r.name) + (id === r.name ? ' · You' : '')),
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
    for (const [i, event] of calendarEvents().entries()) {
      const result = history[i];
      const label = event.mode === 'race' ? 'Race' : 'Tricks';
      const mark = result ? labels[result.order.indexOf(id)] : label;
      const item = node('div', null, result ? 'done' : i === history.length ? 'next' : '');
      item.style.setProperty('--landscape', 'url(' + Ride.courses[event.course].art + ')');
      if (i === history.length) item.setAttribute('aria-current', 'step');
      item.append(node('small', Ride.courses[event.course].name.split(' ')[0]), node('b', mark));
      item.title =
        Cup.title(event) +
        (result ? ' · ' + (event.scores ? format(result.mark) + ' pts' : Ride.clock(result.mark)) : '');
      chart.append(item);
    }
    panel.append(chart);
    return panel;
  }
  function cup(unlocked = []) {
    menu();
    scene = 'cup';
    lastFocus = $('cup');
    menuReturn = menu;
    const id = best.rider;
    const history = best.seasons[seasonKey()],
      n = history.length,
      event = calendarEvents()[n];
    const panel = seasonPanel(history, id);
    const tabs = node('div', null, 'cupPick');
    for (const [value, item] of Object.entries(Cup.series)) {
      const b = node('button', item.name.replace(' Cup', ''));
      b.setAttribute('aria-pressed', value === best.series);
      b.setAttribute('aria-label', item.name + ' · ' + item.events.length + ' events');
      b.onclick = () => {
        best.series = value;
        cup();
      };
      tabs.append(b);
    }
    panel.prepend(tabs);
    const prizes = Locker.rewards(id, best);
    const prize = prizes[{ peak: 2, speed: 3, style: 4 }[best.series]];
    const halfway = calendarEvents().length / 2;
    const path = node('div', null, 'cupPath');
    const milestones = [
      [prizes[1].open, 'Top 3 · Rd ' + halfway, prizes[1].name + ' jacket'],
      [prize.open, 'Win Cup', prize.name + (prize.slot === 'coat' ? ' jacket' : ' board')],
      [Ride.available(5, best), 'Any title', 'Everest'],
      [Ride.available(6, best), 'Everest top 3', 'Saffron Rift']
    ];
    for (const [done, goal, loot] of milestones) {
      const step = node('div', null, done ? 'earned' : '');
      step.append(node('small', done ? '✓ Earned' : goal), node('b', loot));
      path.append(step);
    }
    tabs.after(path);
    if (Array.isArray(unlocked) && unlocked.length)
      path.after(node('p', 'Unlocked · ' + unlocked.join(' + '), 'prize'));
    else if (best.series === 'peak' && !access('riff').open)
      path.after(node('p', 'Riley · ' + access('riff').hint, 'cupGoal'));
    const name = Roster.get(id).name;
    const ranks = Cup.standings(history, id);
    const position = ranks.findIndex(r => r.name === id);
    const gap = position ? ranks[0].total - ranks[position].total : ranks[0].total - ranks[1].total;
    const label = name + (event ? ' · Round ' + (n + 1) + ' / ' + calendarEvents().length : ' · Final standings');
    const next = event
      ? Ride.courses[event.course].name + '  /  ' + Cup.title(event)
      : (position ? ranks[0].name : name) + ' wins the Cup';
    panel.append(node('strong', next, 'nextEvent'));
    if (event) {
      const tip = event.scores ? 'Beat ' + format(Math.max(...event.scores)) + ' pts' : 'Points · 12 / 9 / 7 / 5 / 3 / 1';
      const delta = !gap ? 'Tied for first' : gap + (gap === 1 ? ' pt' : ' pts') + (position ? ' behind ' + ranks[0].name : ' ahead of ' + ranks[1].name);
      panel.append(node('p', (n ? delta + '   ·   ' : '') + tip, 'cupSplit'));
    }
    if (n) {
      panel.append(tableFor(history, id));
      if (ranks.some((r,i) => i && r.total === ranks[i-1].total))
        panel.append(node('p', 'Last round breaks ties.', 'tieHint'));
    }
    const go = () => {
      if (!event) {
        best.seasons[seasonKey()] = [];
        store();
        return cup();
      }
      start(event.mode, false, null, null, n);
    };
    dialog(calendar().name, label, panel, [
      [!event ? 'New season' : n ? 'Continue' : 'Start season', go],
      ['Menu', menu]
    ]);
  }
  function cupFinish(s) {
    view('result');
    const id = s.rider;
    const history = Cup.accept(best.seasons[seasonKey()], s);
    const result = history.at(-1),
      rank = result.order.indexOf(id);
    const panel = seasonPanel(history, id);
    const mark = s.mode === 'race' ? Ride.clock(s.time) : format(s.score) + ' pts';
    panel.append(
      node('strong', mountainName() + ' · ' + mark + ' · +' + Cup.points[rank] + ' pts', 'nextEvent'),
      tableFor(history, id)
    );
    const last = history.length === calendarEvents().length;
    panel.append(
      node(
        'p',
        last
          ? 'Save to complete the Cup.'
          : 'Save to advance or retry for more points.'
      )
    );
    const wonRace = rank === 0 && s.mode === 'race';
    booth.call(wonRace ? 'win' : rank === 0 ? 'crowd' : 'finish');
    if (wonRace) cheerPodium(true);
    function commit() {
      const before = Locker.rewards(id, best);
      const locked = Roster.ids.filter(name=>!access(name).open);
      const firstTitle = !Ride.available(5,best);
      if (s !== state || !Cup.save(best, s, history)) return;
      recordFeats(s);
      store();
      const newPrizes = winsSince(before, id);
      for (const name of locked) if (access(name).open) newPrizes.unshift(Roster.get(name).name+' unlocked');
      if (firstTitle && Ride.available(5,best)) newPrizes.unshift('Everest Icefall');
      if (last) {
        const order = Cup.standings(history,id).map(row => row.name);
        return podium(s, order, calendar().name, () => cup(newPrizes), true, firstTitle && order[0]===id);
      }
      if (s.mode === 'race') return podium(s, result.order, mountainName(), () => cup(newPrizes));
      cup(newPrizes);
    }
    dialog(
      labels[rank] + ' place',
      calendar().name + ' · Round ' + history.length + '/' + calendarEvents().length,
      panel,
      [
        [last ? 'Save final' : 'Save round', commit],
        ['Retry', restart],
        ['Discard', cup]
      ]
    );
  }
  function saveLines(s) {
    best.lineRecords[s.course] = (best.lineRecords[s.course] || 0) | s.lineMask;
  }
  function finish() {
    const s = state,
      race = s.mode === 'race';
    if (s.online) return standings(network.snapshot());
    if (Run.idleRound(s)) {
      view('result');
      menuReturn = s.chapter ? () => chapter(s.chapter.index) : cup;
      return dialog('No run recorded', mountainName(),
        node('p', 'Steer, brake, boost or try a trick to enter the standings. Your progress is unchanged.'),
        [['Retry', restart], ['Back', menuReturn]]);
    }
    if (s.chapter) return worldFinish(s);
    if (s.challenge) return finishChallenge(s);
    if (s.practice) return finishLine(s);
    if (s.tour) return tourFinish(s);
    if (s.round != null) return cupFinish(s);
    const before = Locker.rewards(s.rider, best);
    const openDunes = s.activeRide && race && Ride.course === 5 && s.place <= 3 && !best.everestPodium;
    if (openDunes) best.everestPodium = true;
    if (s.activeRide && race && s.place === 1) Cup.recordWin(best, s.rider);
    const locked = Roster.ids.filter((id) => !access(id).open);
    const previousBadges = best.medals[s.rider]?.length || 0;
    const {stamps,badges} = recordFeats(s);
    const prior = race ? best.time : best.score;
    const record = s.activeRide && (race ? !best.time || s.time < best.time : s.score > best.score);
    if (record) {
      if (race) {
        best.time = s.time;
        best.splits = s.splits;
        replay = recording;
        replay.time = s.time;
        if (readable) {
          try {
            const current = localStorage.getItem(recordKey) === savedRecord;
            if (current) localStorage.setItem(ghostKey, JSON.stringify(replay));
            $('ghostWarning').hidden = current;
          } catch {
            $('ghostWarning').hidden = false;
          }
        }
      } else best.score = s.score;
    }
    const goals = best.medals[s.rider];
    store();
    view('result');
    booth.finish(race && s.place === 1, record);
    if (!race && best.effects && !best.mute) crowd.play().catch(() => {});
    const panel = document.createElement('div');
    const diff = race ? Number((prior - s.time).toFixed(2)) : s.score - prior;
    const comparison =
      diff === 0
        ? 'Matched best'
        : race
          ? Math.abs(diff).toFixed(2) + ' s ' + (diff > 0 ? 'faster' : 'slower')
          : (diff > 0 ? '+' : '−') + format(Math.abs(diff)) + ' pts';
    panel.className = 'finishReport';
    const rows = [
      [
        record ? 'New personal best' : race ? 'Race time' : 'Trick score',
        race ? Ride.clock(s.time) : format(s.score)
      ],
      ...(prior ? [['vs previous best', comparison]] : []),
      [race ? 'Draft passes' : 'Top chain', race ? s.passes : '×' + s.maxCombo],
      [Roster.get(s.rider).name + ' · Badges', goals.length + ' / ' + badges.length],
      ['Cliff landings', s.dropLandings + ' / 2'],
      ['Rooftops cleared', s.rooftops + ' / 3'],
      ['Air rails', s.airRails + ' / 3'],
      ['Gaps cleared', s.gaps + ' / ' + Ride.courses[s.course].gaps.length],
      ['Mountain stamps', stamps.saved.length + ' / 3'],
      ...(s.racingLines ? [['Apex lines', s.racingLines + ' / ' + Ride.forks.length]] : []),
      ...(s.cutbacks ? [['Cutback', Ride.courses[s.course].cutback.name]] : []),
      ['Routes mastered', best.mastered[Ride.course].length + ' / ' + Ride.forks.length * 2]
    ];
    const secondary = document.createDocumentFragment();
    for (const [index, [name, val]] of rows.entries()) {
      const row = document.createElement('div'),
        v = document.createElement('strong');
      row.className = 'stat';
      v.textContent = val;
      row.append(name, v);
      if (!index) row.classList.add('personal');
      (index < 2 ? panel : secondary).append(row);
    }
    if (s.bestLinePoints && !race)
      panel.append(node('strong', 'Best line · ' + format(s.bestLinePoints) + ' pts', 'nextEvent'));
    if (s.comboBonus) panel.append(node('strong',
      'Combos +' + format(s.comboBonus) + ' · Best ' + s.bestLayers + '-part', 'nextEvent'));
    const progress = Locker.mastery(s.rider, best);
    if (progress.progress < 3) secondary.append(node('p',
      Locker.rewards(s.rider, best).at(-1).name + ' board · ' + progress.goal));
    if (openDunes) panel.prepend(node('strong','Course unlocked · Saffron Rift','unlocked'));
    if (s.bigLandings) panel.append(node('strong', 'Apex landings · ' + s.bigLandings, 'unlocked'));
    for (const name of winsSince(before, s.rider))
      panel.prepend(node('strong', 'New in locker · ' + name, 'unlocked'));
    const title = race ? labels[s.place - 1] + ' place' : Run.medal(s.score, s.course).title;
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
        s.bestHeight.toFixed(1) + ' m highest jump',
        s.bestAir.toFixed(2) + ' s longest air',
        s.laneLandings + ' lane landings',
        s.corks + ' corks · ' + s.tweaks + ' tweaks',
        s.carves + ' landing carves',
        s.edgeReleases + ' carve boosts · ' + s.cleanPads + ' centered pads',
        s.skims + ' close cuts · ' + s.treeHits + ' pine clips',
        s.grinds + ' grinds',
        s.switches + ' grab switches',
        s.presses + ' presses',
        s.railLinks + ' rail links',
        s.precisionTransfers + ' gold transfers · ' + s.spinOuts + ' spin-outs',
        s.bails + ' bails',
        s.rushes + ' Rush boosts',
        (s.specials - s.supers) + ' signatures · ' + s.supers + ' supers'
      ].join(' · ') + '.';
    if (best.showFPS && meter.samples) detail.append(timing(' '));
    const lines = Ride.courses[s.course].lines;
    breakdown.append(
      node(
        'p',
        lines
          .map((line, i) => (s.lineMask & (1 << i) ? '✓ ' : '○ ') + line.name + ' · ' + line.goal)
          .join(' / ')
      )
    );
    const routeSummary = s.routes
      .map((key) => Ride.branchLine(key).title + (s.mastered.includes(key) ? ' ★' : ''))
      .join(' → ');
    breakdown.prepend(summary, secondary);
    breakdown.append(node('p', routeSummary), detail);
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
      Gold: 'Collect rings in Trick Run and reach ' + format(Run.targets[s.course].gold) + '.'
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
          (target[0] === Ride.signatures[s.rider] ? Roster.moveFor(s.rider, s.gear?.variation).signature : target[0]) +
          ' — ' +
          (tips[target[0]] || 'Fill the cyan meter. Use Enter, RB or Special at takeoff.')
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
    const report = () => dialog(title, (race ? 'Race' : 'Trick Run') + ' · ' + mountainName(), panel, [
      ['Ride again', restart],
      [race ? 'Trick Run' : 'Race', () => start(race ? 'style' : 'race')],
      [
        'Next mountain',
        () => {
          const next = (Ride.course + 1) % Ride.courses.length;
          selectCourse(Ride.available(next,best) ? next : 0);
          store();
          start(s.mode);
        }
      ],
      ['Menu', menu]
    ]);
    if (race) podium(s,Cup.raceOrder(s),mountainName(),report);
    else report();
  }

  function podium(s, order, venue, next, championship=false, bonus=false) {
    const win = order[0] === s.rider;
    const riders = order.slice(0,3).map(name => {
      const me = name === s.rider, rider = me ? s.rider : Rhythm.rivalId(name);
      const gear = me ? s.gear : Locker.remoteKit({rider, coat: 1+Cup.rivals.indexOf(name)%3, board:1});
      return {rider, gear, name:me ? Roster.get(rider).name : name, me};
    });
    if (championship && !booth.winning()) {
      booth.call(win && venue === 'Peak Cup' ? 'cupChamp' : win ? 'upset' : 'finish');
    }
    const {title}=Podium.outcome(riders,championship);
    const rank=order.indexOf(s.rider);
    const subtitle=rank<0 ? venue : venue+' · '+labels[rank]+' place';
    dialog(title,subtitle,Podium.create(riders,best.reduced,bonus,classicStage()), [
      [championship || s.round != null ? 'Standings' : 'Race results',next]
    ]);
    // Saving a Cup round can open its podium while the winner is speaking.
    if (ovation.paused) cheerPodium(!championship && win);
  }

  function show(id, value) {
    const el = $(id),
      text = String(value);
    if (el.textContent !== text) el.textContent = text;
  }
  function say(title, detail = '', left = 0) {
    const message = $('message');
    const quiet = !title && !detail && !(left > 0);
    if (message.hidden !== quiet) message.hidden = quiet;
    $('call').classList.toggle('long', String(title).length > 17);
    message.classList.toggle('payout', Run.pointsPopup(detail));
    show('call', title);
    show('note', detail);
    $('airbar').classList.toggle('on', left > 0);
    if (!left) return;
    const style = $('airbar').style;
    style.setProperty('--left', Ride.clamp(left, 0, 1));
    style.setProperty('--fill', left < 0.22 ? '#ff9957' : '#67f4fb');
  }

  function hide(node, hidden) {
    if (node.hidden !== hidden) node.hidden = hidden;
  }

  function signal(name) {
    const gate = $('raceSignal');
    if (gate.dataset.signal === name) return;
    gate.dataset.signal = name;
    gate.lastElementChild.textContent = name;
    gate.hidden = !name;
  }

  // The result is final at the stripe. A separate presentation pose can
  // coast past the arch without advancing the race clock, score or ghost.
  function rollout(ms) {
    const elapsed = (ms - finishShot.start) / 1000;
    if (elapsed >= .86 || document.hidden) {
      finishShot = null;
      signal('');
      finish();
      return;
    }
    const frame = finishShot.pose;
    frame.time = state.time + elapsed;
    frame.z = state.z + state.v * (.45 * elapsed - .09 * elapsed ** 2);
    frame.salute = frame.air || frame.down ? 0 : Math.max(0, .74 - elapsed);
    frame.applause = 1;
    frame.squat = state.squat * Math.max(0, 1 - elapsed * 4);
    render(frame);
  }

  function skipFlyover() {
    if (scene !== 'count' || !gridPose?.flyover || state.online) return;
    $('tourLoad').hidden=true;
    count = Run.gateSeconds;
    Run.stage(gridPose, count, 0, 0, Ride.courses[state.course]);
    $('skipFlyover').blur();
  }
  $('skipFlyover').onclick = skipFlyover;

  function showGrid(s) {
    const course = Ride.courses[s.course], drop = course.park.drops[0];
    const scout = gridPose.flyover;
    if (s.chapter) {
      const host=$('tourLoad');
      host.hidden=!scout;
      if (scout) {
        host.style.setProperty('--elapsed', String((Run.introSeconds-count)/4));
        // Warm both the terrain and the actual start grid behind the briefing.
        render(gridPose);
        return;
      }
    }
    render(gridPose);
    signal(Run.signal(s, count));
    hide($('scout'), !scout);
    hide($('weightHint'), !!scout);
    hide($('skipFlyover'), !!s.online);
    if (scout) {
      show('scoutTag', scout === 1 ? course.sector : course.park.name + '  /  Cliff jump');
      show('scoutName', scout === 1 ? course.name : drop.name);
      show('scoutNote', scout === 1 ? course.conditions + '  ·  ' + course.temperature + '°C' :
        'Clear the roof  ·  ' + drop.drop + ' m drop');
      show('skipFlyover', padActive ? 'A  ·  Skip' : touchScreen.matches ? 'Skip' : 'Enter  ·  Skip');
      $('scoutTime').style.transform = 'scaleX(' + Math.min(1, Math.max(0, (Run.introSeconds - count) / 4)) + ')';
    } else {
      show('weightHint', s.chapter ? trailHint : padActive ? 'Left stick  ·  Shift weight' : '←   Shift weight   →');
    }
  }
  let displayPose = {};
  function paint() {
    const s = state;
    $('hud').classList.toggle('counting', scene === 'count');
    const staging = !!gridPose && scene === 'count';
    $('hud').classList.toggle('staging', staging);
    hide($('startIntro'), !staging);
    if (staging) return showGrid(s);
    if (scene !== 'count') render(Run.present(beforeTick, s, accumulator / Ride.dt, displayPose), best.showFPS ? meter : null);
    const line = s.practice,
      tour = s.tour;
    const dots = $('field').children;
    for (let i = 0; i < dots.length; i++) {
      const r = s.rivals[i];
      hide(dots[i], !r);
      if (r) dots[i].style.transform = 'translateX(' + Ride.clamp((100 * r.z) / Ride.length, 0, 100) + '%)';
    }
    const race = s.mode === 'race';
    show(
      'pos',
      race
        ? labels[s.place - 1] + ' / ' + (s.field || s.rivals.length + 1)
        : format(tour ? Ride.total(s) : s.score) + ' PTS'
    );
    const focus = best.hudLayout === 'focus';
    const hud = $('hud');
    const phase =
      scene === 'count'
        ? 'start'
        : s.down
          ? 'fall'
          : s.air
            ? 'air'
            : s.rail
              ? 'rail'
              : s.flash
                ? 'land'
                : 'ride';
    if (hud.dataset.phase !== phase) hud.dataset.phase = phase;
    hide($('keys'), !!line || padActive || !best.tips || focus || scene !== 'count');
    $('scoreBox').classList.toggle('scorePulse', !s.reduced && s.flash > 0 && s.styleFlash > .75);
    const showChain = best.showCombo && s.link > 0 && (!race || s.chain > 1 || s.butter);
    hide($('scoreBox'), !showChain);
    if (showChain) {
      const seconds = s.butter ? s.butterLeft : s.link;
      show('mult', '×' + s.chain);
      show('chainTime', (s.butter ? 'Press ' : '') + seconds.toFixed(1) + 's');
      const life = Math.round(Run.comboLife(s, Ride) * 100);
      const bar = $('comboLife');
      if (bar.dataset.life !== String(life)) {
        bar.dataset.life = life;
        bar.style.transform = 'scaleX(' + life / 100 + ')';
      }
      $('scoreBox').classList.toggle('urgent', seconds < 1);
    }

    const usingBoost = !!s.boost && !s.down && !s.finish;
    const freeBoost = Math.max(s.surge || 0, s.rush || 0);
    $('energy').classList.toggle('boosting', usingBoost);
    $('energy').classList.toggle('freeBoost', usingBoost && freeBoost > 0);
    const wallTip = !line && !s.wallAirs && !s.down && !s.rail && !s.h && !s.wallDelay &&
      Math.abs(s.x)>4 && Ride.wallAt(s.z+12)>=3.1 && s.vx*s.x>8;
    hide($('hint'), !best.tips || focus || s.air > 0 || (!wallTip && (s.boost || (s.time > 5 && s.charge > 0))));
    const progress = Run.progress(s, Ride);
    show('courseProgress', Math.floor(100 * progress) + '%');
    show(
      'clock',
      tour
        ? tour.stage + 1 + '/' + Ride.tourLength + (s[tour.stat] ? ' ✓' : '')
        : line
          ? s.challenge
            ? Ride.clock(s.time)
            : s[line.stat]
              ? '✓ Cleared'
              : line.title
          : race
            ? Ride.clock(s.time)
            : s.round != null
              ? '1st · ' + format(Math.max(...calendarEvents()[s.round].scores))
              : Run.medal(s.score, s.course).target
    );
    const kmh = scene === 'count' ? 0 : Math.round(s.v * 3.6);
    // Only touch the SVG when the displayed speed changes. The scale ends
    // at 180 km/h. The numerical readout is never capped.
    if (best.showSpeed && $('speed').textContent !== String(kmh)) {
      show('speed', kmh);
      $('velocity').setAttribute('stroke-dashoffset', Math.max(0, 100 - kmh / 1.8).toFixed(2));
    }
    hud.classList.toggle('atSpeed', !focus && !s.reduced && !s.air && !!(s.boost || s.driveTime) && kmh >= 100);
    hud.classList.toggle('superFlight', !focus && !s.reduced && !!s.superMove && !!s.special);
    const gapAhead = Ride.warning(s);
    const park = Ride.courses[s.course].park;
    const feature = s.z < park.start ? null : park.drops.find(d => s.z > d.start-93 && s.z < d.start) ||
      (line?.id !== 'drop' && s.z > park.wire.start-82 && s.z < park.wire.start ? park.wire : null);
    const cue = gapAhead || feature;
    const warning =
      gapAhead && scene === 'ride' && !s.down && !s.air && line?.id !== 'flight'
        ? (gapAhead.x < 0 ? '← Left' : gapAhead.x > 0 ? 'Right →' : 'Center') +
          ' · ' +
          gapAhead.name +
          ' · ' +
          gapAhead.span +
          ' m gap' +
          (gapAhead.span >= 52 ? ' · Boost!' : '')
        : feature && scene === 'ride' && !s.down && !s.air
        ? (feature.x < 0 ? '← Left' : 'Right →') + ' · ' + (feature === park.wire ?
          'Gold jump to high wire' : feature.name + ' · ' + feature.drop + ' m drop')
        : '';
    const nextFork =
      (line?.key != null || !line) && Ride.forks.find((f) => s.z < f.start && s.z >= f.start - 98);
    const fork = $('fork');
    hide(fork, !nextFork || !!warning);
    if (!fork.hidden) {
      const pick = s.x < 0 ? -1 : 1;
      if (fork.dataset.next !== Ride.course + '-' + nextFork.id) {
        fork.dataset.next = Ride.course + '-' + nextFork.id;
        for (const side of [-1, 1]) {
          const r = Ride.route(nextFork, side),
            sign = fork.children[side < 0 ? 0 : 1];
          sign.className = r.high ? 'high' : 'low';
          sign.replaceChildren(
            node('span', side < 0 ? '← ' + r.name : r.name + ' →'),
            node('small', nextFork.id===1 ? (r.high ? 'Roof · Jump' : 'Tunnel · Gates') : r.high ? 'High · Trick' : nextFork.id === 5 ? 'Rail transfer' : nextFork.id === 4 ? 'Tunnel · Rail' : nextFork.id % 2 ? 'Low · Boost' : 'Tunnel · Gates')
          );
        }
      }
      if (fork.dataset.side !== String(pick)) fork.dataset.side = pick;
      const cue = Ride.course + '-' + nextFork.id;
      if (s.routeCue !== cue && scene === 'ride') {
        s.routeCue = cue;
        const describe = (side) => {
          const r = Ride.route(nextFork, side);
          if (nextFork.id===1) return r.name + (r.high ? ', roof jump' : ', tunnel gates');
          return r.name + (r.high ? ', high trick' : nextFork.id === 5 ? ', gold rail transfer' : nextFork.id === 4 ? ', tunnel rail' : nextFork.id % 2 ? ', low boost' : ', tunnel gates');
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
    let guidance = best.tips ? Ride.cutHint(s) : '';
    if (best.tips && s.route && !s.mastered.includes(s.route.key)) {
      const gates = s.centered === s.gates ? 'Aim for gold ' + s.gates + '/2' : s.gates + '/2 gates';
      guidance = s.route.name + ' · ' + (s.route.high ? 'Land a ramp trick' : gates);
    }
    // Reserve the route channel for one priority cue at a time.
    const section = Ride.objective(s);
    const earned = s.lineFlash && s.lineAward;
    const goal =
      !line &&
      !s.online &&
      best.tips &&
      scene === 'ride' &&
      !s.down &&
      !s.air &&
      !(s.lineMask & (1 << section.index)) &&
      s.z - section.start < 152
        ? section.goal + (section.index === 3 && s.lowerHits === 1 ? ' · 1/2' : '')
        : '';
    const prize = earned
      ? '✓ ' +
        earned.name +
        (s.mode === 'style' ? ' +' + format(earned.points) : earned.index ? ' · +12 boost' : '')
      : '';
    const banner = Run.navigation({
      warning,
      nextFork,
      focus,
      prize,
      secret: (s.onShelf || best.tips) && secretTip,
      goal,
      guidance,
      taunt: best.captions && s.talk && !s.air && !s.flash ? s.taunt : ''
    });
    if (warning && s.warned !== cue) {
      $('status').textContent = warning;
      s.warned = cue;
    }
    show('banter', banner);
    $('banter').classList.toggle('diamond', !!secretTip && !warning);
    $('banter').classList.toggle('jumpCue', !!warning);
    const attempt = s.challenge;
    const gap = s.ghost ? Math.round(s.z - s.ghost.z) : 0;
    show(
      'gap',
      s.chapter ? WorldTour.live(s) : attempt?.target && s.time >= attempt.target.time
        ? attempt.label + ' finished · ' + Ride.clock(attempt.target.time)
        : s.ghost && s.time > 1 && Math.abs(gap) >= 1 && (!best.captions || !s.talk) && (!s.air || attempt)
          ? (attempt?.label || 'Best') + ' · ' + Math.abs(gap) + ' m ' + (gap > 0 ? 'behind' : 'ahead')
          : ''
    );
    const index = s.splits.length - 1;
    const reference = s.chapter ? s.chapter.splits : best.splits;
    const delta = s.splits[index] - reference?.[index];
    show(
      'split',
      (recording || (s.chapter?.rival && !s.air)) && Number.isFinite(delta) && s.time - s.splits[index] < 2.5
        ? 'Split ' + (index + 1) + '  /  ' + (delta > 0 ? '+' : '') + delta.toFixed(2) + ' s vs best'
        : ''
    );
    $('split').classList.toggle('ahead', delta < 0);
    hide($('split'), focus || !!banner || !!nextFork);
    hide($('gap'), !!banner || !!nextFork || (!attempt && (focus || !!$('split').textContent)));
    const ready = s.stylePower === 100;
    const superReady = ready && s.superPower === 100;
    const hero = Roster.get(s.rider), superMove = hero.superMove;
    show('powerName', superReady || s.superMove ? superMove.name : Roster.moveFor(s.rider, s.gear?.variation).signature);
    const second = $('superGauge');
    hide(second, !ready || !!s.singleMeter);
    if (second.getAttribute('aria-valuenow') !== String(s.superPower)) {
      second.setAttribute('aria-valuenow', s.superPower);
      second.firstElementChild.style.transform = 'scaleX(' + s.superPower / 100 + ')';
    }
    $('stylePanel').classList.toggle('superReady', superReady);
    show('specialButton', superReady ? 'Super' : 'Special');
    const badge = $('iceStamp');
    hide(badge, !s.iceTime || !best.showCombo || scene !== 'ride');
    if (!badge.hidden) {
      const rank = ['', 'ICY', 'FROSTY', 'PEAK'][s.iceStamp];
      if (badge.dataset.rank !== rank) badge.dataset.rank = rank;
      show('iceTitle', rank);
      show('iceScore', format(s.icePoints) + ' PTS');
      badge.style.opacity = Math.min(1,s.iceTime*4);
    }
    const quote = s.time >= spokeAt && s.time < voiceUntil && best.captions;
    hide($('riderLine'), !quote);
    if (quote) show('riderLine', hero.name + '  /  “' + spoken + '”');
    const specialKey = padActive ? 'RB' : touchScreen.matches ? (superReady ? 'Super' : 'Special') : 'Enter';
    $('stylePanel').classList.toggle('charged', ready);
    $('stylePanel').classList.toggle('paid', s.styleFlash > 0);
    $('stylePanel').classList.toggle('advice', !!s.styleTipTime && best.tips && !focus);
    const catching = s.superMove && s.air < s.catchAt;
    const catchText = catching ? (s.catchAt - s.air).toFixed(1) + ' s' : 'Caught';
    show('powerValue', s.superMove ? catchText : ready
      ? (touchScreen.matches && !padActive ? 'Ready' : specialKey)
      : s.stylePower + '%');
    const gauge = $('powerGauge');
    if (gauge.getAttribute('aria-valuenow') !== String(s.stylePower)) {
      gauge.setAttribute('aria-valuenow', s.stylePower);
      gauge.dataset.tier = Math.floor(s.stylePower / 25);
      gauge.firstElementChild.style.transform = 'scaleX(' + s.stylePower / 100 + ')';
    }
    let powerHint = '';
    if (!s.air && !s.signature) {
      if (s.styleTipTime && best.tips && !focus) powerHint = s.styleTip;
      else if (superReady) powerHint = best.tips && !focus ? 'Super · Pink lip' : 'Super';
      else if (ready && !s.singleMeter) powerHint = 'Super ' + s.superPower + '%';
    }
    show('powerHint', powerHint);
    hide($('specialButton'), !ready);
    hide($('archButton'), !s.air || !!s.signature || !!s.swapFrom);

    $('done').style.transform = 'scaleX(' + progress + ')';
    $('mark').style.transform = 'translateX(' + 100 * progress + '%)';
    const reserve = String(Math.round(s.charge));
    if ($('bar').getAttribute('aria-valuenow') !== reserve) $('bar').setAttribute('aria-valuenow', reserve);
    $('charge').style.transform = 'scaleX(' + s.charge / 100 + ')';
    show('boostReadout', usingBoost ? freeBoost ? (Math.ceil(freeBoost * 10) / 10).toFixed(1) + 's' : reserve + '%' : '');
    const touch = touchScreen.matches;
    const trick = padActive ? 'X' : touch ? (s.assist ? 'Trick' : 'Grab') : binding('KeyX');
    const boostKey = padActive ? 'RT' : touch ? 'Boost' : binding('ShiftLeft');
    const jump = padActive ? 'A' : touch ? 'Jump' : binding('Space');
    const steer = touch || padActive ? '← or →' : binding('ArrowLeft') + ' or ' + binding('ArrowRight');
    const flying = phase === 'air';
    const chooseLane = flying && best.tips && Ride.laneOpen(s);
    const lanes = $('laneChoice');
    if (lanes.hidden === chooseLane) lanes.hidden = !chooseLane;
    if (chooseLane) {
      show('speedKey', padActive || touch ? '←' : binding('ArrowLeft'));
      show('styleKey', padActive || touch ? '→' : binding('ArrowRight'));
      if (!s.laneCue) {
        s.laneCue = true;
        $('status').textContent = 'Tap left for speed or right for style.';
      }
    }
    if ($('flightReadout').hidden === flying) $('flightReadout').hidden = !flying;
    // The bar drains from right to left. The pink marker is the last
    // instant at which the full animation and board catch can fit.
    const commit = flying && superReady && s.launchFrom === 'ramp' && !s.swapFrom && !s.stale;
    const safe = commit && Ride.superWindow(s);
    const shortAir = commit ? !safe : catching && s.airLength < s.catchAt;
    const message = $('message').classList;
    message.toggle('superWindow', safe);
    message.toggle('shortAir', shortAir);
    message.toggle('switch', best.tips && !chooseLane && !commit && (Ride.switchOpen(s) || Ride.corkOpen(s)));
    if (safe) $('airbar').style.setProperty('--catch', 100 * Ride.superTime / s.airLength + '%');
    if (flying) {
      show('heightNow', s.h.toFixed(1));
      show('timeLeft', Math.max(0, s.airLength - s.air).toFixed(1));
    }
    const liveStatus = s.surge
        ? 'Apex  ' + s.surge.toFixed(1) + ' s'
        : s.rush
          ? 'Rush  ' + s.rush.toFixed(1) + ' s'
          : s.edgeTier ? (s.edgeTier === 2 ? 'Deep edge' : 'Edge set')
          : s.lineCarry ? 'Line speed  ' + s.lineCarry.toFixed(1) + ' s'
          : s.driveTime ? s.driveLabel
          : s.ice > .55 ? 'Blue ice'
          : s.draft
            ? 'Draft boost'
            : s.inWake
              ? 'Drafting'
              : '';
    const rushProgress = !liveStatus && best.showCombo && !focus && s.trickSet.size > 0;
    $('rush').classList.toggle('progress', rushProgress);
    show('rush', rushProgress ? 'Rush  ' + s.trickSet.size + ' / 3' : liveStatus);
    $('rush').classList.toggle('live', !!(s.rush || s.surge || s.edgeTier || s.driveTime));
    if (!$('hint').hidden) show('hint', wallTip ? 'Carve up the stripe · 72 km/h' : s.charge < 1
      ? 'Land tricks to refill'
      : (padActive ? 'RT' : binding('ShiftLeft')) + ' · Boost');
    signal(Run.signal(s, count));
    if (scene === 'count')
      say(
        s.gate ? '' : Math.ceil(count),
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
                    : 'Gold · ' + format(Run.targets[s.course].gold) + ' pts'
      );
    else if (tour && s.time < 1.55 && !s.air && !s.rail) say(mountainName(), tour.goal + ' · +5,000');
    else if (s.time < .72 && !line) say(s.gate ? '' : 'Go!');
    else if (s.down) say(s.notice, s.note);
    else if (s.windup > 0.16 && !s.air && !s.rail)
      say('', s.pro && s.windTime
        ? [s.windX < 0 ? 'Spin left' : s.windX > 0 ? 'Spin right' : '',
          s.windY > 0 ? 'Front flip' : s.windY < 0 ? 'Backflip' : '', 'Release ' + jump].filter(Boolean).join(' · ')
        : s.pro ? 'Aim a spin or flip' : s.windup === 1 ? 'Fully loaded · release jump' : 'Hold to charge', s.windup);
    else if (s.rail) {
      const sky = s.rail === Ride.skyline;
      const onGold = Ride.popBand(s.rail,s.z);
      const cut = s.rail.cutback && s.cutGates === 2 && s.railBonus;
      const launchCue = (s.rail.takeoff || cut) && s.z <= s.rail.popEnd && s.z >= s.rail.popStart - .74*s.v;
      const name = launchCue ? (onGold ? 'Pop now' : cut ? 'Cutback' : 'Rail transfer') :
        s.grindMode===2 ? 'Crossbow' : s.grindMode ? 'Bluntslide' :
        s.rail.kicker && s.z>s.rail.end-18 ? 'Launch rail' :
        s.rail.receiver && s.switchTransfers ? 'Switch transfer +2,000' :
        s.rail.receiver && s.precisionTransfers ? 'Transfer +1,250' : s.railBonus ? 'Press switch' : s.press
        ? s.press > 0
          ? 'Nose press'
          : 'Tail press'
        : s.transfer && s.railTime < 0.6
          ? 'Rail transfer'
          : s.rail.airOnly
            ? 'Aerial grind'
            : sky
            ? 'Skyline Express'
            : s.rail.end - s.rail.z >= 50
              ? 'Sky grind'
              : 'Boardslide';
      const points = Ride.railPoints(s);
      const canSwap = s.press && !s.railBonus && s.rail.switchEnd - s.z >= (Ride.switchTime * (1-s.railSwitch)) * s.v;
      const cue = canSwap && s.z >= s.rail.switchAt - .42*s.v;
      const hint = launchCue
        ? (s.assist ? 'Tap ' + jump : s.windup || onGold ? 'Release ' + jump : 'Hold ' + jump) +
          (onGold ? ' · Catch gold' : s.assist || s.windup ? ' on gold' : ' · Release on gold')
        : s.rail.kicker && s.z>s.rail.end-18 ? jump + ' on gold for extra air'
        : s.grindMode===2 ? (s.grindBonus===1250 ? '+1,250 · Ride it out' : 'Lock it in')
        : s.grindMode ? jump + ' + ' + trick + ' · Crossbow'
        : s.railBonus ? '+' + s.railBonus + ' · +12 boost on exit'
        : cue && s.earlySwitch ? 'Release · Switch on cyan'
        : cue ? (s.press > 0 ? '← Tail' : 'Nose →') + (s.z < s.rail.switchAt ? ' on cyan' : ' · Hold now')
        : !points ? trick + ' · Grind trick'
        : sky ? 'Ride to the end'
        : s.press ? (s.assist ? jump : 'Release ' + jump) + ' · Pop out'
        : trick + ' · Slide   ' + jump + ' + ' + trick + ' · Crossbow';
      say(
        name,
        (best.showCombo && points ? format(points) + ' pts' : '') +
          (best.tips ? (best.showCombo && points ? '  /  ' : '') + hint : ''),
        launchCue ? Ride.clamp((s.rail.popEnd-s.z)/(s.rail.popEnd-s.rail.popStart),0,1) :
        !s.press ? Math.min(1, Math.abs(s.pressHeld) / 0.28) : cue ? s.railSwitch : 0
      );
    } else if (s.air) {
      const left = Math.max(0, s.airLength - s.air),
        name = (s.superMove ? 'SUPER · ' : s.bigAir ? 'APEX · ' : '') + Ride.names(s);
      // One actionable cue at a time. Keep the grip and lane prompts
      // separate so a direction entered for a grab never chooses a lane.
      let tip = '';
      if (best.tips) {
        if (s.transferTarget >= 0) tip = 'Line up · Gold rail';
        else if (Ride.spinOutOpen(s) && !chooseLane) tip = s.followAxis ? 'Spin queued' : 'Tap ' + steer + ' · Spin out';
        else if (catching && shortAir) tip = 'Short air · Missed catch';
        else if (catching && !chooseLane) tip = 'Catch in ' + catchText;
        else if (s.stuntPath > 9 && !s.signature) tip = s.edgeIntent ?
          (s.edgeIntent < 0 ? '← Carve' : 'Carve →') : Ride.canCarve(s) ? 'Tap ' + steer + ' · Carve' : 'Level out';
        else if (s.chord && !s.signature) {
          const locked = s.stuntPath === (s.chord > 0 ? 1 : 2);
          tip = left <= .47 ? 'Level out' : locked ?
            'Switch · ' + jump + ' + ' + (s.chord > 0 ? boostKey : trick) :
            'Hold · ' + (s.chord > 0 ? 'Backdraft' : 'Kickout');
        }
        else if (line?.id === 'airpair' && left > .47) tip = jump + ' + ' + (s.stuntPath === 1 ? boostKey : trick);
        else if (safe) tip = touch && !padActive ? 'Tap Super now' : specialKey + ' · Super now';
        else if (s.edgeIntent) tip = s.edgeIntent < 0 ? '← Carve' : 'Carve →';
        else if (Ride.canCarve(s)) tip = 'Tap ' + steer + ' · Carve';
        else if (left < 0.47) tip = 'Land it';
        else if (chooseLane) tip = '';
        else if (commit) tip = 'Short air · Bail risk';
        else if (s.sky && s.swapFrom && !s.cork && !s.tweaked && s.prevGrab && left > 0.57)
          tip = 'Hold ' + trick + ' · Tweak';
        else if (Ride.corkOpen(s)) tip = 'Tap ' + trick + ' · Cork';
        else if (Ride.switchOpen(s)) tip = 'Tap ' + trick + ' · Switch grab';
        else if (s.lane && name) tip = s.lane < 0 ? 'Speed · +20 boost' : 'Style · +1,200 pts';
        else if (s.sky === 'gorge' && s.crossedGap && s.air < 0.38 * s.airLength && name)
          tip = 'Choose a lane at the peak';
        else if (superReady && !s.swapFrom && !s.stale)
          tip = 'Find a pink lip';
        else if (!s.swapFrom && !s.signature && !s.stale && ready && left > 1.04)
          tip = specialKey + (s.launchFrom === 'ramp' && left >= 1.78 ? ' · Apex' : ' · ' + Roster.moveFor(s.rider, s.gear?.variation).signature);
        else if (!s.signature && !s.swapFrom && s.held <= 0.12)
          tip = touch && !padActive ? (s.assist ? 'Hold Trick' : 'Hold Grab')
            : s.assist ? 'Hold ' + trick + ' to trick' : 'Hold ' + trick + ' to grab';
      }
      say(
        (s.ring ? '2× ' : '') +
          (name || (s.perfect ? 'Perfect pop' : s.pitch ? 'Flip' : s.roll ? 'Spin' : 'Airborne')),
        tip,
        left / s.airLength
      );
    } else if (s.flash > 0) {
      if (!best.showCombo && Run.pointsPopup(s.note)) say('');
      else say(s.notice, Run.landingDetail(s.note, focus || !best.tips));
    } else if (focus && !line && !tour) say('');
    else if (!best.tips) say('');
    else if (tour && !s[tour.stat] && s.z < 80) say('', tour.goal + ' · +5,000');
    else if (line && s[line.stat]) say('', '✓ Line cleared · Ride it out');
    else if (line?.id === 'flight' && s.z < 797)
      say(s.z < 780 ? 'Center ramp' : 'Launch', specialKey + (s.z < 780 ? ' at the lip' : ' · Apex'));
    else if (line?.id === 'super') say('', specialKey + ' · ' + superMove.name + ' at takeoff');
    else if (line?.id === 'airpair' && !s.airPairs) say('Air link', 'In air · ' + jump + ' + ' + trick + ' then ' + jump + ' + ' + boostKey);
    else if (line?.id === 'signature') say('', specialKey + ' · ' + Roster.moveFor(s.rider, s.gear?.variation).signature + ' at takeoff');
    else if (line?.id === 'airpair') say('', 'At takeoff · Hold ' + jump + ' + ' + trick);
    else if (line?.id === 'carve') say('', 'Center ramp · ' + trick + ' at takeoff, then tap a turn');
    else if (line?.id === 'hidden' && s.z < shelf.start) say('', line.goal);
    else if (line?.id === 'sprint' && s.time < 2.3)
      say('', attempt.label + ' · ' + Ride.clock(attempt.target.time));
    else if (line?.id === 'press') say('', 'Stay straight · Hold ' + steer + ' on the rail');
    else if (line?.id === 'switch')
      say('', 'Center ramp · Hold ' + trick + ' in air');
    else if (gapAhead) say('');
    else if (s.z > 815 && s.z < 882) say('', '← Skyline · Boost left at 98 km/h');
    else if (goal) say('');
    else if (s.z < 60 && s.assist) say('', jump + ' to jump · Hold ' + trick + ' in air');
    else if (s.z < 60)
      say('', s.mode === 'race' ? 'Blue for speed  /  Center for air' : 'Center ramp  /  Spin in the air');
    else say('');
  }

  function trailMap() {
    scene = 'trails';
    menuReturn = mountains;
    const id = Ride.course,
      panel = node('div', null, 'routeMap');
    const plan = node('div', null, 'linePlan');
    for (const line of Ride.courses[id].lines) {
      const hit = best.lineRecords[id] & (1 << line.index);
      const row = node('div', null, hit ? 'cleared' : '');
      row.append(
        node('b', (hit ? '✓ ' : '') + line.name),
        node('span', line.goal),
        node('small', line.start + ' m')
      );
      plan.append(row);
    }
    panel.append(plan);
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
          node('span', f.id===1 ? (r.high ? 'Roof · Jump' : 'Tunnel · Two gates') : r.high ? 'High · Ramp trick' : f.id === 5 ? 'Rail transfer · Gates' : f.id === 4 ? 'Rail · Two gates' : f.id%2 ? 'Low · Two gates' : 'Tunnel · Two gates'),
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
      ['Full run', () => start('style')],
      ['Back', mountains]
    ]);
  }
  function mountains() {
    scene = 'mountains';
    menuReturn = menu;
    const guide = Atlas.create(Ride, best, Run, () => start('tour'), format, node);
    const choose = (next) => () => {
      if (!Ride.available(guide.current(), best)) {
        if (guide.current() === 6 && Ride.available(5,best)) { guide.show(5); return; }
        return cup();
      }
      selectCourse(guide.current());
      if (next !== menu) store();
      next();
    };
    dialog('Choose course', 'Mountain guide', guide.root, [
      ['Select course', choose(menu)],
      ['Practice lines', choose(practiceMenu)],
      ['Trail map', choose(trailMap)],
      ['Back', menu]
    ]);
    function refreshLock() {
      const locked = !Ride.available(guide.current(), best);
      const [select, practice, map] = menuActions;
      select.textContent = locked ? (guide.current() === 6 && Ride.available(5,best) ? 'View Everest' : 'Go to Cups') : 'Select course';
      practice.disabled = map.disabled = locked;
    }
    guide.root.addEventListener('preview', refreshLock);
    refreshLock();
    guide.root.addEventListener('browse', (event) => guide.step(event.detail));
  }

  // Keep one gear browser. Switching riders or tabs resets the comparison
  // to the worn item. Only Equip writes a preview back to the profile.
  function locker(inspecting = best.rider, preview = false) {
    scene = 'locker';
    reel.suspend();
    let slot = preview ? 'variation' : 'board';
    let selected = gearFor(inspecting)[slot];
    let stand, inspector, film, items;
    function close() {
      lockerFrame = undefined;
      film?.dispose();
      stand?.dispose();
    }
    menuReturn = () => {
      close();
      menu();
    };
    dialog('Locker', 'Rider setup', $('garage').content.cloneNode(true), [
      ['Done', menuReturn],
      ['Practice signature', () => {
        if (!access(inspecting).open) return;
        close();
        start('style', false, null, items[selected].superMove ? 'super' : 'signature');
        lastFocus = $('locker');
      }]
    ]);
    const gallery = $('gallery'), tabs = $('sportTabs');
    const boardDisplay = $('details').querySelector('.boardDisplay');
    const stage = $('details').querySelector('.liveModel');
    lockerFrame = ms => {
      if (slot === 'coat' || slot === 'boots') stand.draw(ms);
      if (slot === 'board') inspector.draw(ms);
      if (slot === 'variation') film.draw(ms, best.reduced);
    };
    function browseGear(dir) {
      selected = (selected + dir + items.length) % items.length;
      compare();
    }
    $('deckView').onclick = () => inspector.flip();
    $('prevStyle').onclick = () => browseGear(-1);
    $('nextStyle').onclick = () => browseGear(1);
    $('equipItem').onclick = () => {
      if (inspecting !== best.rider || !access(inspecting).open || !items[selected].open || items[selected].superMove) return;
      best.gear[inspecting] = { ...best.gear[inspecting], [slot]: selected };
      store();
      compare();
      gallery.children[selected].focus({ preventScroll: true });
    };
    function compare() {
      const item = items[selected], id = inspecting;
      const worn = gearFor(id), profile = Roster.get(id);
      const { open, hint } = access(id);
      // The same catalogue as the 3D race rig, even for locked previews.
      const demo = Locker.remoteKit({ rider: id, ...worn, [slot]: item.superMove ? worn.variation : selected });
      const bonus = gearBonus(id,slot,selected);
      const equipped = open && worn[slot] === selected;
      const enabled = open && item.open;
      const action = $('equipItem');
      action.textContent = !enabled ? 'Locked' : item.superMove ? 'Two bars' : equipped ? 'Equipped' : 'Equip';
      action.disabled = !enabled || equipped || !!item.superMove;
      const practice = menuActions[1];
      practice.disabled = !open || (slot === 'variation' && !equipped && !item.superMove);
      practice.textContent = !open ? 'Rider locked' : practice.disabled ? 'Equip to practice' : item.superMove ? 'Practice super' : 'Practice signature';
      $('itemTitle').textContent = item.name + (bonus ? ' ' + bonus : '');
      const progress = Locker.mastery(id, best);
      const objective = slot === 'board' && selected === 6
        ? 'Mastery ' + progress.progress + '/3 · ' + progress.goal
        : item.goal;
      let tip = slot === 'board' ? FieldPrint.lengthCM(id, selected) + ' cm · Drag to rotate or flip' : 'Drag the rider to turn';
      if (bonus) tip = '';
      if (!item.open) tip = objective;
      if (!item.open && slot === 'board' && selected < 4) {
        const badges = best.medals[id] || [];
        const next = ['Rush', 'Skyline', Ride.signatures[id], 'Race win', 'Gold'].find(b => !badges.includes(b));
        tip += ' · ' + badges.length + ' earned' + (next ? ' · Try ' + next : '');
      }
      $('goalText').textContent = slot === 'variation' ? item.move : tip;
      $('pilotStatus').textContent = open ? profile.style + ' · ' + profile.perk : hint;
      $('pilotStatus').classList.toggle('locked', !open);
      renderGearStats($('lockerStats'), id, demo);
      for (const [i, button] of [...gallery.children].entries()) {
        const status = !open || !items[i].open ? 'Locked' : items[i].superMove ? 'Super' : i === worn[slot] ? 'Equipped' : 'Owned';
        button.setAttribute('aria-pressed', selected === i);
        button.querySelector('small').textContent = status === 'Equipped' || status === 'Super' ? status : '';
        button.classList.toggle('locked', status === 'Locked');
        button.dataset.equipped = status === 'Equipped';
        const badge=gearBonus(id,slot,i);
        button.setAttribute('aria-label', items[i].name + ' · ' + status + (badge ? ' · ' + badge : '') +
          (!open ? ' · ' + hint : !items[i].open ? ' · ' + items[i].goal : ''));
      }
      stage.style.setProperty('--tint', demo.color);
      stage.style.setProperty('--neon', profile.deck);
      if (slot === 'board') {
        inspector ??= Showcase.turntable($('inspectDeck'), false, best);
        inspector.set(id, demo);
        $('inspectDeck').setAttribute('aria-label', item.name + ' · Drag to rotate');
      } else if (slot === 'variation') {
        film ??= Showcase.film($('lockerFilm'), best);
        film.select(id, demo, best.course, best.light === 'night', !!item.superMove);
        film.restart();
        $('lockerFilm').setAttribute('aria-label', profile.name + ' · ' + item.name);
      } else {
        stand ??= Locker.preview($('model'), best);
        stand.start(id, demo, slot === 'boots');
        $('model').setAttribute('aria-label', profile.name + ' · ' + item.name + ' · Drag to turn');
      }
    }
    function populate() {
      const id = inspecting, r = Roster.get(id);
      markRiders($('riderPick'), id);
      $('studioName').textContent = r.name;
      $('studioRole').textContent = r.role;
      $('studioRole').title = r.bio || r.role;
      stage.dataset.slot = gallery.dataset.slot = slot;
      for (const tab of tabs.children) tab.setAttribute('aria-pressed', tab.dataset.slot === slot);
      $('lockerFilm').hidden = slot !== 'variation';
      $('model').hidden = slot !== 'coat' && slot !== 'boots';
      boardDisplay.hidden = slot !== 'board';
      items = slot === 'board' ? Locker.catalogue(id, best) :
        slot === 'boots' ? Locker.boots : slot === 'coat' ? Locker.jackets(id, best) : [0,1].map(value => {
          const move = Roster.moveFor(id, value);
          return { name: move.signature, move: move.move, open: true, value };
        });
      if (slot === 'variation') items.push({ ...r.superMove, superMove: true, open: true, value: 2 });
      gallery.replaceChildren();
      for (const item of items) {
        const b = node('button');
        b.type = 'button';
        b.onclick = () => {
          selected = item.value;
          compare();
        };
        if (slot === 'variation') {
          if (item.superMove) b.classList.add('ultimate');
          b.append(Plates.moveBadge(id,item.value));
        } else {
          const art = Locker.thumbnail(document, id, slot, item.value);
          art.setAttribute('aria-hidden', 'true');
          b.append(art);
        }
        b.append(node('b', item.name), node('small'));
        const badge = gearBonus(id,slot,item.value);
        if (badge) b.append(node('em',badge));
        gallery.append(b);
      }
      compare();
    }
    for (const button of tabs.children) button.onclick = () => {
      slot = button.dataset.slot;
      selected = gearFor(inspecting)[slot];
      populate();
    };
    picker($('riderPick'), id => {
      inspecting = id;
      selected = gearFor(id)[slot];
      if (access(id).open) {
        best.rider = id;
        store();
      }
      populate();
    });
    populate();
    tabs.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  }

  function online(message = '') {
    scene = 'online';
    $('netStatus').textContent = '';
    menuReturn = menu;
    dialog('Online race', 'Private · 2–6 riders', $('joinPanel').content.cloneNode(true), [
      ['Create private room', () => enter('create')],
      ['Back', menu]
    ]);
    $('venue').textContent = mountainName();
    const local = location.protocol === 'file:';
    $('roomHint').textContent = local
      ? 'Private rooms need a server. Use npm start and open http://localhost:8000.'
      : message || 'Race at 100% speed. Online runs do not affect solo records.';
    menuActions[0].disabled = $('enterRoom').querySelector('button').disabled = local;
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
        canRide: course => Ride.available(course, best),
        onLobby: lobby,
        onStart: (rider, info) => {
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
      const { coat, boots, board, variation } = outfit();
      network.enter(action, {
        code,
        rider: best.rider,
        coat,
        boots,
        board,
        variation,
        course: best.course,
        night: best.light === 'night'
      });
    };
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
      dialog(
        'Race room',
        Ride.courses[info.course].name + ' · ' + Ride.lighting(info.course, info.night),
        panel,
        [
          [
            'Start race',
            () => {
              if (network) {
                network.begin();
                menuActions[0].disabled = true;
              }
            }
          ],
          ['Leave', menu]
        ]
      );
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
    const startButton = menuActions[0];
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
    const score = (p) => p.done || (p.out ? Infinity : 1e6 - p.z);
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
          Roster.get(p.rider).name +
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
    }
    const sorted = playerRows(info, true);
    const final = sorted.every((p) => p.done || p.out);
    const place=sorted.findIndex(p=>p.id===info.me && p.done);
    $('heading').textContent=final && sorted[0]?.done
      ? 'P'+sorted[0].id+' '+Roster.get(sorted[0].rider).name+' wins'
      : 'Across the line';
    const hint = final ? (place<0 ? 'Final standings' : labels[place]+' place · Final standings') : 'Waiting for finish times…';
    if ($('roomHint').textContent !== hint) $('roomHint').textContent = hint;
    const finishers = sorted.filter(p=>p.done);
    if (final && finishers.length > 0 && !$('details').querySelector('.ceremony')) {
      const winners = finishers.slice(0,3).map(p=>({
        rider:p.rider, gear:Locker.remoteKit(p), name:'P'+p.id+' '+Roster.get(p.rider).name, me:p.id===info.me
      }));
      $('details').prepend(Podium.create(winners,best.reduced,false,classicStage()));
      // Final rankings can change while another client reports its time.
      booth.call(place === 0 ? 'win' : 'finish');
      cheerPodium(place === 0);
    }
  }
  window.addEventListener('pagehide', () => network?.close());

  function pauseToggle() {
    if (scene==='tourLoad') { loadingTicket++; return chapter(); }
    if (scene==='story' || scene==='worldTour' || (scene==='result' && state?.chapter)) return menuReturn();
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
  $('race').onclick = openStory;
  $('cup').onclick = cup;
  $('challenges').onclick = challenges;
  $('style').onclick = () => start('style');
  $('bigAir').onclick = () => start('style', false, null, 'flight');
  $('help').onclick = help;
  $('settings').onclick = settings;
  $('mountains').onclick = mountains;
  $('locker').onclick = () => locker();
  $('filmToggle').onclick = () => {
    pausedFilm = !pausedFilm;
    playLabel();
  };
  $('watchMove').onclick = () => locker(best.rider, true);
  $('online').onclick = () => online();
  picker($('homeRiders'), (id, button) => {
    if (!access(id).open) return locker(id, true);
    best.rider = id;
    pausedFilm = false;
    reel.restart();
    if (!best.reduced)
      button.animate?.(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(-6px)' }, { transform: 'translateY(0)' }],
        { duration: 245 }
      );
    store();
    setupAudio();
    fx('tick');
  });
  function clearInput() {
    keys.clear();
    steering.clear();
    fingers.clear();
    chord = false;
    boostAt = 0;
    taps.clear();
    inputClock.clear();
    for (const b of document.querySelectorAll('#touch button.active')) b.classList.remove('active');
  }
  window.addEventListener('blur', () => {
    clearInput();
    if (scene === 'ride' || scene === 'count') showPause();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      if ((scene==='ride' && state?.online) || preview) syncAudio();
      return;
    }
    clearInput();
    radio.stop(true);
    riderMic.pause();
    ovation.pause();
    booth.stop();
    if (scene === 'ride' || scene === 'count') showPause();
  });
  window.addEventListener('resize', () => {
    if (steering.axis != null) {
      steering.clear();
      inputClock.steer(null, performance.now(), true);
      highlightEdge();
    }
    if (state) {
      render.resize?.();
      render(state);
    }
  });

  function browseMountain(direction) {
    if (scene !== 'mountains') return false;
    const target = $('details').querySelector('.atlas');
    if (!target) return false;
    target.dispatchEvent(new CustomEvent('browse', { detail: direction }));
    return true;
  }

  function focusables() {
    return Array.from(
      document.querySelectorAll(
        $('overlay').hidden ? '#menu button' : '#dialog button,#dialog select,#dialog input,#dialog summary'
      )
    ).filter((el) => !el.disabled && el.getAttribute('aria-hidden')!=='true' && el.getClientRects().length);
  }
  function moveFocus(dx, dy) {
    if (scene==='story') {
      if(dx) return carouselShift(dx);
      const options=[...$('dialog').querySelectorAll('#actions button')]
        .filter(b=>!b.disabled);
      const index=options.indexOf(document.activeElement);
      options[(index+dy+options.length)%options.length].focus();
      return;
    }
    if (scene !== 'menu' && scene !== 'locker' && scene !== 'worldTour') return cycle(dx || dy);
    const buttons = focusables();
    const current = buttons.indexOf(document.activeElement);
    const boxes = buttons.map(button => button.getBoundingClientRect());
    buttons[RidePad.neighbor(boxes, current, dx, dy)]?.focus();
  }
  function cycle(dir) {
    const buttons = focusables();
    let i = buttons.indexOf(document.activeElement);
    if (i < 0) i = dir > 0 ? -1 : 0;
    buttons[(i + dir + buttons.length) % buttons.length].focus();
  }

  function confirmAction() {
    if (scene === 'mountains' && document.activeElement.matches('.postcards button')) {
      $('actions').lastElementChild.click();
      return;
    }
    if (
      document.activeElement instanceof HTMLButtonElement ||
      document.activeElement instanceof HTMLAnchorElement ||
      document.activeElement.matches('summary,input[type=checkbox]')
    )
      document.activeElement.click();
    else if (scene === 'menu') openStory();
    else if (!$('overlay').hidden) $('actions').lastElementChild.click();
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
    if ((k === 'ArrowLeft' || k === 'ArrowRight') && browseMountain(k === 'ArrowLeft' ? -1 : 1)) {
      e.preventDefault();
      return;
    }
    if (k === 'Tab' && !$('overlay').hidden) {
      e.preventDefault();
      cycle(e.shiftKey ? -1 : 1);
      return;
    }
    if (document.activeElement.matches('#code,.ghostLink') && k !== 'Escape') return;
    if (scene === 'settings' && k !== 'Escape' && k !== 'KeyP') return;
    // Leave Enter to the native link without triggering the race shortcut.
    if (scene === 'menu' && document.activeElement.matches('.edition a')) {
      if (k === 'Enter' || k === 'NumpadEnter') return;
      if (k === 'Space') {
        e.preventDefault();
        if (!e.repeat) document.activeElement.click();
        return;
      }
    }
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
    if ((k === 'Enter' || k === 'NumpadEnter') && gridPose?.flyover && scene === 'count' &&
        !document.activeElement.matches('#tools button')) return skipFlyover();
    if (
      (k === 'Enter' || k === 'NumpadEnter') &&
      scene === 'ride' &&
      (e.shiftKey || !document.activeElement.matches('#tools button'))
    ) {
      e.preventDefault();
      inputClock.feed('Signature', true, e.timeStamp);
      inputClock.feed('Signature', false, e.timeStamp);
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
    else if (k === 'KeyR' && state && !finishShot && ['count', 'ride', 'result', 'pause'].includes(scene)) restart();
    else if (scene === 'ride' || scene === 'count') {
      const key = resolve(k);
      if (key) {
        if (!keys.press(k, key)) return;
        if (key === 'ShiftLeft' && state.stylePower === 100 && e.shiftKey && !state.air) boostAt = performance.now() + 130;
        if (key !== 'ShiftLeft') inputClock.feed(key, true, e.timeStamp);
        else if (scene === 'ride') taps.add(key);
      }
    } else if (k === 'Enter' || k === 'Space') confirmAction();
    else if (k === 'ArrowLeft' || k === 'ArrowRight') moveFocus(k === 'ArrowLeft' ? -1 : 1, 0);
    else if (k === 'ArrowUp' || k === 'ArrowDown') moveFocus(0, k === 'ArrowUp' ? -1 : 1);
  });
  window.addEventListener('keyup', (e) => {
    // A quick jump tap can start and end between two render frames.
    const key = keys.release(e.code);
    if (!key) return;
    if (key === 'ShiftLeft') {
      if (!chord && boostAt && scene === 'ride') taps.add('ShiftLeft');
      boostAt = 0;
      chord = false;
    }
    if (key !== 'ShiftLeft' && ![...fingers.values()].includes(key))
      inputClock.feed(key, false, e.timeStamp);
  });
  const leftEdge = document.querySelector('#touch [data-key=ArrowLeft]');
  const rightEdge = document.querySelector('#touch [data-key=ArrowRight]');
  function highlightEdge() {
    leftEdge.classList.toggle('active', steering.axis < 0);
    rightEdge.classList.toggle('active', steering.axis > 0);
  }
  for (const btn of document.querySelectorAll('#touch [data-key]')) {
    const edge = btn === leftEdge || btn === rightEdge;
    btn.onpointerdown = e => {
      if (scene !== 'ride' && scene !== 'count') return;
      e.preventDefault();
      padActive = false;
      btn.setPointerCapture(e.pointerId);
      if (edge) {
        steering.start(e.pointerId, e.clientX, e.timeStamp,
          leftEdge.getBoundingClientRect(), rightEdge.getBoundingClientRect());
        highlightEdge();
      } else {
        fingers.set(e.pointerId, btn.dataset.key);
        inputClock.feed(btn.dataset.key, true, e.timeStamp);
        btn.classList.add('active');
      }
    };
    if (edge) btn.onpointermove = e => {
      if (!btn.hasPointerCapture(e.pointerId)) return;
      steering.move(e.pointerId, e.clientX, e.timeStamp);
      highlightEdge();
    };
    btn.onlostpointercapture = btn.onpointercancel = btn.onpointerup = e => {
      if (edge) {
        steering.stop(e.pointerId, e.timeStamp, e.type !== 'pointerup');
        highlightEdge();
        return;
      }
      const key = fingers.get(e.pointerId);
      if (!key) return;
      fingers.delete(e.pointerId);
      if ([...fingers.values()].includes(key)) return;
      if (!keys.has(key)) inputClock.feed(key, false, e.timeStamp);
      for (const peer of document.querySelectorAll('#touch [data-key="' + key + '"]'))
        peer.classList.remove('active');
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
    const k = Ride.empty();
    if (boostAt && performance.now() >= boostAt) boostAt = 0;
    k.boost = !chord && !boostAt && (keys.has('ShiftLeft') || taps.has('ShiftLeft'));
    const lastPad = pad;
    pad = null;
    try {
      if (document.hasFocus()) pad = RidePad.read(navigator.getGamepads?.(), lastPad);
    } catch {}
    if (!pad) {
      navHeld = '';
      padActive = suppressJump = false;
      return k;
    }
    if (pad.x || pad.y || pad.nav || pad.boost || pad.trick || pad.special || pad.butter || pad.arch) padActive = true;
    if (!pad.a) suppressJump = false;
    const riding = scene === 'ride' || scene === 'count';
    const nav = pad.nav;
    if (nav && nav !== navHeld) {
      if (nav === 'accept' && scene === 'count' && gridPose?.flyover) {
        suppressJump = true;
        skipFlyover();
      } else if (nav === 'back') pauseToggle();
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
        } else if (adjust && scene === 'mountains') {
          browseMountain(adjust);
        } else if (adjust && el.matches('select,input[type=range]')) {
          if (el.matches('select'))
            el.selectedIndex = Ride.clamp(el.selectedIndex + adjust, 0, el.options.length - 1);
          else if (adjust > 0) el.stepUp();
          else el.stepDown();
          el.dispatchEvent(new Event('input'));
        } else moveFocus(adjust, adjust ? 0 : nav === 'previous' ? -1 : 1);
      }
    }
    navHeld = nav;
    k.x = pad.x;
    k.y = pad.vertical;
    k.jump ||= pad.a && !suppressJump;
    k.grab ||= pad.trick;
    k.butter = pad.butter;
    k.arch = pad.arch;
    k.boost ||= pad.boost;
    k.special ||= pad.special;
    return k;
  }

  function switchToClassic() {
    slowDevice = true;
    graphics = null;
    graphicsForRun();
    $('status').textContent = 'Switched to classic graphics for smoother playback.';
  }
  const tickControls = Ride.empty();
  function frame(ms) {
    const elapsed = previous === undefined ? 0 : (ms - previous) / 1000;
    const dt = Math.min(0.18, elapsed);
    previous = ms;
    const activeState = state,
      activeScene = scene;
    if (finishShot && scene === 'ride') {
      rollout(ms);
      requestAnimationFrame(frame);
      return;
    }
    const k = controls();
    // A controller menu action may have created a run during this frame.
    if (state !== activeState || scene !== activeScene) {
      requestAnimationFrame(frame);
      return;
    }
    if (!document.hidden && prizeView) prizeView.draw(ms);
    if (!document.hidden && scene === 'menu') {
      reel.draw(ms, best.reduced, pausedFilm);
      if (deckVisible.matches) homeDeck.draw(ms);
    } else if (!document.hidden && scene === 'locker') lockerFrame?.(ms);
    if (scene === 'count') {
      inputClock.poll(k, ms);
      inputClock.advance(ms);
      if (graphics === 'auto' && $('world').dataset.graphics === '3D' && Run.stalled(meter, elapsed))
        switchToClassic();
      const previousBeat = Math.ceil(count);
      count = Math.max(0, state.online ? -network.elapsed() : count - Math.min(elapsed, .5));
      if (gridPose) {
        gridPose.reduced = state.reduced;
        gridPose.night = state.night;
        const axis = inputClock.read(tickControls, false).x;
        Run.stage(gridPose, count, axis, dt, Ride.courses[state.course]);
      }
      if (count <= 0) {
        if (gridPose) {
          state.x = gridPose.x;
          if (recording) recording = Ghost.begin(state);
          gridPose = null;
        }
        scene = 'ride';
        fx('start');
        if (!state.practice) booth.begin(state);
      } else if (previousBeat !== Math.ceil(count) && count <= 3) fx(count <= 1 ? 'set' : 'tick');
      paint();
    } else if (scene === 'ride') {
      const measure = best.showFPS;
      const updateStart = measure ? performance.now() : 0;
      if (!elapsed || !measure) meter.lastEnd = null;
      const budget = Run.frame(meter, elapsed, quality, graphics === 'full', state);
      if (budget !== quality) {
        quality = budget;
        render.setQuality(quality);
      } else if (
        !quality &&
        graphics === 'auto' &&
        $('world').dataset.graphics === '3D' &&
        meter.debt >= 15
      ) {
        switchToClassic();
      }
      if (best.showFPS && meter.samples && !meter.frames) {
        show('fps', meter.fps + ' FPS · ' + rendererLabel());
      }
      const rate = state.online ? 1 : Number(best.pace);
      const backlog = state.online
        ? network.elapsed() - state.time
        // Retain old debt across a second long stall, including frames
        // slightly over a second. Still bound recovery after suspension.
        : Math.min(2, accumulator + budgetStep.deferred + elapsed * rate);
      const { steps, phase, deferred } = Run.schedule(backlog, Ride.dt, budgetStep, meter);
      accumulator = phase;
      if (state.online) network.interpolate(steps * Ride.dt);
      const wasFull = state.stylePower === 100, wasSuper = state.superPower === 100;
      const beforeGoal = state.tour && state[state.tour.stat];
      inputClock.poll(k, ms - phase * 1000 / rate);
      if (steps) taps.clear();
      const tickStart = steps >= 4 ? performance.now() : 0;
      for (let left = steps; left && !state.finish; left--) {
        // Only the poses either side of the last complete step enter the renderer.
        if (left === 1) beforeTick = Run.capture(state, beforeTick);
        inputClock.advance(ms - ((phase + deferred + (left - 1) * Ride.dt) * 1000) / rate);
        const step = inputClock.read(tickControls, state.air);
        if (state.challenge) Challenges.input(state.challenge.log, step);
        Ride.tick(state, step);
        if (state.chapter) WorldTour.observe(state,Ride.length);
        if (recording) Ghost.record(recording, state);
      }
      if (steps >= 4 && !state.finish) Run.tickCost(meter, steps, performance.now() - tickStart);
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
      if (!wasSuper && state.superPower === 100) {
        fx('ready');
        $('status').textContent = Roster.get(state.rider).superMove.name + ' ready. Use Special at a pink ramp lip. Allow 2.24 seconds of air.';
      } else if (!wasFull && state.stylePower === 100) {
        fx('ready');
        $('status').textContent =
          state.notice +
          ' · ' +
          Roster.moveFor(state.rider, state.gear?.variation).signature +
          ' ready. Press Return, Special or right bumper. Or link different combos for a super.';
      }
      const lastSolo = mix.solo;
      Soundscape.mix(state, booth.active(), mix, Ride.shade(state.z,state.x));
      // Don't resume the end of a line after a long pause in the air.
      if (mix.solo === 1 && lastSolo < 1) booth.stop();
      if (!best.mute) {
        const fxLevel = best.effects * 0.01 * (riderMic.paused ? 1 : .63);
        const goal = mix.music * best.musicLevel * .01 * scoreDuck(mix) * (riderMic.paused ? 1 : .31);
        radio.level(goal,booth.active() || !riderMic.paused);
        const air = Math.min(1, mix.air * fxLevel);
        airBed.volume += (air - airBed.volume) * Math.min(1, dt * 12);
        crowd.volume = fxLevel * (riderMic.paused ? .27 : .09) * mix.effects;
        booth.level(mix.effects);
        if (ctx) {
          const now = ctx.currentTime;
          if (lowCut) glide(lowCut.frequency, mix.bass, now, .048);
          if (presence) {
            const speech=booth.active() || !riderMic.paused;
            glide(presence.gain, speech ? -2.6 : 0, now, speech ? .025 : .16);
          }
          if (musicFilter) glide(musicFilter.frequency, mix.cutoff, now, 0.06);
          glide(effectsBus.gain, mix.effects, now, 0.012);
          glide(railTone.frequency, mix.railHz, now, 0.038);
          slopes?.update(state, fxLevel * (booth.active() ? .74 : 1));
          const synth = slopes?.ready() ? .18 : 1;
          glide(railGain.gain, state.rail ? fxLevel * .21 * synth : 0, now, 0.027);
          glide(windGain.gain, mix.edge * fxLevel * synth * (state.air ? .36 : .78), now, 0.035);
          glide(filter.frequency, mix.brightness, now, 0.046);
        }
      }
      if (best.announcer && state.events.includes('iceRank')) {
        riderMic.pause();
        voiceUntil = -10;
        booth.rank(state);
      } else if (!state.practice) booth.observe(state, mix.voice && !state.signature && riderMic.paused &&
        state.time > voiceUntil && !state.events.includes('superLand') && !state.events.includes('apex'));
      for (const event of state.events) fx(event, !wasSuper && state.superPower === 100);
      state.events.length = 0;
      const drawStart = measure ? performance.now() : 0;
      paint();
      if (measure) {
        // Wall time on the JS thread including any synchronous graphics waits.
        // The display interval remains the source of adaptive quality decisions.
        Run.work(meter, drawStart - updateStart, performance.now() - drawStart, updateStart);
      }
      if (state.finish) {
        if (Run.signal(state, count) === 'Finish' && !state.reduced) {
          say('');
          booth.stop();
          slopes?.stop();
          finishShot = { start: ms, pose: { ...state, boost: false, rush: 0, surge: 0 } };
        } else finish();
      }
    }
    requestAnimationFrame(frame);
  }
  store();
  syncAudio();
  $('startNotice').remove();
  openInvitation();
  welcomeHome();
  window.addEventListener('hashchange', openInvitation);
  requestAnimationFrame(frame);
})();
