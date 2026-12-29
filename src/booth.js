'use strict';
function commentary(prefs, caption) {
  const lines = {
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
  const openings = ['timber', 'ember', 'prism', 'whiteout', 'talgar', 'high', 'dunes'];
  const summit = ['ridge','canyon','city','storm','lights','high','dunes'];
  let half = false, highlight = -1, highlightKey = '', lastLead = -1, worst = 1;
  const mic = new Audio();
  let previous, activeKey, take = 0, speaking = false;
  mic.onplaying = () => { speaking = true; };
  mic.onpause = mic.onerror = mic.onended = () => { speaking = false; };
  let last = -10,
    timer;
  const heard = new Set();
  function stop() {
    speaking = false;
    clearTimeout(timer);
    mic.pause();
    caption.textContent = '';
  }
  function level(factor = 1) {
    mic.volume = Math.min(1, Math.max(0, prefs.voiceLevel * .0084 * factor *
      (activeKey === 'tight' || activeKey === 'thread' || activeKey === 'gap' || activeKey === 'secret' ? .82 : 1)));
  }
  function call(key, preview = false) {
    if (!prefs.announcer || !lines[key]) return;
    activeKey = key;
    if (!preview) heard.add(key);
    stop();
    if (prefs.captions) {
      caption.textContent = lines[key];
      timer = setTimeout(() => (caption.textContent = ''), lines[key].length > 32 ? 3750 : 2350);
    }
    if (!prefs.mute && prefs.voiceLevel) {
      level();
      mic.src = 'assets/booth/' + key + '.mp3';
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
    if (allow && s.time - last >= 6.5 && mic.paused) {
      if (highlight >= 0) {
        key = highlightKey;
        highlight = -1;
      } else if (disco) key = 'disco';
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
      else if (s.events.includes('bail') && !heard.has('bail')) key = 'bail';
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
    level,
    active: () => speaking && !mic.paused && mic.volume > 0,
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
