'use strict';
function commentary(prefs, caption) {
  const lines = {
    cupChamp: "Peak Cup champion!",
    kaiTail: "Kai’s right behind you!",
    catchKai: "You just passed Kai!",
    sweep: "All nine stars! You own this ridge!",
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
    icy: 'Icy!',
    frosty: 'Frosty!',
    peak: "That’s PEAK!",
    dunes: "Saffron Rift. Surf those dunes!",
    worm: "Cosmo! The man just did the worm at altitude!",
    disco: "That was a dance floor a second ago!",
    arch: "Heels to the sky! Now bring it home!",
    string: "Three in a row! Save some snow for us!",
    crown: "Super ready. Find a big ramp!",
    thread: "Ooh! That jacket just lost a zipper!",
    scrub: "You’re up. Get back in it!",
    grind: "Did you hear that rail sing?",
    swing: "From the back of the pack to the front!",
    first: "We have a new leader! Don't look back!",
    payoff: "Oh, that landing! Clip it. Send it to the lodge!",
    light: "The whole valley saw that one!",
    stolen: "Right at the line! Are you kidding me?",
    recordnew: "New personal best! Now chase your own shadow!",
    ridge: "Kestrel Ridge. Take the high line!",
    canyon: "Ember Canyon. Ride those walls!",
    city: "Prism Heights. Watch for the rails.",
    storm: "Whiteout Pass. Follow the flags!",
    lights: "Talgar Lights. Almaty’s all yours.",
    high: "Everest Icefall. Commit to the jump.",
    ahead: "Halfway. You’ve got the lead!",
    chase: "Halfway. Reel them in!",
    freestyle: "Halfway. Build that combo!",
    wall: "That landing just made the highlight reel!",
    crowded: "Finish in sight. Make it count!",
    upset: "They've been waiting for a champion. Here you are!",
    finishLine: "Back at the lodge. They're already playing your run!",
    again: "The crew wants a replay. Back to the summit!",
    start: 'Riders, drop in!',
    pass: 'Oh, what a pass!',
    tail: "Right on your tail!",
    air: 'Look at that air!',
    clean: 'Clean as a whistle!',
    rail: 'That rail’s all yours!',
    rush: 'Here comes the rush!',
    bail: 'Oh, that’s gonna sting!',
    signature: 'That’s a signature move!',
    stretch: "One last chance to score!",
    win: 'First across the line!',
    finish: 'That’s a wrap!',
    ring: 'Double points!',
    record: 'A new personal best!',
    crowd: 'And the crowd goes wild!',
    talgar: "Almaty after dark. Drop in!",
    timber: "Kestrel. Cut through the trees!",
    ember: "Ember. Last run before dark!",
    prism: "Prism. Link those rails!",
    whiteout: "Whiteout. Set your edge early!",
    tight: 'Ooh, that was close!',
    gap: 'Cleared it with room to spare.',
    smooth: 'Right back on edge.',
    surge: "Signature ready!",
    secret: 'Oh, you found the back way!',
    linked: 'Rail to air. So smooth.',
    rival: 'Side by side into the turn.',
    last: "Final stretch. Tuck in!",
    chain: 'Still going. That’s three!',
    signature2: 'Now that’s how you land it.',
    lead: 'And we’ve got a new leader!'
  };
  // Offline calibration in milliseconds [safe seek, speech length, gain].
  // Each take keeps enough preroll for the attack, including after MP3 seek.
  const timing = {
    cupChamp: [12, 2126, 0.9],
    kaiTail: [12, 2139, 0.9],
    catchKai: [12, 2141, 0.9],
    sweep: [12, 2191, 0.9],
    cosmoMove: [12, 2204, 0.9],
    zenMove: [12, 1976, 0.9],
    riffMove: [12, 2248, 0.9],
    vesperMove: [12, 2137, 0.9],
    rookMove: [12, 2121, 0.9],
    mikaMove: [12, 2169, 0.9],
    jettMove: [12, 2059, 0.9],
    novaMove: [12, 1856, 0.9],
    missQual: [12, 2090, 0.9],
    missJam: [12, 2124, 0.9],
    duelLoss: [12, 2110, 0.9],
    duelClear: [12, 2120, 0.9],
    jamClear: [12, 1945, 0.9],
    qualified: [12, 2089, 0.9],
    duel: [12, 2222, 0.9],
    jam: [12, 2159, 0.9],
    qualifier: [12, 2180, 0.9],
    again: [154, 3426, 0.93],
    ahead: [12, 1671, 0.94],
    air: [180, 1786, 1.18],
    arch: [104, 3020, 0.8],
    bail: [240, 1752, 1.18],
    canyon: [12, 1914, 0.94],
    chain: [130, 2036, 1.12],
    chase: [12, 1623, 0.94],
    city: [12, 2031, 0.94],
    clean: [156, 1798, 1.18],
    crowd: [178, 1762, 1.18],
    crowded: [12, 1655, 0.94],
    crown: [12, 1857, 0.94],
    disco: [140, 2850, 0.85],
    dunes: [12, 1987, 0.94],
    ember: [12, 1907, 0.94],
    finish: [216, 1810, 1.18],
    finishLine: [158, 3332, 0.8],
    first: [162, 2808, 0.82],
    freestyle: [12, 1783, 0.94],
    frosty: [52, 2130, 0.93],
    gap: [148, 2074, 1.18],
    grind: [120, 2864, 0.85],
    high: [12, 1955, 0.94],
    icy: [12, 2054, 0.88],
    last: [12, 1654, 0.94],
    lead: [136, 1968, 1.18],
    light: [116, 2832, 0.81],
    lights: [12, 2160, 0.94],
    linked: [24, 2196, 1.18],
    pass: [204, 1730, 1.18],
    payoff: [140, 2898, 0.81],
    peak: [0, 1708, 0.91],
    prism: [12, 1654, 0.94],
    rail: [182, 1840, 1.17],
    record: [166, 1824, 1.18],
    recordnew: [96, 2844, 0.83],
    ridge: [12, 2005, 0.94],
    ring: [294, 1624, 1.02],
    rival: [42, 2190, 1.18],
    rush: [138, 1888, 1.18],
    scrub: [12, 1621, 0.94],
    secret: [192, 2020, 1.18],
    signature: [192, 1792, 1.18],
    signature2: [122, 1970, 1.18],
    smooth: [130, 2038, 1.18],
    start: [110, 1784, 1.13],
    stolen: [132, 2814, 0.84],
    storm: [12, 1906, 0.94],
    stretch: [12, 1890, 0.94],
    string: [158, 2920, 0.78],
    surge: [12, 1113, 0.94],
    swing: [220, 2808, 0.76],
    tail: [12, 1153, 0.94],
    talgar: [12, 1838, 0.94],
    thread: [164, 2900, 0.86],
    tight: [92, 2076, 1.18],
    timber: [12, 1680, 0.94],
    upset: [174, 3306, 0.88],
    wall: [188, 3320, 0.89],
    whiteout: [12, 1692, 0.94],
    win: [188, 1792, 1.18],
    worm: [162, 2920, 0.85]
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
  let half = false, highlight = -1, highlightKey = '', lastLead = -1, worst = 1;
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
  function chapterResult(result) {
    if (result.after.stars === 9 && result.before.stars < 9) return call('sweep');
    call(storyCalls(result)[result.stars ? 1 : 2]);
  }
  const ranks = ['', 'icy', 'frosty', 'peak'];
  const voices = new Map(), decoded = new Map(), loading = new Set();
  // Refresh replaced calls and their captions together on returning clients.
  // Local copies need plain paths for the media element.
  const edition = typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? '?v=41' : '';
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
  let mic = host;
  let previous, activeKey, take = 0, speaking = false;
  function watch(audio) {
    audio.onplaying = () => { if (mic === audio && !current && !audio.paused) speaking = true; };
    audio.onpause = audio.onerror = audio.onended = () => { if (mic === audio && !current && (audio.paused || audio.ended || audio.error)) speaking = false; };
    return audio;
  }
  watch(host);
  let last = -10,
    timer;
  const heard = new Set();
  function stop() {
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
  }
  function level(factor = 1) {
    const target = Math.max(0,Math.min(1,prefs.voiceLevel*.0084*factor*(timing[activeKey]?.[2] ?? 1)));
    if (!current) mic.volume = target;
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
      if (current?.source === source) current = null;
    };
    source.start(context.currentTime,offset);
  }
  function call(key, preview = false) {
    if (!prefs.announcer || !lines[key]) return;
    activeKey = key;
    if (!preview) heard.add(key);
    stop();
    const [lead, duration] = timing[key];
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
      mic.play().catch(() => {});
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
    if (pass && s.place === 1) lastLead = progress;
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
    call,
    preview: course => call(summit[course], true),
    stop,
    observe,
    rank,
    warmRanks,
    chapterResult,
    level,
    riderTiming: key => riderTiming[key],
    active: () => current ? current.goal > 0 : speaking && !mic.paused && mic.volume > 0,
    finish(won, record) {
      if (won && lastLead >= .94) return call('stolen');
      if (record && !won && take % 2) return call('recordnew');
      call(won ? half || take % 2 ? 'upset' : 'win' : record ? 'record' :
        heard.has('wall') || heard.has('crowded') ? 'finishLine' : take % 2 ? 'again' : 'finish');
    },
    begin(s) {
      worst = s.place || 1;
      lastLead = -1;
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
