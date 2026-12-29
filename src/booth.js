'use strict';
function commentary(prefs, caption) {
  const lines = {
    icy: 'Icy!',
    frosty: 'Frosty!',
    peak: "That’s PEAK!",
    dunes: "Saffron Rift! That's sand in your bindings. Good luck!",
    worm: "Cosmo! The man just did the worm at altitude!",
    disco: "That was a dance floor a second ago!",
    arch: "Heels to the sky! Now bring it home!",
    string: "Three in a row! Save some snow for us!",
    crown: "Both bars lit! Go find a pink lip!",
    thread: "Ooh! That jacket just lost a zipper!",
    scrub: "Back on your feet. Let's steal it back!",
    grind: "Did you hear that rail sing?",
    swing: "From the back of the pack to the front!",
    first: "We have a new leader! Don't look back!",
    payoff: "Oh, that landing! Clip it. Send it to the lodge!",
    light: "The whole valley saw that one!",
    stolen: "Right at the line! Are you kidding me?",
    recordnew: "New personal best! Now chase your own shadow!",
    ridge: "Kestrel Ridge! The lift crew just bet me you can't fly.",
    canyon: "Ember Canyon. Last light, last chair. Let's beat it down!",
    city: "Prism Heights! The night shift's watching from the rooftops.",
    storm: "Whiteout Pass. We've lost the cameras. You're my eyes!",
    lights: "Talgar Lights. Almaty's tuning in for the night run.",
    high: "Everest. Even the radio gets quiet up here.",
    ahead: "Halfway! Someone tell the lodge we've got a runaway leader!",
    chase: "Halfway. They're watching the leader. Make 'em turn around!",
    freestyle: "Halfway, and the lift crew's calling for an encore!",
    wall: "That landing just made the highlight reel!",
    crowded: "See those lights? That's half the mountain waiting for you!",
    upset: "They've been waiting for a champion. Here you are!",
    finishLine: "Back at the lodge. They're already playing your run!",
    again: "The crew wants a replay. Back to the summit!",
    start: 'Riders, drop in!',
    pass: 'Oh, what a pass!',
    tail: 'They’re on your tail!',
    air: 'Look at that air!',
    clean: 'Clean as a whistle!',
    rail: 'That rail’s all yours!',
    rush: 'Here comes the rush!',
    bail: 'Oh, that’s gonna sting!',
    signature: 'That’s a signature move!',
    stretch: 'Last stretch. Go for it!',
    win: 'First across the line!',
    finish: 'That’s a wrap!',
    ring: 'Double points!',
    record: 'A new personal best!',
    crowd: 'And the crowd goes wild!',
    talgar: 'Almaty lights below. Pick your line.',
    timber: 'Watch the trees on this one.',
    ember: 'Sun’s low in the canyon. Here we go.',
    prism: 'City lights. Miles of steel.',
    whiteout: 'Storm’s coming in. Stay sharp.',
    tight: 'Ooh, that was close!',
    gap: 'Cleared it with room to spare.',
    smooth: 'Right back on edge.',
    surge: 'Full charge. Find a big one.',
    secret: 'Oh, you found the back way!',
    linked: 'Rail to air. So smooth.',
    rival: 'Side by side into the turn.',
    last: 'Last few gates. Tuck in!',
    chain: 'Still going. That’s three!',
    signature2: 'Now that’s how you land it.',
    lead: 'And we’ve got a new leader!'
  };
  // Offline calibration in milliseconds [safe seek, speech length, gain].
  // Leave 24 ms ahead of first consonants and 90 ms after the voice.
  const timing = {
    again: [154, 3426, 0.93],
    ahead: [118, 3388, 0.77],
    air: [180, 1786, 1.18],
    arch: [104, 3020, 0.8],
    bail: [240, 1752, 1.18],
    canyon: [118, 3402, 0.79],
    chain: [130, 2036, 1.12],
    chase: [58, 3524, 0.78],
    city: [10, 3506, 0.78],
    clean: [156, 1798, 1.18],
    crowd: [178, 1762, 1.18],
    crowded: [104, 3424, 0.98],
    crown: [182, 2976, 0.74],
    disco: [140, 2850, 0.85],
    dunes: [82, 2994, 0.83],
    ember: [92, 2064, 1.18],
    finish: [216, 1810, 1.18],
    finishLine: [158, 3332, 0.8],
    first: [162, 2808, 0.82],
    freestyle: [100, 3436, 0.79],
    frosty: [34, 1736, 0.89],
    gap: [148, 2074, 1.18],
    grind: [120, 2864, 0.85],
    high: [180, 3342, 0.74],
    icy: [10, 1540, 0.89],
    last: [130, 2074, 1.16],
    lead: [136, 1968, 1.18],
    light: [116, 2832, 0.81],
    lights: [110, 3434, 0.78],
    linked: [24, 2196, 1.18],
    pass: [204, 1730, 1.18],
    payoff: [140, 2898, 0.81],
    peak: [50, 2082, 0.87],
    prism: [38, 2058, 1.18],
    rail: [182, 1840, 1.17],
    record: [166, 1824, 1.18],
    recordnew: [96, 2844, 0.83],
    ridge: [92, 3410, 0.74],
    ring: [294, 1624, 1.02],
    rival: [42, 2190, 1.18],
    rush: [138, 1888, 1.18],
    scrub: [132, 2960, 0.76],
    secret: [192, 2020, 1.18],
    signature: [192, 1792, 1.18],
    signature2: [122, 1970, 1.18],
    smooth: [130, 2038, 1.18],
    start: [110, 1784, 1.13],
    stolen: [132, 2814, 0.84],
    storm: [78, 3416, 0.76],
    stretch: [120, 1806, 1.1],
    string: [158, 2920, 0.78],
    surge: [196, 2046, 1.18],
    swing: [220, 2808, 0.76],
    tail: [210, 1706, 1.17],
    talgar: [0, 2256, 1.18],
    thread: [164, 2900, 0.86],
    tight: [92, 2076, 1.18],
    timber: [130, 2060, 1.18],
    upset: [174, 3306, 0.88],
    wall: [188, 3320, 0.89],
    whiteout: [138, 2040, 1.18],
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
  const ranks = ['', 'icy', 'frosty', 'peak'];
  const voices = new Map(), decoded = new Map(), loading = new Set();
  const path = key => 'assets/booth/' + key + '.mp3';
  let context, current, selected;
  // No call is queued by a download. A cache miss plays through the media
  // fallback immediately, and a late decode can only serve a future call.
  function warmRanks(ctx,course) {
    if (ctx?.decodeAudioData && ctx.createBufferSource && typeof fetch === 'function') {
      context = ctx;
      const keys = [...ranks.slice(1),'ring','bail','pass','smooth',openings[course],summit[course]];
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
    previous.big = s.bigLandings;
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
    const bank = s.events.includes('bank');
    const superLanded = s.events.includes('superLand');
    const disco = bank && s.specials > previous.specials && s.rider === 'cosmo' &&
      s.gear?.variation === 1 && !heard.has('disco');
    // A big-air landing owns the mic until the rider finishes their shout.
    // Queue at most one short-lived response and discard it on a wipeout.
    if (s.down || s.time - highlight >= 6.5) highlight = -1;
    if (superLanded || (disco && s.events.includes('apex'))) {
      highlight = s.time;
      highlightKey = !superLanded ? 'disco' : s.rider === 'cosmo' && !heard.has('worm') ?
        'worm' : heard.has('wall') ? 'light' : 'wall';
      last = s.time - 3;
    }
    if (allow && s.time - last >= 6.5 && mic.paused && !current) {
      if (highlight >= 0) {
        key = highlightKey;
        highlight = -1;
      } else if (s.events.includes('bail') && !heard.has('bail')) key = 'bail';
      else if (disco) key = 'disco';
      else if (previous.superPower < 100 && s.superPower === 100 && !s.down) key = 'crown';
      else if (bank && s.arches > previous.arches && !s.down) key = 'arch';
      else if (progress >= .48 && progress < .57 && !half && !s.air && !s.down) {
        half = true;
        key = s.mode !== 'race' ? 'freestyle' : s.place === 1 ? 'ahead' : 'chase';
      }
      else if (progress >= .88 && progress < .945 && !s.air && !s.down && !heard.has('crowded'))
        key = 'crowded';
      else if (bank && s.specials > previous.specials)
        key = s.bigLandings > previous.big && !heard.has('payoff') ? 'payoff' : take % 2 ? 'signature2' : 'signature';
      else if (previous.down && !s.down && !s.air) key = 'scrub';
      else if (s.railLinks > previous.links && !heard.has('linked')) key = 'linked';
      else if (s.secrets > previous.secrets) key = 'secret';
      else if (s.gaps > previous.gaps && !s.down && !heard.has('gap')) key = 'gap';
      else if (s.events.includes('rush')) key = 'rush';
      else if (s.stylePower === 100 && previous.power < 100) key = 'surge';
      else if (pass && s.place === 1) key = worst >= 5 ? 'swing' : take % 2 ? 'first' : 'lead';
      else if (s.skims > previous.skims) {
        const first = take % 2 ? 'tight' : 'thread';
        key = heard.has(first) ? (first === 'tight' ? 'thread' : 'tight') : first;
      }
      else if (s.carves > previous.carves) key = 'smooth';
      else if (s.events.includes('ring')) key = 'ring';
      else if (bank && s.chain === 3) key = take % 2 ? 'string' : 'chain';
      else if (s.z > Ride.length - 220 && s.z < Ride.length - 140)
        key = s.mode === 'race' ? 'last' : 'stretch';
      else if (pass) key = 'pass';
      else if (s.rail && s.railTime > .25 && !heard.has('rail') && !heard.has('grind')) key = take % 2 ? 'grind' : 'rail';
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
      call((intro === 3 ? 'start' : intro === 1
        ? openings[s.course] : summit[s.course]) || 'start');
    }
  };
}
