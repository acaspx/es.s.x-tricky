// Local championship. Only accepted, complete six-rider classifications
// enter storage. Totals and titles are derived so a retry can't add points.
'use strict';
const Cup = (() => {
  const rivals = ['AZUL', 'KAI', 'BEA', 'SOL', 'REX'];
  const points = [12, 9, 7, 5, 3, 1];
  const events = [
    { course: 0, mode: 'race' },
    { course: 0, mode: 'style', scores: [44000, 56000, 72000, 22000, 31000] },
    { course: 1, mode: 'race' },
    { course: 1, mode: 'style', scores: [42000, 79000, 53000, 29000, 35000] },
    { course: 2, mode: 'style', scores: [61000, 73000, 92000, 38000, 48000] },
    { course: 2, mode: 'race' },
    { course: 3, mode: 'style', scores: [64000, 79000, 100000, 40000, 51000] },
    { course: 3, mode: 'race' }
  ];
  // Keep existing Peak saves at their original keys. The short series have
  // independent calendars, standings and trophies for every rider.
  const series = {
    peak: { name: 'Peak Cup', events },
    speed: { name: 'Downhill Cup', events: events.filter((e) => e.mode === 'race') },
    style: { name: 'Freestyle Cup', events: events.filter((e) => e.mode === 'style') }
  };
  const key = (rider, id = 'peak') => (id === 'peak' ? rider : rider + ':' + id);
  const title = (event) => (event.mode === 'race' ? 'Race' : 'Trick Run');
  const field = (rider) => [rider, ...rivals];
  function restore(saved, rider, id = 'peak') {
    const history = [];
    if (!Array.isArray(saved)) return history;
    const names = field(rider);
    for (const result of saved.slice(0, series[id].events.length)) {
      if (
        !Array.isArray(result?.order) ||
        result.order.length !== names.length ||
        !names.every((name) => result.order.includes(name)) ||
        !Number.isFinite(result.mark) ||
        result.mark < 0
      )
        break;
      history.push(result);
    }
    return history;
  }
  function raceOrder(s) {
    // Finish times decide ranked riders. At the player's finish line,
    // remaining opponents are classified by distance travelled.
    const order = s.rivals
      .slice()
      .sort((a, b) => (a.done || Infinity) - (b.done || Infinity) || b.z - a.z)
      .map((a) => a.name);
    order.splice(s.place - 1, 0, s.rider);
    return order;
  }
  function classify(s) {
    const event = series[s.series || 'peak']?.events[s.round];
    if (
      !event ||
      s.course !== event.course ||
      !s.finish ||
      event.mode !== s.mode ||
      s.online ||
      s.practice ||
      s.tour
    )
      throw RangeError('Incomplete event');
    const mark = event.scores ? s.score : s.time;
    let order;
    if (event.scores) {
      const scores = Object.fromEntries(rivals.map((name, i) => [name, event.scores[i]]));
      scores[s.rider] = mark;
      order = field(s.rider).sort((a, b) => scores[b] - scores[a]);
    } else {
      order = raceOrder(s);
    }
    if (order.length !== 6 || !field(s.rider).every((id) => order.includes(id)))
      throw RangeError('Invalid field');
    return { order, mark };
  }
  function standings(history, rider) {
    const table = field(rider).map((name) => {
      const results = history.map((r) => points[r.order.indexOf(name)]);
      return { name, results, total: results.reduce((a, b) => a + b, 0) };
    });
    // The most recent head-to-head placing breaks ties.
    return table.sort((a, b) => b.total - a.total || (b.results.at(-1) || 0) - (a.results.at(-1) || 0));
  }
  function accept(history, s) {
    if (history.length !== s.round) throw RangeError('Unexpected round');
    return [...history, classify(s)];
  }
  // Eligibility is independent of the solo clock. New seasons can clear
  // the table without revoking riders or manufacturing comparable ghosts.
  function credit(best, course, mode, mark) {
    const feats = (best.career ||= {});
    const entry = feats[course] ||= {};
    if (mode === 'race' && mark > 0) entry.race = true;
    if (mode === 'style') entry.score = Math.max(entry.score || 0, mark);
  }
  function backfill(best, id, cupId) {
    const list = series[cupId].events;
    best.seasons[key(id,cupId)].forEach(({mark},i) => {
      credit(best,list[i].course,list[i].mode,mark);
    });
  }
  function save(best, s, history) {
    const id = s.series || 'peak';
    const name = key(s.rider, id);
    if (best.seasons[name].length !== s.round || history.length !== s.round + 1) return false;
    best.seasons[name] = history;
    credit(best,s.course,s.mode,history.at(-1).mark);
    if (history.length * 2 === series[id].events.length &&
        standings(history, s.rider).slice(0, 3).some(row => row.name === s.rider))
      (best.halfway ||= {})[s.rider] = true;
    if (s.mode === 'race' && s.place === 1) recordWin(best, s.rider);
    if (history.length === series[id].events.length && standings(history, s.rider)[0].name === s.rider)
      best.titles[name] = (best.titles[name] || 0) + 1;
    return true;
  }
  function recordWin(best, rider) {
    best.raceWins[rider] = (best.raceWins[rider] || 0) + 1;
  }
  return {
    series,
    key,
    save,
    credit,
    backfill,
    recordWin,
    title,
    events,
    points,
    rivals,
    restore,
    classify,
    raceOrder,
    standings,
    accept
  };
})();
if (typeof module !== 'undefined') module.exports = Cup;
