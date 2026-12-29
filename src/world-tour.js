// Chapter one. Only the player's best medal per event grants XP. The rivalry
// logs every finish, even a loss, without storing a growing history of runs.
'use strict';
const WorldTour = (() => {
  const events = [
    { title: 'Open qualifier', mode: 'race', target: 'Finish in the top 3', reward: 'Northstar board',
      stars: ['Top 3', 'Top 2', 'Win'], tip: 'Take the low gates for speed. Boost out of the last bend.' },
    { title: 'Skyline jam', mode: 'style', target: 'Score 18,000 points', reward: 'Polar flare jacket',
      stars: ['18,000', '30,000', '45,000'], tip: 'Grab as you take off. Change grip in the air to build your combo.' },
    { title: 'Rival duel', mode: 'race', target: 'Beat Kai to the finish', reward: 'Goldwing board',
      stars: ['Win', 'Win by 30 m', 'Win by 75 m'], tip: 'Follow Kai to draft, then use your boost to slingshot past him.' }
  ];
  const ranks = ['Rookie', 'Amateur', 'Contender', 'Pro', 'Ridge ace'];
  const jamTargets = [18000, 30000, 45000];
  const count = n => Number.isSafeInteger(n) && n > 0 ? Math.min(n, 99999999) : 0;
  const prizes = [
    {slot:'board', value:7, name:'Northstar', color:'#4feaff', goal:'World Tour · Place top 3 in the qualifier'},
    {slot:'coat', value:9, name:'Polar flare', color:'#5affdd', trim:'#4331a4', goal:'World Tour · Earn 18,000 in Skyline jam'},
    {slot:'board', value:8, name:'Goldwing', color:'#ffd451', goal:'World Tour · Defeat Kai in the duel'}
  ];
  function restore(raw,rider='nova') {
    const data = {rider, events:[], wins:count(raw?.wins), kai:count(raw?.kai)};
    for (const i of events.keys()) {
      const row = raw?.events?.[i];
      const accessible = !i || data.events[i-1].stars > 0;
      const attempts = accessible && Number.isInteger(row?.stars) && row.stars >= 0 && row.stars <= 3 ? count(row.attempts) : 0;
      const stars = attempts ? row.stars : 0;
      const best = attempts && Number.isFinite(row.best) && row.best >= 0 ? row.best : 0;
      // Duel margins can be fractional. Jam scores stay whole.
      const last = !attempts ? 0 : i !== 1 && row.last > 0 && row.last < 1 && Number.isFinite(row.last)
        ? row.last : count(row.last);
      data.events.push({ stars, best, attempts, last,
        won:!!attempts && row.won === true, close:!!attempts && row.close === true,
        late:!!attempts && row.late === true, high:!!attempts && row.high === true });
    }
    return data;
  }
  function status(data) {
    const stars = data.events.reduce((sum,row)=>sum+row.stars,0);
    const next = data.events.findIndex(row=>!row.stars);
    const rank = stars === 9 ? 4 : next < 0 ? 3 : next;
    return {stars, xp:stars*100, rank:ranks[rank], complete:next<0, next:next<0 ? 2 : next};
  }
  function quote(data, index) {
    const row = data.events[index];
    if (row.attempts) {
      if (index === 1) return row.won
        ? 'All right, I saw that. Now try to catch me.'
        : 'Try the high line. You need room to spin.';
      if (row.close) return row.won ? 'Half a board and you take it. Run it back?' : 'That was close. Save a little boost for the line.';
      if (row.late) return row.won ? 'You got me on the last stretch. I’ll watch my back.' : 'You had me until the last stretch. One more?';
      if (row.won) return index === 2
        ? (row.high ? 'I’ll cover the high line this time. Your move.' : 'I’ll cover the low line this time. Your move.')
        : 'You beat me in the pack. Let’s see how high you can fly.';
      return index === 2 ? 'Stay on my tail through the bends. Then make your move.' : 'You’ll need those blue gates to keep up.';
    }
    if (index === 2) return data.events[0].won
      ? 'No pack to hide in this time. Just you and me.' : 'I beat you once. Think you can turn it around?';
    if (index === 1) return data.events[0].won
      ? 'Fast, sure. But can you put on a show?' : 'You made the cut. Show me what that board can do.';
    return ({
      nova:'Top three gets you in, Nova. Try to keep up.',
      jett:'Let’s see if you can keep a beat through the gates, Dom.',
      mika:'Draw me a clean line through those pines, Yuna.',
      rook:'Monk, I’m taking the high line at the first split.',
      vesper:'I hope that jacket’s fast, Elise.',
      riff:'Those rails are tuned up for you, Riley.',
      zen:'No waves up here, Kenneth. Just you and the ice.',
      cosmo:'You can dance at the finish, Cosmo. If you get there first.'
    })[data.rider];
  }
  // From first chair to the title race. The rider answers Kai on the way
  // to the gate. On a repeat visit they react to their previous finish.
  const lines = {
    nova: ['Remember racing the last lift home, Kai?', 'You always took the shortcut. I took the jump.', 'One last race home. Your title’s coming with me.'],
    jett: ['I used to spin records at this finish line.', 'Time to give the crowd a new routine.', 'Winner picks the track at the lodge. Deal?'],
    mika: ['I sketched this run from the lift.', 'A few more strokes across the sky…', 'I saved the last page for our finish.'],
    rook: ['You can have it. I’m cutting through the gates.', 'They’re asking for the Hammer Drop.', 'Let’s give the front row a photo finish.'],
    vesper: ['I stitched this jacket on the bus up.', 'Kestrel makes a pretty good runway.', 'Room for one more patch. The gold one.'],
    riff: ['Sound check at the first rail!', 'Here comes the solo.', 'One encore. Just the two of us.'],
    zen: ['Look at the wind on the snow, Kai.', 'A little lift is all I need.', 'Meet you where the wind dies down.'],
    cosmo: ['First chair, first track. Let’s dance.', 'This one’s for the night crew.', 'Save me a spot by the turntables, Kai.']
  };
  function reply(data,i) {
    const row=data.events[i];
    if (!row.attempts) return lines[data.rider][i];
    if (i===1) return row.won ? 'I can squeeze in one more trick.' : 'Bigger air. Cleaner landing. Got it.';
    if (row.close) return 'This time we’re getting a finish photo.';
    if (row.won) return row.high ? 'Going to follow me up high again?' : 'Think you know my line now?';
    return 'I know where I lost you. Run it back.';
  }
  function setup(s, data, index) {
    if (!events[index] || index > status(data).next || s.rider !== data.rider ||
        s.mode !== events[index].mode || s.course !== 0) throw RangeError('Invalid World Tour start');
    const kai = s.rivals.find(r=>r.name==='KAI');
    s.chapter = {index, kai, high:0, lastLead:0, late:false, margin:null, saved:false};
    if (index === 0) kai.pace = 31.9;
    if (index === 2) {
      s.rivals = [kai];
      kai.lane = kai.x = 2.6;
      const last = data.events[2];
      kai.cover = last.won ? (last.high ? 1 : -1) : 0;
      // Match skilled qualifiers at the grid. Keep this base pace fixed
      // throughout the duel so a clean, fast run can still win by distance.
      const time=data.events[0].best;
      const paceTier=time>0 ? Math.min(1,Math.max(0,(178-time)/15)) : 0;
      kai.pace = 31.65 + 1.9*paceTier;
    }
  }
  // Read both positions on the first tick either rider crosses. A deficit
  // measured at the player's finish would otherwise always be zero against Kai.
  function observe(s, length) {
    const c = s.chapter;
    if (!c.kai || c.margin != null) return;
    const gap = s.z - c.kai.z;
    if (Math.abs(gap)>1) {
      const lead = Math.sign(gap);
      if (c.lastLead && c.lastLead !== lead && s.z > length*.88) c.late = true;
      c.lastLead = lead;
    }
    if (c.kai.done || s.finish) {
      const rival = c.kai;
      const win = s.finish && (!rival.done || s.time <= rival.done);
      const both = s.finish && rival.done;
      c.tie = !!both && s.time === rival.done;
      // Sample the trailing rider at the winner's crossing, before rounding
      // down for medal thresholds. A photo finish may be less than a metre.
      const trailer = win ? rival : s;
      const at = win ? s.time : rival.done;
      const fraction = s.stepDuration ? Math.min(1,Math.max(0,(s.stepEnd-at)/s.stepDuration)) : 0;
      const dist = both ? Math.abs(s.time-rival.done)*trailer.v :
        length - trailer.z + fraction * (trailer.z - (trailer.stepFrom ?? trailer.z));
      c.photo = dist < 1;
      c.margin = (win ? 1 : -1) * (c.photo ? dist : Math.floor(dist));
    }
  }
  function award(data,s) {
    const c = s.chapter, i = c?.index;
    if (!s.finish || !events[i] || c.saved || s.rider !== data.rider || s.course !== 0 ||
        s.mode !== events[i].mode || s.online || s.round != null || s.challenge || s.practice || s.tour ||
        i > status(data).next || (i !== 1 && c.margin == null)) return null;
    c.saved = true;
    const before = status(data);
    const row = data.events[i];
    const score = i===1;
    const won = score ? s.score >= jamTargets[0] : c.tie || c.margin > 0;
    const stars = score ? jamTargets.filter(min=>s.score>=min).length :
      i===0 ? Math.max(0,4-s.place) : won ? 1 + Number(c.margin>=30) + Number(c.margin>=75) : 0;
    const mark = score ? s.score : s.time;
    const improved = !row.attempts || (score ? mark>row.best : mark<row.best);
    const record = improved && row.attempts>0;
    const unlocked = !row.stars && stars>0;
    row.stars = Math.max(row.stars, stars);
    if (improved) row.best = mark;
    row.attempts++;
    row.won = won;
    row.close = Math.abs(c.margin) <= 6;
    row.late = c.late;
    row.last = score ? s.score : Math.abs(c.margin);
    row.high = c.high > s.routes.length/2;
    if (!score) data[won ? 'wins' : 'kai']++;
    const after = status(data);
    return {before,after,index:i,stars,won,record,unlocked,earned:after.xp-before.xp};
  }
  function live(s) {
    const c = s.chapter;
    if (c.index===1) {
      const next = jamTargets.find(goal=>s.score<goal);
      return next ? (next-s.score).toLocaleString('en-US')+' to '+(next/1000)+'K' : '45K cleared · 3 stars';
    }
    const delta = Math.round(s.z-c.kai.z);
    const duel = c.index===2;
    return (duel ? 'Duel' : 'Top 3')+'  /  '+(c.kai.done ? 'Kai finished' : !delta ? 'Even with Kai' :
      'Kai '+Math.abs(delta)+' m '+(delta>0?'behind':'ahead'));
  }
  return {events,prizes,restore,status,quote,reply,setup,observe,award,live};
})();
if (typeof module !== 'undefined') module.exports = WorldTour;
