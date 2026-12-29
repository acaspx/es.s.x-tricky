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
    crowd: 'And the crowd goes wild!'
  };
  const mic = new Audio();
  let last = -10,
    lastPlace = 1,
    timer;
  const heard = new Set();
  function stop() {
    clearTimeout(timer);
    mic.pause();
    caption.textContent = '';
  }
  function level(factor = 1) {
    mic.volume = Math.min(1, Math.max(0, prefs.voiceLevel * 0.01 * factor));
  }
  function call(key) {
    if (!prefs.announcer || !lines[key]) return;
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
  function observe(s, allow = true) {
    const pass = lastPlace > s.place;
    lastPlace = s.place;
    if (!allow || s.finish || !prefs.announcer || s.time - last < 7.5 || !mic.paused) return;
    const options = [
      ['stretch', s.z > 1475 && s.z < 1580],
      ['signature', s.events.includes('signature') && s.events.includes('bank') && s.specials],
      ['rush', s.events.includes('rush')],
      ['bail', s.events.includes('bail')],
      ['ring', s.events.includes('ring')],
      ['pass', pass],
      ['rail', s.rail && s.railTime > 0.25],
      ['crowd', s.chain >= 4 && s.events.includes('bank')],
      ['air', s.h > 6 && s.air],
      ['clean', s.events.includes('bank') && !s.stale],
      ['tail', s.rivals.some((a) => a.z < s.z && s.z - a.z < 4)]
    ];
    const event = options.find(([key, trigger]) => trigger && !heard.has(key));
    if (event) {
      call(event[0]);
      last = s.time;
    }
  }
  return {
    call,
    stop,
    observe,
    level,
    active: () => !mic.paused && mic.volume > 0,
    begin() {
      heard.clear();
      last = 0;
      lastPlace = 1;
      call('start');
    }
  };
}
