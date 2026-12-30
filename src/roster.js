// IDs are part of challenge replay headers. Keep this list append-only.
'use strict';
const Roster = (() => {
  const riders = [
    {
      id: 'nova',
      boardName: 'Starbow',
      name: 'Nova',
      role: 'Freestyle',
      signature: 'Comet Kick',
      rotation: '360°',
      move: 'Kicks the board into a barrel roll beneath a star jump.',
      stats: { boost: 6, turn: 7, air: 9 },
      color: '#fe007f',
      trim: '#930259',
      deck: '#05efff',
      calls: ['Two turns. No brakes!', 'Watch me fly!']
    },
    {
      id: 'jett',
      boardName: 'Bassline',
      name: 'Dom',
      role: 'B-boy',
      bio: 'Dom · A hip-hop DJ who takes his footwork from the cypher to the slopes.',
      signature: 'Orbit Break',
      rotation: '720°',
      move: 'Spins the board twice overhead on one hand.',
      stats: { boost: 10, turn: 7, air: 5 },
      color: '#ff5005',
      trim: '#ab2306',
      deck: '#e1ff0b',
      calls: ['Low and fast. Stay tight.', 'Make this one count.']
    },
    {
      id: 'mika',
      boardName: 'Sakura',
      name: 'Yuna',
      role: 'Pop slalom',
      bio: 'Yuna, 25 · An illustrator chasing the perfect line on and off the snow.',
      signature: 'Catwheel',
      rotation: '360°',
      move: 'Cartwheels sideways, reaching for the snow with one hand.',
      stats: { boost: 5, turn: 10, air: 7 },
      color: '#00bfa5',
      trim: '#005b61',
      deck: '#ffcf10',
      calls: ['Thread the needle!', 'Paws off the ground!']
    },
    {
      id: 'rook',
      boardName: 'Ironclad',
      name: 'Monk',
      role: 'Big air',
      signature: 'Hammer Drop',
      rotation: '360°',
      move: 'Grabs both edges mid-flip and stomps the catch.',
      stats: { boost: 9, turn: 5, air: 8 },
      color: '#ffbb0a',
      trim: '#302335',
      deck: '#ffe095',
      calls: ['Clear the runway!', 'Going heavy!']
    },
    {
      id: 'vesper',
      boardName: 'Lunar Arc',
      name: 'Elise',
      role: 'Night couture',
      bio: 'Elise, 28 · A runway stylist with a taste for moonlit ridge lines.',
      signature: 'Eclipse',
      rotation: '360°',
      move: 'Splits into a skywalk as the board traces a vertical halo.',
      stats: { boost: 8, turn: 8, air: 6 },
      color: '#903adc',
      trim: '#451479',
      deck: '#ff48bd',
      calls: ['Follow my shadow.', 'Into the night!']
    },
    {
      id: 'riff',
      boardName: 'Razor',
      name: 'Riley',
      role: 'Park punk',
      signature: 'Power Chord',
      rotation: '360°',
      move: 'Swings the board to his chest and strums it.',
      stats: { boost: 5, turn: 8, air: 9 },
      color: '#242133',
      trim: '#ef103b',
      deck: '#ff2041',
      calls: ['Turn it up!', 'Turn it up!']
    },
    {
      id: 'zen',
      boardName: 'Marea',
      name: 'Kenneth',
      role: 'Mountain boho',
      bio: 'Kenneth Reyes · A meditation teacher from Oaxaca who reads a powder field like a wave.',
      signature: 'Still Water',
      rotation: '360°',
      move: 'Floats cross-legged as the board spins below.',
      stats: { boost: 5, turn: 9, air: 8 },
      color: '#008987',
      trim: '#ed7134',
      deck: '#ffb348',
      calls: ['Pura chill!', 'Find your flow.']
    },
    {
      id: 'cosmo',
      boardName: 'Dayglow',
      name: 'Cosmo',
      role: 'Disco funk',
      bio: 'Cosmo · A vinyl collector who spins rare funk records at the summit lodge.',
      signature: 'Vinyl Spin',
      rotation: '720°',
      move: 'Spins the deck, scratches it back and spins again.',
      stats: { boost: 7, turn: 6, air: 9 },
      color: '#ff3373',
      trim: '#5622bc',
      deck: '#bafd18',
      calls: ['Catch the groove!', 'One more run!']
    }
  ];
  // The second take has different choreography, with identical airtime,
  // catch windows and rewards. Original names remain stable badge keys.
  const variations = {
    cosmo: ['Disco Dip', 'GROOVE', 'Dips across the hips, then points skyward on the beat.'],
    zen: ['Soul Surf', '360°', 'Leans into a surf turn as the board rolls.'],
    nova: ['Solar Flare', '360°', 'Scissors her legs as the board spins flat beneath her.'],
    jett: ['Sidewinder', '720°', 'Tucks sideways and rolls the board twice.'],
    mika: ['Wild Spin', '360°', 'Swings the deck off one boot in a reverse cartwheel.'],
    rook: ['Avalanche', '360°', 'Stretches into a backflip with both arms wide.'],
    vesper: ['Moonrise', '360°', 'Sweeps the board over her opposite shoulder.'],
    riff: ['Stage Dive', '720°', 'Dives into a corked flip as the board rolls below.']
  };
  // Supers belong to the rider, independent of their selected signature.
  const supers = {
    cosmo: ['Prism Funk', 'Plants both palms and does the worm on the board.', 'One more run!'],
    zen: ['Levitation', 'Joins his palms as the board circles him twice.', 'Pura chill!'],
    nova: ['Starburst', 'Blows a kiss, then splits two kicks around a board stall.', 'I caught a star!'],
    jett: ['Mach Cut', 'Salutes, barrel rolls and snaps into a flat spin.', 'See you at the bottom!'],
    mika: ['Nine Lives', 'Cartwheels one way, stalls and wheels back.', 'Still got eight!'],
    rook: ['Fault Line', 'Tucks the deck between two flips and punches down.', 'Shake the mountain!'],
    vesper: ['Midnight Sun', 'Hangs the board overhead mid-orbit, then whips it back.', 'Lights out!'],
    riff: ['Amp Crash', 'Strums the deck, then corkscrews into the catch.', 'Turn it up!']
  };
  function moveFor(id, choice) {
    const r = get(id);
    return choice === 1 ? r.alternate : r;
  }
  const ids = riders.map((r) => r.id);
  // The final board row always reads Boost, Turn, Air. Base tens can
  // overdrive by one point. Cache each combination outside the physics loop.
  const boardStats = ['boost','turn','air'];
  function gearStat(id,slot,value) {
    return slot==='board' ? boardStats[value-6] : slot==='coat' && value===6 ? get(id).weakest : undefined;
  }
  const handling = ({ boost, turn, air }) => ({
    boost: 39.5 + (boost - 7) * .65,
    turn: 10.4 + (turn - 7) * .95,
    air: 1 + (air - 7) * .012
  });
  // A specialty rewards a particular line. Keep base handling and gear
  // independent so moving to another jacket never changes the specialty.
  const specialties = {
    cosmo: ['Backbeat', 'Extra drive from landed signatures', 'groove'],
    nova: ['Hang time', 'Long trick landings hold speed', 'flight'],
    jett: ['Holeshot', 'Extra drive from centered pads', 'pad'],
    mika: ['Snap turn', 'Carves charge sooner', 'edge'],
    rook: ['Heavy hitter', 'Extra drive from gap tricks', 'gap'],
    vesper: ['Flow state', 'Longer bursts from varied combos', 'combo'],
    riff: ['Feedback', 'Extra drive from rail transfers', 'link'],
    zen: ['Soul glide', 'Better ice grip and longer carve boosts', 'surf']
  };
  // Seconds per spin, seconds per flip, and reach duration relative to Nova.
  // Quicker flips trade off against spin speed and vice versa.
  const cadence = {
    nova: [.64, .84, 1], jett: [.565, .87, .97], mika: [.59, .815, .92],
    rook: [.68, .736, 1.04], vesper: [.628, .78, .94], riff: [.62, .805, .89],
    zen: [.653, .828, 1.08], cosmo: [.58, .856, 1.02]
  };
  const profiles = new Map(
    riders.map((r, i) => {
      const [name, moveText, line] = supers[r.id];
      const [style, perk, skill] = specialties[r.id];
      Object.assign(r, { style, perk, skill, cadence: cadence[r.id] });
      r.superMove = { name, move: moveText, line };
      r.number = String(i + 1).padStart(2, '0');
      const [signature, rotation, move] = variations[r.id];
      r.alternate = { signature, rotation, move };
      r.weakest = Object.keys(r.stats).reduce((a, b) => r.stats[a] <= r.stats[b] ? a : b);
      r.levels = Array.from({length:8},(_,i) => {
        const stats = { ...r.stats };
        if (i&1) stats[r.weakest]++;
        if (i>1) stats[boardStats[(i>>1)-1]]++;
        return { stats, tuning: handling(stats) };
      });
      r.tuning = r.levels[0].tuning;
      return [r.id, r];
    })
  );
  const get = (id) => profiles.get(id) || riders[0];
  function loadout(id, gear) {
    const board=gear?.board;
    const row=Number.isInteger(board) && board>=6 && board<=8 ? board-5 : 0;
    return get(id).levels[row*2 + Number(gear?.coat === 6)];
  }
  function champions(best) {
    // Peak saves use the bare rider ID. Side cups use suffixed keys.
    return ids.filter(id => id !== 'riff' && Number.isSafeInteger(best.titles?.[id]) && best.titles[id] > 0);
  }
  // Keep earned gear and riders across course revisions. Only compare PBs
  // and split times with other runs over the same distance.
  function forDistance(best, length) {
    if (best.distance === length) return;
    const records = { ...best.records };
    if (best.time || best.score)
      records[best.course] = { time: best.time, score: best.score, splits: best.splits };
    if (Object.keys(records).length || best.fourPeakBest || best.fivePeakBest) {
      best.archives ||= {};
      best.archives[best.distance || 1680] = { records, fourPeakBest: best.fourPeakBest, fivePeakBest: best.fivePeakBest };
    }
    Object.assign(best, { distance: length, records: {}, time: 0, score: 0, splits: [], fourPeakBest: 0, fivePeakBest: 0 });
  }
  // Reuse personal records, including runs completed before the roster update.
  function progress(id, best) {
    const attempts = [best.records, ...Object.values(best.archives || {}).map((a) => a.records)];
    const records = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
      time: best.career?.[i]?.race === true || attempts.some((r) => r?.[i]?.time > 0),
      score: Math.max(best.career?.[i]?.score || 0, ...attempts.map((r) => r?.[i]?.score || 0))
    }));
    const peaks = records.filter((r) => r?.time > 0).length;
    const classic = records.slice(0,5).filter(r=>r.time).length;
    const points = Math.max(0, ...records.map((r) => r?.score || 0));
    switch (id) {
      case 'mika':
        return { open: peaks >= 1, hint: 'Finish a Race on any mountain.' };
      case 'rook':
        return {
          open: points >= 6000,
          hint: 'Score 6,000 in one Trick Run · Best ' + points.toLocaleString('en-US')
        };
      case 'vesper':
        return { open: peaks >= 3, hint: 'Finish a Race on any three mountains · ' + Math.min(3, peaks) + ' / 3' };
      case 'zen':
        return { open: classic === 5, hint: 'Finish a Race on all five original mountains · ' + classic + ' / 5' };
      case 'riff': {
        const won = champions(best).length;
        const requirement = 'Win Peak Cup with 3 different riders · ' + Math.min(won, 3) + '/3';
        return { open: peaks >= 3 && won >= 3, hint: (peaks < 3 ? 'Unlock Elise first. ' : '') + requirement };
      }
      default:
        return { open: id === 'nova' || id === 'jett' || id === 'cosmo', hint: '' };
    }
  }
  // Course entries are data, never a patch to the active profile.
  function courseRecord(raw) {
    const time = Number.isFinite(raw?.time) && raw.time > 0 ? raw.time : 0;
    const score = Number.isSafeInteger(raw?.score) && raw.score > 0 ? raw.score : 0;
    const splits = Array.isArray(raw?.splits) && raw.splits.length <= 3 &&
      raw.splits.every((t,i,a) => Number.isFinite(t) && t > (i ? a[i-1] : 0) && t <= time)
      ? raw.splits.slice() : [];
    return { time, score, splits };
  }
  function restoreProfile(defaults, saved) {
    const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
    if (!record(saved)) return false;
    // Older profiles sometimes serialized per-course collections as
    // arrays. Copy their numeric entries before validating current maps.
    saved = { ...saved };
    for (const key of ['records', 'stamps', 'routes', 'mastered', 'discoveries', 'daily'])
      if (Array.isArray(saved[key])) saved[key] = Object.fromEntries(
        Object.entries(saved[key]).filter(([, value]) => value != null)
      );
    for (const key of Object.keys(defaults)) {
      if (!Object.hasOwn(saved, key)) continue;
      const value = saved[key];
      if (record(defaults[key]) && !record(value)) return false;
    }
    for (const key of ['routes', 'mastered', 'stamps', 'mastery']) {
      if (saved[key] && !Object.values(saved[key]).every(Array.isArray)) return false;
    }
    if (saved.pace !== undefined && !(Number(saved.pace) > 0 && Number(saved.pace) <= 2)) return false;
    if (saved.keys && !Object.values(saved.keys).every(v => typeof v === 'string')) return false;
    for (const id of ids) {
      const medals = saved.medals?.[id];
      if (medals !== undefined && !Array.isArray(medals)) return false;
      if (saved.gear?.[id] !== undefined && !record(saved.gear[id])) return false;
    }
    if (saved.archives !== undefined &&
        (!record(saved.archives) || !Object.values(saved.archives).every(record))) return false;
    Object.assign(defaults, saved);
    return true;
  }
  return { get, moveFor, ids, loadout, gearStat, champions, progress, forDistance, courseRecord, restoreProfile };
})();
if (typeof module !== 'undefined') module.exports = Roster;
