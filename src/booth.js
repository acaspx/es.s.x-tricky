'use strict';
function commentary(prefs, caption, activity = () => {}) {
  const lines = {
    cupChamp: "Peak Cup champion!",
    kaiTail: "Kai’s right behind you!",
    catchKai: "You just passed Kai!",
    sweep: "Nine stars! You own the ridge!",
    cosmoMove: "Cosmo with the Vinyl Spin!",
    zenMove: "Kenneth! Still Water!",
    riffMove: "Riley hits the Power Chord!",
    vesperMove: "Elise! Eclipse!",
    rookMove: "Monk drops the hammer!",
    mikaMove: "Yuna with the Catwheel!",
    jettMove: "Orbit Break from Dom!",
    novaMove: "Nova! Comet Kick!",
    missQual: "Try the low gates for speed.",
    missJam: "Go for a longer combo.",
    duelLoss: "Kai takes this one!",
    duelClear: "You took down Kai!",
    jamClear: "You’re in! Kai’s up next!",
    qualified: "You’re through to Skyline Jam!",
    duel: "Just you and Kai. Take the lead!",
    jam: "Eighteen thousand to qualify!",
    qualifier: "Kestrel Ridge! Top three move on!",
    icy: "Icy!",
    frosty: "Frosty!",
    peak: "That’s PEAK!",
    dunes: "Saffron Rift. Surf those dunes!",
    worm: "Cosmo! The worm, midair!",
    disco: "Disco on the mountain!",
    arch: "Heels up. Bring it home!",
    string: "Three in a row. Keep it alive!",
    crown: "Super ready. Find a big ramp!",
    thread: "You slipped right through!",
    scrub: "Back up. You’ve got this!",
    grind: "Hear that rail sing?",
    swing: "From the back to the front!",
    first: "You’re out front. Own it!",
    payoff: "Stick it like that again!",
    light: "They saw that from the valley!",
    stolen: "You stole it at the line!",
    recordnew: "New personal best. Can you top it?",
    ridge: "Kestrel Ridge. Take the high line!",
    canyon: "Ember Canyon. Ride those walls!",
    city: "Prism Heights. Watch for the rails.",
    storm: "Whiteout Pass. Follow the flags!",
    lights: "Talgar Lights. Almaty’s all yours.",
    high: "Everest Icefall. Commit to the jump.",
    ahead: "Halfway. You’ve got the lead!",
    chase: "Halfway. Reel them in!",
    freestyle: "Halfway. Build that combo!",
    wall: "That landing made the highlight reel!",
    crowded: "Finish in sight. Make it count!",
    upset: "That’s how you take the cup!",
    finishLine: "Across the line. What a ride!",
    again: "One more run? I dare you.",
    start: "Riders, drop in!",
    pass: "Oh, what a pass!",
    tail: "Right on your tail!",
    air: "Look at that air!",
    clean: "Clean as a whistle!",
    rail: "That rail’s all yours!",
    rush: "Here comes the rush!",
    bail: "Oh, that’s gonna sting!",
    signature: "That’s a signature move!",
    stretch: "One last chance to score!",
    win: "Congratulations on winning the race, get ready for the next Peak!",
    finish: "That’s a wrap!",
    ring: "Double points!",
    record: "A new personal best!",
    crowd: "And the crowd goes wild!",
    talgar: "Almaty after dark. Drop in!",
    timber: "Kestrel. Cut through the trees!",
    ember: "Ember. Last run before dark!",
    prism: "Prism. Link those rails!",
    whiteout: "Whiteout. Set your edge early!",
    tight: "That was close!",
    gap: "Clear it with room to spare.",
    smooth: "Right back on edge.",
    surge: "Signature ready!",
    secret: "Oh, you found the back way!",
    linked: "Rail to air. So smooth.",
    rival: "Side by side into the turn.",
    last: "Final stretch. Tuck in!",
    chain: "Still going. That’s three!",
    signature2: "Now that’s how you land it.",
    lead: "And we’ve got a new leader!",
    lobby: "Welcome to Peak Shred X!"
  };
  // The new host is mastered offline with the preroll and stereo tail
  // inside each file. The original arena calls keep their individual trims.
  const durationMs = {
    again: 2357,
    ahead: 2233,
    air: 1934,
    arch: 1970,
    bail: 2130,
    canyon: 2584,
    catchKai: 2001,
    chain: 2331,
    chase: 2182,
    city: 2599,
    clean: 2074,
    cosmoMove: 2403,
    crowd: 2244,
    crowded: 2300,
    crown: 2486,
    cupChamp: 2037,
    disco: 2218,
    duel: 2470,
    duelClear: 2001,
    duelLoss: 2032,
    dunes: 2728,
    ember: 2455,
    finish: 1620,
    finishLine: 2527,
    first: 1945,
    freestyle: 2403,
    gap: 2589,
    grind: 1950,
    high: 2635,
    jam: 2460,
    jamClear: 2218,
    jettMove: 2058,
    kaiTail: 2058,
    last: 2048,
    lead: 2290,
    light: 2574,
    lights: 2744,
    linked: 2233,
    lobby: 3139,
    mikaMove: 2120,
    missJam: 2316,
    missQual: 2367,
    novaMove: 2094,
    pass: 1831,
    payoff: 2182,
    prism: 2285,
    qualified: 2522,
    qualifier: 2728,
    rail: 2074,
    record: 1934,
    recordnew: 2744,
    ridge: 2414,
    riffMove: 2342,
    ring: 1661,
    rival: 2259,
    rookMove: 2135,
    rush: 2012,
    scrub: 2249,
    secret: 2357,
    signature: 2177,
    signature2: 2491,
    smooth: 1976,
    start: 1800,
    stolen: 2228,
    storm: 2816,
    stretch: 2280,
    string: 2414,
    surge: 1826,
    sweep: 2620,
    swing: 2249,
    tail: 1976,
    talgar: 2367,
    thread: 2342,
    tight: 2115,
    timber: 2254,
    upset: 2501,
    vesperMove: 1847,
    wall: 2898,
    whiteout: 2244,
    win: 4393,
    worm: 2264,
    zenMove: 2027
  };
  const arena = {
    icy: [12, 2054, .88],
    frosty: [52, 2130, .93],
    peak: [0, 1708, .91]
  };
  const riderTiming = {
    cosmo0: [238, 1190, 0.74],
    jett0: [48, 640, 0.74],
    jett1: [64, 978, 0.74],
    mika0: [58, 648, 0.85],
    mika1: [84, 854, 0.74],
    nova0: [78, 556, 0.74],
    nova1: [60, 1406, 0.8],
    riff0: [36, 604, 0.74],
    rook0: [6, 1714, 0.74],
    vesper0: [0, 1914, 0.82],
    vesper1: [0, 1908, 0.81],
    zen0: [74, 790, 0.74],
    zen1: [76, 1398, 0.74]
  };
  const openings = ['timber', 'ember', 'prism', 'whiteout', 'talgar', 'high', 'dunes'];
  const summit = ['ridge','canyon','city','storm','lights','high','dunes'];
  let half = false, highlight = -1, highlightKey = '', worst = 1;
  // Keep a single active voice. Warm the three short landing clips once
  // the player asks to ride, outside the render loop.
  const events = ['qualifier', 'jam', 'duel'];
  const wins = ['qualified', 'jamClear', 'duelClear'];
  const misses = ['missQual', 'missJam', 'duelLoss'];
  const rematch = story => story?.name && story.name!=='Kai';
  function storyCalls(story) {
    const i=story.index;
    if (rematch(story) && i===2) return ['start','win','finish'];
    return [events[i],rematch(story) && i===1 ? 'crowd' : wins[i],misses[i]];
  }
  function chapterResult(result, wonRace = false) {
    if (wonRace) return call('win');
    if (result.after.stars === 9 && result.before.stars < 9) return call('sweep');
    call(storyCalls(result)[result.stars ? 1 : 2]);
  }
  const ranks = ['', 'icy', 'frosty', 'peak'];
  const voices = new Map(), decoded = new Map(), loading = new Set();
  // Refresh replaced calls and their captions together on returning clients.
  // Local copies need plain paths for the media element.
  const edition = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? '?v=51' : '';
  // Arena delays are baked into the three calls. One source per shout
  // keeps the dry voice and its tail together on interrupts and mute.
  const path = key => 'assets/booth/' + key + '.mp3' +
    (edition && ranks.includes(key) ? '?v=45' : edition);
  let context, current, selected;
  // No call is queued by a download. A cache miss plays through the media
  // fallback immediately, and a late decode can only serve a future call.
  function warmRanks(ctx,course,state) {
    if (ctx?.decodeAudioData && ctx.createBufferSource && typeof fetch === 'function') {
      context = ctx;
      const keys = [...ranks.slice(1),'ring','bail','pass','smooth',openings[course],summit[course]];
      if (state) {
        if (state.mode === 'race' && !state.practice) keys.push('win');
        keys.push(state.rider+'Move', 'surge', 'crown');
        if (state.chapter) {
          const i = state.chapter.index;
          keys.push(...storyCalls(state.chapter));
          if (i === 2 && !rematch(state.chapter)) keys.push('catchKai','kaiTail');
        }
      }
      selected = new Set(keys);
      for (const key of decoded.keys()) if (!selected.has(key)) decoded.delete(key);
      for (const key of keys) {
        if (!key || loading.has(key) || decoded.has(key)) continue;
        loading.add(key);
        fetch(path(key)).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data))
          .then(buffer=>{ if (selected.has(key)) decoded.set(key,buffer); })
          .catch(()=>{}).finally(()=>loading.delete(key));
      }
    } else if (!voices.size) for (const key of ranks.slice(1)) {
      const audio = new Audio(path(key));
      audio.preload = 'auto';
      voices.set(key,audio);
    }
  }
  const host = new Audio();
  let mic = host, hostBus;
  function attach(ctx) {
    if (hostBus) return;
    context = ctx;
    hostBus = ctx.createGain();
    ctx.createMediaElementSource(host).connect(hostBus).connect(ctx.destination);
    host.volume = 1;
  }
  let previous, activeKey, take = 0, speaking = false;
  function watch(audio) {
    audio.onplaying = () => {
      if (mic === audio && !current && !audio.paused) {
        speaking = true;
        activity();
      }
    };
    audio.onpause = audio.onerror = audio.onended = () => {
      if (mic === audio && !current && (audio.paused || audio.ended || audio.error)) {
        speaking = false;
        activity();
      }
    };
    return audio;
  }
  watch(host);
  let last = -10,
    timer;
  const heard = new Set();
  function stop() {
    const wasActive = speaking || current;
    speaking = false;
    clearTimeout(timer);
    mic.pause();
    if (current) {
      const { gain, source } = current, now = context.currentTime;
      current = null;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0,now,.005);
      source.stop(now+.026);
    }
    caption.textContent = '';
    if (wasActive) activity();
  }
  function level(factor = 1) {
    const target = Math.max(0,Math.min(1,prefs.voiceLevel*.0084*factor*(arena[activeKey]?.[2] ?? 1.12)));
    if (!current && mic === host && hostBus) {
      if (hostBus.goal !== target) {
        hostBus.goal = target;
        hostBus.gain.setTargetAtTime(target,context.currentTime,.009);
      }
    } else if (!current) mic.volume = target;
    else if (target !== current.goal) {
      current.goal = target;
      current.gain.setTargetAtTime(target,context.currentTime,.009);
    }
  }
  function playDecoded(buffer, offset) {
    const source = context.createBufferSource(), bus = context.createGain();
    source.buffer = buffer;
    bus.gain.value = 0;
    source.connect(bus);
    bus.connect(context.destination);
    current = {source,gain:bus.gain};
    level();
    source.onended = () => {
      source.disconnect();
      bus.disconnect();
      if (current?.source === source) { current = null; activity(); }
    };
    source.start(context.currentTime,offset);
    activity();
  }
  // Only retry autoplay denial. A stop, another cue or a successful play
  // ends this opening, even when visibility or audio settings change later.
  let opening = 'ready';
  function welcome(remember) {
    if (opening!=='ready' || prefs.mute || !prefs.announcer || !prefs.voiceLevel) return;
    opening='trying';
    call('lobby',true,remember);
  }
  function call(key, preview = false, remember) {
    if (!prefs.announcer || !lines[key]) return;
    activeKey = key;
    if (!preview) heard.add(key);
    stop();
    const [lead, duration] = arena[key] || [0, durationMs[key]];
    if (prefs.captions) {
      caption.textContent = lines[key];
      timer = setTimeout(() => (caption.textContent = ''), Math.max(1350,duration+180));
    }
    if (!prefs.mute && prefs.voiceLevel) {
      if (context?.state === 'running' && decoded.has(key))
        return playDecoded(decoded.get(key),lead/1000);
      mic = voices.has(key) ? watch(voices.get(key)) : host;
      if (mic === host) mic.src = path(key);
      mic.currentTime = lead/1000;
      level();
      if (!remember) {
        mic.play().catch(() => {});
        return;
      }
      mic.play().then(() => {
        opening='done';
        remember();
      }, error => {
        opening=error?.name==='NotAllowedError' && activeKey==='lobby' ? 'ready' : 'done';
      });
    }
  }
  // Only call a play when it happens. A later quiet stretch must not
  // replay a pass, a landing or a near miss from the previous section.
  function snapshot(s) {
    previous.superPower = s.superPower;
    previous.arches = s.arches;
    previous.down = s.down;
    previous.specials = s.specials;
    previous.gaps = s.gaps;
    previous.skims = s.skims;
    previous.links = s.railLinks;
    previous.secrets = s.secrets;
    previous.carves = s.carves;
    previous.power = s.stylePower;
    previous.place = s.place;
  }
  let shoutAt = -10, shoutTier = 0, shoutRun;
  function rank(s) {
    if (!prefs.announcer || !s.iceStamp) return;
    if (previous) snapshot(s);
    highlight = -1;
    // Higher tiers can interrupt, but don't repeat the same shout on
    // consecutive lips. A retry gets a clean slate, including in practice.
    if (shoutRun === s && s.time-shoutAt < 5 && s.iceStamp <= shoutTier) return;
    shoutRun = s;
    shoutTier = s.iceStamp;
    last = shoutAt = s.time;
    call(ranks[shoutTier]);
  }
  function observe(s, allow = true) {
    if (!previous || s.finish) return;
    if (!prefs.announcer) return snapshot(s);
    const pass = previous.place > s.place;
    let key;
    const progress = s.z / Ride.length;
    worst = Math.max(worst, s.place);
    const bank = !s.down && !s.air && s.events.includes('bank');
    const superLanded = s.events.includes('superLand');
    const disco = bank && s.specials > previous.specials && s.rider === 'cosmo' &&
      s.gear?.variation === 1 && !heard.has('disco');
    // Give rider cheers priority. Drop a delayed response on the next jump or fall.
    if (s.down || s.air || s.time - highlight > 2.45) highlight = -1;
    const named = bank && s.specials > previous.specials && !superLanded &&
      s.gear?.variation !== 1 && lines[s.rider+'Move'] && !heard.has(s.rider+'Move');
    const duel = s.chapter?.index === 2 && !rematch(s.chapter);
    if (!s.down && !s.air && (superLanded || ((disco || named) && s.events.includes('apex')))) {
      highlight = s.time;
      highlightKey = !superLanded ? disco ? 'disco' : s.rider+'Move' :
        s.rider === 'cosmo' && !heard.has('worm') ? 'worm' : heard.has('wall') ? 'light' : 'wall';
    }
    const ready = highlight >= 0 ? s.time - highlight >= .24 : s.time - last >= 6.5;
    if (allow && ready && mic.paused && !current) {
      if (highlight >= 0) {
        key = highlightKey;
        highlight = -1;
      } else if (s.events.includes('bail') && !heard.has('bail')) key = 'bail';
      else if (duel && pass && s.place === 1 && !heard.has('catchKai')) key = 'catchKai';
      else if (disco) key = 'disco';
      else if (named) key = s.rider+'Move';
      else if (previous.superPower < 100 && s.superPower === 100 && !s.down) key = 'crown';
      else if (bank && s.arches > previous.arches && !s.down) key = 'arch';
      else if (progress >= .48 && progress < .57 && !half && !s.air && !s.down) {
        half = true;
        key = s.mode !== 'race' ? 'freestyle' : s.place === 1 ? 'ahead' : 'chase';
      }
      else if (duel && s.place === 1 && s.rivals.some(a => !a.done && a.z < s.z && s.z-a.z < 4) && !heard.has('kaiTail')) key = 'kaiTail';
      else if (progress >= .88 && progress < .945 && !s.air && !s.down && !heard.has('crowded'))
        key = 'crowded';
      else if (bank && s.specials > previous.specials)
        key = take % 2 ? 'signature2' : 'signature';
      else if (previous.down && !s.down && !s.air) key = 'scrub';
      else if (s.railLinks > previous.links && !heard.has('linked')) key = 'linked';
      else if (s.secrets > previous.secrets) key = 'secret';
      else if (s.gaps > previous.gaps && !s.down && !heard.has('gap')) key = 'gap';
      else if (s.events.includes('rush')) key = 'rush';
      else if (s.stylePower === 100 && previous.power < 100) key = 'surge';
      else if (pass && s.place === 1) key = worst >= 5 ? 'swing' : take % 2 ? 'first' : 'lead';
      else if (s.skims > previous.skims && !heard.has('tight')) key = 'tight';
      else if (s.carves > previous.carves) key = 'smooth';
      else if (s.events.includes('ring')) key = 'ring';
      else if (bank && s.chain === 3) key = take % 2 ? 'string' : 'chain';
      else if (!heard.has('crowded') && s.z > Ride.length - 220 && s.z < Ride.length - 140)
        key = s.mode === 'race' ? 'last' : 'stretch';
      else if (pass) key = 'pass';
      else if (s.rail && s.railTime > .25 && !heard.has('rail')) key = 'rail';
      else if (s.h > 6 && s.air && !heard.has('air')) key = 'air';
      else if (bank && s.chain >= 4) key = 'crowd';
      else if (bank && s.salute > .65) key = 'clean';
      else if (!heard.has('rival') && s.rivals.some(a => !a.done && Math.abs(a.z - s.z) < 1.6 &&
        Math.abs(a.x - s.x) < 3 && Math.abs(s.lean) > .4)) key = 'rival';
      else if (!heard.has('tail') && s.rivals.some(a => a.z < s.z && s.z - a.z < 4)) key = 'tail';
    }
    snapshot(s);
    if (key && !heard.has(key)) {
      call(key);
      last = s.time;
    }
  }
  return {
    attach,
    welcome,
    call,
    preview: course => call(summit[course], true),
    stop,
    observe,
    rank,
    warmRanks,
    chapterResult,
    level,
    riderTiming: key => riderTiming[key],
    winning: () => activeKey === 'win' && (!!current || !mic.paused),
    active: () => current ? current.goal > 0 : speaking && !mic.paused && (hostBus && mic === host ? hostBus.goal : mic.volume) > 0,
    finish(won, record) {
      if (won) return call('win');
      if (record && take % 2) return call('recordnew');
      call(record ? 'record' :
        heard.has('wall') || heard.has('crowded') ? 'finishLine' : take % 2 ? 'again' : 'finish');
    },
    begin(s) {
      worst = s.place || 1;
      previous = {};
      snapshot(s);
      heard.clear();
      half = false;
      highlight = -1;
      last = 0;
      const intro = take++ % 4;
      if (s.chapter) return call(storyCalls(s.chapter)[0]);
      call((intro === 3 ? 'start' : intro === 1
        ? openings[s.course] : summit[s.course]) || 'start');
    }
  };
}
