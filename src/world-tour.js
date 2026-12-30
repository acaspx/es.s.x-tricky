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
      stars: ['Win', 'Win by 30 m', 'Win by 75 m'], tip: 'Draft behind your rival. Boost past on the last straight.' }
  ];
  const ranks = ['Rookie', 'Amateur', 'Contender', 'Pro', 'Ridge ace'];
  const jamTargets = [18000, 30000, 45000];
  const count = n => Number.isSafeInteger(n) && n > 0 ? Math.min(n, 99999999) : 0;
  const prizes = [
    {slot:'board', value:7, name:'Northstar', color:'#4feaff', goal:'World Tour · Place top 3 in the qualifier'},
    {slot:'coat', value:9, name:'Polar flare', color:'#5affdd', trim:'#4331a4', goal:'World Tour · Earn 18,000 in Skyline jam'},
    {slot:'board', value:8, name:'Goldwing', color:'#ffd451', goal:'World Tour · Defeat Kai in the duel'}
  ];
  // Replays keep the same three goals. A new rival is drawn only when a
  // full tour begins, never on retry, reload or a single-event replay.
  const opponents = [
    {name:'Kai', color:'#53e531', finish:'You read every turn. Guess I need a new line.', pace:0, line:'I’ll cover the next fork. Pick your line.'},
    {name:'Sol', color:'#ffb000', finish:'I hit every boost pad. You still got there first.', pace:.18, line:'See that blue pad past the trees? I’ll be on it.'},
    {name:'Bea', color:'#9438fa', finish:'I saw you pull ahead from the roof. How’d you carry that speed?', pace:.46, line:'I’m going over the roofs. Meet you at the landing.'},
    {name:'Rex', color:'#ff3346', finish:'I had your draft until that last turn. Then you were gone.', pace:.50, line:'Leave me a little room in your slipstream.'},
    {name:'Azul', color:'#0083ed', finish:'I saved my sprint. You had one more gear.', pace:.24, line:'I saved the last two gates for the sprint.'}
  ];
  const opponent = (data, upcoming=false) => opponents[
    Math.max(0,data.clears - (data.replay || upcoming ? 0 : 1)) % opponents.length
  ];
  const record = data => data.records[opponent(data).name];
  const rating = ['Unrated','Bronze','Silver','Gold','Platinum','Diamond'];
  const limits = [165,120000,163];
  const diamondLimits = [162,250000,162];
  const diamondMargin = 85;
  const grade = row => row.diamond ? 5 : row.platinum ? 4 : row.stars;
  // A medal requires a single qualifying finish. Never combine an old
  // winning margin with a faster time from a loss.
  const centis = time => Math.floor(time * 100 + .00001);
  const platinum = (i,stars,mark) => stars===3 && (i===1 ? mark>=limits[i] :
    mark>0 && centis(mark)<=100*limits[i]);
  function meetsDiamond(i,stars,mark) {
    return stars===3 && (i===1 ? mark>=diamondLimits[i] : mark>0 && centis(mark)<=100*diamondLimits[i]);
  }
  function goal(data,i) {
    return i===2 ? 'Beat '+opponent(data).name+' to the finish' : events[i].target;
  }
  function startReplay(data) {
    if (!status(data).complete || data.replay) return false;
    data.replay=[];
    return true;
  }
  function validLeg(leg,i) {
    return Number.isFinite(leg?.mark) && leg.mark>0 && leg.mark<1e9 &&
      Number.isInteger(leg.grade) && leg.grade>=1 && leg.grade<=5 &&
      (i!==1 || leg.mark>=jamTargets[Math.min(2,leg.grade-1)]) &&
      (leg.grade<4 || platinum(i,3,leg.mark)) &&
      (leg.grade<5 || meetsDiamond(i,3,leg.mark));
  }
  function legs(raw,n) {
    if (!Array.isArray(raw) || raw.length!==n || n>3) return null;
    const list=[];
    for (let i=0;i<n;i++) {
      if (!validLeg(raw[i],i)) return null;
      list.push({mark:raw[i].mark,grade:raw[i].grade});
    }
    return list;
  }
  function restore(raw,rider='nova') {
    const records={};
    for (const {name} of opponents) {
      const row=raw?.records?.[name];
      records[name]={wins:count(row?.wins ?? (name==='Kai' && raw?.wins)),
        losses:count(row?.losses ?? (name==='Kai' && raw?.kai))};
    }
    const data = {rider, events:[], records, clears:0, replay:null, lastTour:null};
    for (const i of events.keys()) {
      const row = raw?.events?.[i];
      const accessible = !i || data.events[i-1].stars > 0;
      const attempts = accessible && Number.isInteger(row?.stars) && row.stars >= 0 && row.stars <= 3 ? count(row.attempts) : 0;
      const stars = attempts ? row.stars : 0;
      const best = attempts && Number.isFinite(row.best) && row.best >= 0 ? row.best : 0;
      // Duel margins can be fractional. Jam scores stay whole.
      const last = !attempts ? 0 : i !== 1 && row.last > 0 && row.last < 1 && Number.isFinite(row.last)
        ? row.last : count(row.last);
      const splits = i!==1 && best && Array.isArray(row?.splits) && row.splits.length===3 &&
        row.splits.every((v,j,a)=>Number.isFinite(v) && v>(j?a[j-1]:0) && v<best) ? row.splits.slice() : [];
      const eligible=platinum(i,stars,best) && (i===1 || row.platinum===true);
      data.events.push({ stars, best, attempts, last, splits,
        platinum:eligible, diamond:eligible && meetsDiamond(i,stars,best) && (i===1 || row.diamond===true),
        won:!!attempts && row.won === true, close:!!attempts && row.close === true,
        late:!!attempts && row.late === true, high:!!attempts && row.high === true });
    }
    if (data.events.every(row=>row.stars)) {
      data.clears=count(raw?.clears)||1;
      data.lastTour=legs(raw?.lastTour,3);
      if (raw?.replay?.length<3) data.replay=legs(raw.replay,raw.replay.length);
    }
    return data;
  }
  function status(data) {
    const stars = data.events.reduce((sum,row)=>sum+row.stars,0);
    const next = data.events.findIndex(row=>!row.stars);
    const rank = stars === 9 ? 4 : next < 0 ? 3 : next;
    const platinums=data.events.filter(row=>row.platinum).length;
    const diamonds=data.events.filter(row=>row.diamond).length;
    return {stars, xp:stars*100, platinums, diamonds, rank:diamonds===3 ? 'Diamond ace' : platinums===3 ? 'Platinum ace' : ranks[rank],
      complete:next<0, next:next<0 ? 2 : next};
  }
  function quote(data, index) {
    const row = data.events[index];
    const rival=opponent(data);
    if (data.clears && index===2 && row.won && !row.close && !row.late) return rival.finish;
    if (data.clears && rival.name!=='Kai') {
      if (index===1) return row.won ? 'Nice switch. Save some of that for the duel.' :
        'One long combo beats a dozen little ones.';
      if (index===0) return row.won ? 'You got past me. Let’s see your rail line.' : rival.line;
      if (!row.close && !row.late) return rival.line;
    }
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
    if (data.clears) return ['I know where I can pick up a second.',
      'I’ve got a new line through the rails.', 'See you at the last turn, '+opponent(data).name+'.'][i];
    const row=data.events[i];
    if (!row.attempts) return lines[data.rider][i];
    if (i===1) return row.won ? 'I can squeeze in one more trick.' : 'Bigger air. Cleaner landing. Got it.';
    if (row.close) return 'This time we’re getting a finish photo.';
    if (row.won) return row.high ? 'Going to follow me up high again?' : 'Think you know my line now?';
    return 'I know where I lost you. Run it back.';
  }
  function setup(s, data, index, series=false) {
    if (!events[index] || index > status(data).next || s.rider !== data.rider ||
        s.mode !== events[index].mode || s.course !== 0) throw RangeError('Invalid World Tour start');
    if (series && data.replay?.length!==index) throw RangeError('Replay stage out of order');
    const {name,pace,color}=opponent(data);
    const rival = s.rivals.find(r=>r.name===name.toUpperCase());
    if (index!==1 && !rival) throw RangeError('Missing story rival');
    if (rival) rival.tourColor=color;
    const row=data.events[index];
    s.chapter = {index, rival, name, series, clears:data.clears, previous:row.best, splits:row.splits,
      high:0, lastLead:0, late:false, margin:null, saved:false};
    if (index===0) rival.pace=31.9+pace;
    if (index===2) {
      s.rivals = [rival];
      rival.lane = rival.x = 2.6;
      rival.cover = row.won ? (row.high ? 1 : -1) : 0;
      // Keep the base pace fixed after the gate. Rival-specific lines
      // and passing behaviour still come from the race AI.
      const time=data.events[0].best;
      const tier=time>0 ? Math.min(1,Math.max(0,(178-time)/15)) : 0;
      rival.pace = 31.65 + 1.9*tier + pace;
    }
  }
  // Read both positions on the first tick either rider crosses. A deficit
  // measured at the player's finish would otherwise always be zero against a rival.
  function observe(s, length) {
    const c = s.chapter;
    if (!c.rival || c.margin != null) return;
    const gap = s.z - c.rival.z;
    if (Math.abs(gap)>1) {
      const lead = Math.sign(gap);
      if (c.lastLead && c.lastLead !== lead && s.z > length*.88) c.late = true;
      c.lastLead = lead;
    }
    if (c.rival.done || s.finish) {
      const rival = c.rival;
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
    if (!s.finish || !events[i] || c.saved || c.clears!==data.clears ||
        c.name!==opponent(data).name || (c.series && data.replay?.length!==i) || s.rider !== data.rider || s.course !== 0 ||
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
    const previous=row.best;
    const diamond=meetsDiamond(i,stars,mark) && (i!==2 || c.margin>=diamondMargin);
    const level=diamond ? 5 : platinum(i,stars,mark) ? 4 : stars;
    const promoted=level>grade(row);
    const improved = !row.attempts || (!score && !row.best) || (score ? mark>row.best : mark<row.best);
    const record = improved && row.attempts>0 && (score || centis(previous)>centis(mark));
    const unlocked = !row.stars && stars>0;
    row.stars = Math.max(row.stars, stars);
    if (level>=4) row.platinum=true;
    if (diamond) row.diamond=true;
    if (improved) {
      row.best = mark;
      if (!score) row.splits=s.splits.slice(0,3);
    }
    row.attempts++;
    row.won = won;
    row.close = Math.abs(c.margin) <= 6;
    row.late = c.late;
    row.last = score ? s.score : Math.abs(c.margin);
    row.high = c.high > s.routes.length/2;
    if (!score) data.records[c.name][won ? 'wins' : 'losses']++;
    const after = status(data);
    let completed=!before.complete && after.complete;
    if (c.series && stars) {
      data.replay.push({mark,grade:level});
      if (data.replay.length===events.length) {
        data.lastTour=data.replay;
        data.replay=null;
        completed=true;
      }
    }
    if (completed) data.clears++;
    const change=!previous ? null : score ? mark-previous : (centis(mark)-centis(previous))/100;
    return {before,after,index:i,stars,won,record,unlocked,earned:after.xp-before.xp,
      level,promoted,change,completed,name:c.name,series:c.series};
  }
  function live(s) {
    const c = s.chapter;
    if (c.index===1) {
      const next = jamTargets.find(goal=>s.score<goal) ||
        (s.score<limits[1] ? limits[1] : s.score<diamondLimits[1] ? diamondLimits[1] : 0);
      if (s.score>=45000 && s.score<=c.previous && (!next || c.previous<next))
        return (c.previous+1-s.score).toLocaleString('en-US')+' to beat best';
      if (next) return (next-s.score).toLocaleString('en-US')+' to '+(next/1000)+'K';
      return c.previous ? 'Diamond · +'+(s.score-c.previous).toLocaleString('en-US')+' pts' : 'Diamond';
    }
    const delta = Math.round(s.z-c.rival.z);
    const duel = c.index===2;
    return (duel ? 'Duel' : 'Top 3')+'  /  '+(c.rival.done ? c.name+' finished' : !delta ? 'Even with '+c.name :
      c.name+' '+Math.abs(delta)+' m '+(delta>0?'behind':'ahead'));
  }
  return {events,prizes,restore,status,quote,reply,setup,observe,award,live,opponent,record,rating,limits,diamondLimits,diamondMargin,grade,goal,startReplay};
})();
if (typeof module !== 'undefined') module.exports = WorldTour;
