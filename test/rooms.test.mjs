import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createGameServer } from '../server.mjs';
import { rooms, schema } from '../rooms.mjs';
import { DatabaseSync } from 'node:sqlite';
import Ride from '../src/ride.js';
import Run from '../src/run.js';

const post = (data) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(data)
});
const as = (p, action = 'sync', state) => ({ action, code: p.code, token: p.token, state });
async function useServer(t) {
  const server = createGameServer().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const request = async (data, status = 200) => {
    const result = await fetch(base + '/api/rooms', post(data));
    const json = await result.json();
    assert.equal(result.status, status, json.error);
    return json;
  };
  return { base, request };
}

test('standalone game serves local assets and a real two-seat lobby', async (t) => {
  const { base, request } = await useServer(t);
  assert.match(await (await fetch(base)).text(), /Online race/);
  assert.equal((await fetch(base + '/assets/mountains.webp')).headers.get('content-type'), 'image/webp');
  assert.equal((await fetch(base + '/assets/booth/start.mp3')).headers.get('content-type'), 'audio/mpeg');
  assert.equal((await fetch(base + '/rooms.mjs')).status, 404);
  const a = await request({ action: 'create', course: 2, night: true, coat: 3, board: 1 });
  assert.match(a.code, /^[A-HJ-NP-Z2-9]{8}$/);
  await request(as(a, 'start'), 409);
  const b = await request({ action: 'join', code: a.code.toLowerCase(), rider: 'jett' });
  assert.equal(b.players[0].board, 1);
  assert.equal(b.players[0].coat, 3);
  assert.equal(b.course, 2);
  assert.notEqual(a.token, b.token);
  assert.ok(!JSON.stringify(b).includes(a.token));
  await request(as(b, 'start'), 403);
  const launch = await request(as(a, 'start'));
  assert.equal(launch.startAt - launch.now, Math.round(Run.introSeconds * 1000));
  assert.equal((await request(as(b))).startAt, launch.startAt);
  await request({ action: 'join', code: a.code }, 409);
  const sync = await request(as(a, 'sync', { time: 1, z: 30 }));
  assert.equal(sync.players[0].z, 0);
  assert.equal(sync.token, undefined);
  await request(as(a, 'leave'));
  assert.equal((await request(as(b))).players[0].out, true);
});

test('concurrent joins cannot overwrite a seat, host transfers, rooms stay isolated', async (t) => {
  const { request } = await useServer(t);
  const a = await request({ action: 'create' });
  const clients = await Promise.all(Array.from({ length: 5 }, () => request({ action: 'join', code: a.code })));
  assert.equal(new Set([a, ...clients].map((p) => p.me)).size, 6);
  await request({ action: 'join', code: a.code }, 409);
  const fresh = await request({ action: 'create' });
  await request({ ...as(fresh), code: a.code }, 403);
  await request(as(a, 'leave'));
  const lobby = await request(as(clients[0]));
  assert.equal(lobby.host, lobby.players[0].id);
  assert.equal(lobby.players.length, 5);
  assert.equal((await request(as(fresh))).players.length, 1);
});

function controlled() {
  let now = 3000;
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  const adapter = {
    prepare(q) {
      return {
        bind: (...args) => ({
          first: () => db.prepare(q).get(...args),
          run: () => ({ meta: db.prepare(q).run(...args) })
        })
      };
    }
  };
  return {
    setTime: (t) => (now = t),
    call: async (input, status = 200) => {
      const res = await rooms(new Request('http://game/api/rooms', post(input)), adapter, () => now);
      assert.equal(res.status, status);
      return res.json();
    }
  };
}

test('races reject impossible jumps in distance and agree on immutable finishes', async () => {
  const { setTime, call } = controlled();
  const a = await call({ action: 'create' }),
    b = await call({ action: 'join', code: a.code });
  const { startAt } = await call(as(a, 'start'));
  setTime(startAt + 1000);
  assert.equal((await call(as(b, 'sync', { time: 1, z: Ride.length }))).players[1].z, 0);
  const riders = [a, b].map(() => ({ ...Ride.start(), online: true, rivals: [] }));
  for (let frame = 0; frame < 360 * 120 && !riders.every((s) => s.finish); frame++) {
    setTime(startAt + (1000 * (frame + 1)) / 120);
    for (const [i, s] of riders.entries()) {
      Ride.tick(s, { ...Ride.empty(), boost: i === 1, grab: i === 1 });
      if (frame % 36 === 0 || s.finish) {
        const { x, z, h, time, v } = s;
        const info = await call(as([a, b][i], 'sync', { x, z, h, time, v }));
        assert.equal(info.players[i].z, z);
      }
    }
  }
  assert.ok(riders.every((s) => s.finish));
  const expected = riders.map((s) => s.time);
  assert.ok(expected[0] > expected[1]);
  for (const client of [a, b]) {
    const { players } = await call(as(client, 'sync', { time: 1, z: 1 }));
    assert.deepEqual(
      players.map((p) => p.done),
      expected
    );
    assert.ok(players.every((p) => p.z === Ride.length));
  }
});

test('a Whiteout room syncs the high arc of a boosted gap jump', async () => {
  const { call, setTime } = controlled();
  const host = await call({ action: 'create', course: 3 });
  const guest = await call({ action: 'join', code: host.code });
  assert.equal(guest.course, 3);
  const { startAt } = await call(as(host, 'start'));
  setTime(startAt + 2000);
  await call(as(host, 'sync', { z: 62, h: 28, time: 2, air: true, airTime: 1.4, airLength: 3.6, bigAir: true, tweak: 0.8, corkDir: -1 }));
  const peer = (await call(as(guest))).players[0];
  assert.deepEqual([peer.h, peer.airTime, peer.airLength, peer.bigAir, peer.tweak, peer.corkDir], [28, 1.4, 3.6, true, 0.8, -1]);
});

test('stale seats transfer the lobby and old invites expire', async () => {
  const { setTime, call } = controlled();
  const a = await call({ action: 'create' });
  setTime(22000);
  const b = await call({ action: 'join', code: a.code });
  setTime(30000);
  assert.equal((await call(as(b))).host, b.me);
  setTime(1e6);
  await call(as(b), 404);
  await call({ action: 'join', code: a.code }, 404);
});

for (const [course, mountain] of Ride.courses.entries()) {
  test('six staggered seats converge on the same result at ' + mountain.name, async () => {
    const { call, setTime } = controlled();
    const host = await call({ action: 'create', course });
    assert.equal(host.course, course);
    const players = [host];
    for (let i = 0; i < 5; i++) players.push(await call({ action: 'join', code: host.code }));
    const { startAt } = await call(as(host, 'start'));
    Ride.setCourse(course);
    try {
      const riders = players.map(() => ({ ...Ride.start(), online: true, rivals: [] }));
      for (let frame = 0; frame < 120 * 360 && !riders.every((s) => s.finish); frame++) {
        setTime(startAt + (1000 * (frame + 1)) / 120);
        const updates = [];
        for (const [i, s] of riders.entries()) {
          if (s.finish) continue;
          Ride.tick(s, { ...Ride.empty(), boost: i % 2 === 1, grab: i >= 2, x: s.air && i >= 4 ? 1 : 0 });
          if (s.finish || frame % (24 + i * 6) === 0) {
            const { x, z, h, time, v } = s;
            updates.push(call(as(players[i], 'sync', { x, z, h, time, v })));
          }
        }
        await Promise.all(updates);
      }
      assert.ok(riders.every((s) => s.finish));
      const expected = riders.map((s) => s.time);
      for (const client of players) {
        const info = await call(as(client));
        assert.deepEqual(
          info.players.map((p) => p.done),
          expected
        );
      }
    } finally {
      Ride.setCourse(0);
    }
  });
}

test('room snapshots retain new poses and bound missing or invalid fields', async () => {
  const { setTime, call } = controlled();
  const a = await call({ action: 'create', board: 6, variation: 1 });
  const b = await call({ action: 'join', code: a.code, variation: 50 });
  assert.deepEqual(b.players.map(p => p.variation), [1, 0]);
  assert.equal(b.players[0].board, 6);
  const { startAt } = await call(as(a, 'start'));
  setTime(startAt + 1000);
  await call(as(b, 'sync', { time: 1, z: 31, grabType: 'MELON', balance: -2, rail: true, tuck: 0.72, salute: 5 }));
  const player = (await call(as(a))).players[1];
  assert.equal(player.balance, -1);
  assert.equal(player.grabType, 'MELON');
  assert.equal(player.rail, true);
  assert.equal(player.tuck, 0.72);
  assert.equal(player.salute, 1);
  setTime(startAt + 2000);
  const next = (await call(as(b, 'sync', { time: 2, z: 42, grabType: 'unknown' }))).players[1];
  assert.equal(next.grabType, 'INDY');
  assert.equal(next.tuck, 0);
  setTime(startAt + 3000);
  const jump = (await call(as(b, 'sync', { time: 3, z: 68, air: true, moveDuration: 3, vy: 110 }))).players[1];
  assert.equal(jump.moveDuration, 1.76);
  assert.equal(jump.vy, 85);
  setTime(startAt + 4000);
  const superPose = (await call(as(b, 'sync', { time: 4, z: 96, air: true, special: .3,
    bigAir: true, superMove: true, moveDuration: 4 }))).players[1];
  assert.equal(superPose.superMove, true);
  assert.equal(superPose.moveDuration, 2.12);
  setTime(startAt + 5000);
  const land = (await call(as(b, 'sync', { time: 5, z: 119, superMove: true }))).players[1];
  assert.equal(land.superMove, false);
});

test('a mixed lobby preserves six seats including Kenneth and Cosmo and falls back safely for unknown choices', async (t) => {
  const { request, base } = await useServer(t);
  assert.equal((await fetch(base + '/assets/riders.webp')).headers.get('content-type'), 'image/webp');
  const host = await request({ action: 'create', rider: 'nova' });
  let last;
  for (const rider of Ride.roster.ids.slice(-5)) last = await request({ action: 'join', rider, boots: 5, coat: 8, code: host.code });
  assert.equal(last.players.at(-1).boots, 5);
  assert.equal(last.players.at(-1).coat, 8);
  const invalid = await request({ action: 'create', rider: 'missing' });
  assert.equal(invalid.players[0].rider, 'nova');
  assert.deepEqual(
    last.players.map((p) => p.rider),
    ['nova', 'rook', 'vesper', 'riff', 'zen', 'cosmo']
  );
});

test('room snapshots bound rail poses and clear them at takeoff',async()=>{
  const {setTime,call}=controlled();
  const host=await call({action:'create'});
  await call({action:'join',code:host.code});
  const {startAt}=await call(as(host,'start'));
  for(const [time,rail] of [[1,true],[2,false]]) {
    setTime(startAt+time*1000);
    const state={time,z:20*time,rail,grindEdge:1.2,grindCross:.54};
    const p=(await call(as(host,'sync',state))).players[0];
    assert.equal(p.grindEdge,rail ? 1 : 0);
    assert.equal(p.grindCross,rail ? .54 : 0);
  }
});
