'use strict';
function commentary(prefs, caption) {
  const lines = {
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
  const openings = ['timber', 'ember', 'prism', 'whiteout', 'talgar'];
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
      (activeKey === 'tight' || activeKey === 'gap' || activeKey === 'secret' ? .82 : 1)));
  }
  function call(key) {
    if (!prefs.announcer || !lines[key]) return;
    activeKey = key;
    heard.add(key);
    stop();
    if (prefs.captions) {
      caption.textContent = lines[key];
      timer = setTimeout(() => (caption.textContent = ''), 2350);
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
    if (allow && s.time - last >= 6.5 && mic.paused) {
      const bank = s.events.includes('bank');
      if (bank && s.specials > previous.specials)
        key = take % 2 ? 'signature2' : 'signature';
      else if (s.events.includes('bail')) key = 'bail';
      else if (s.railLinks > previous.links) key = 'linked';
      else if (s.secrets > previous.secrets) key = 'secret';
      else if (s.gaps > previous.gaps && !s.down) key = 'gap';
      else if (s.events.includes('rush')) key = 'rush';
      else if (s.stylePower === 100 && previous.power < 100) key = 'surge';
      else if (pass && s.place === 1) key = 'lead';
      else if (s.skims > previous.skims) key = 'tight';
      else if (s.carves > previous.carves) key = 'smooth';
      else if (s.events.includes('ring')) key = 'ring';
      else if (bank && s.chain === 3) key = 'chain';
      else if (s.z > Ride.length - 220 && s.z < Ride.length - 140)
        key = s.mode === 'race' ? 'last' : 'stretch';
      else if (pass) key = 'pass';
      else if (s.rail && s.railTime > .25 && !heard.has('rail')) key = 'rail';
      else if (s.h > 6 && s.air && !heard.has('air')) key = 'air';
      else if (bank && s.chain >= 4) key = 'crowd';
      else if (bank && s.salute > .65) key = 'clean';
      else if (s.rivals.some(a => !a.done && Math.abs(a.z - s.z) < 1.6 &&
        Math.abs(a.x - s.x) < 3 && Math.abs(s.lean) > .4)) key = 'rival';
      else if (s.rivals.some(a => a.z < s.z && s.z - a.z < 4)) key = 'tail';
    }
    snapshot(s);
    if (key && !heard.has(key)) {
      call(key);
      last = s.time;
    }
  }
  return {
    call,
    stop,
    observe,
    level,
    active: () => speaking && !mic.paused && mic.volume > 0,
    begin(s) {
      previous = {};
      snapshot(s);
      heard.clear();
      last = 0;
      call((take++ % 3 === 2 ? 'start' : openings[s.course]) || 'start');
    }
  };
}
