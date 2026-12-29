'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Locker = require('../src/locker');
const Print = require('../src/print');
const Challenges = require('../src/challenges');
const fs = require('node:fs');

test('saved careers retain original slots and safely default missing or invalid boots', () => {
  const {get, ids, restoreProfile} = Ride.roster;
  assert.deepEqual(ids, ['nova','jett','mika','rook','vesper','riff','zen','cosmo']);
  assert.deepEqual(ids.map(id=>get(id).name), ['Nova','Dom','Yuna','Monk','Elise','Riley','Kenneth','Cosmo']);
  const saved = {gear:{jett:{board:2,coat:1},vesper:{variation:1,boots:5}},rider:'jett',titles:{rook:1}};
  const data = {gear:{},rider:'nova',titles:{}};
  assert.ok(restoreProfile(data,JSON.parse(JSON.stringify(saved))));
  assert.deepEqual(data,saved);
  assert.equal(Locker.kit('jett',data.gear.jett,3).boots,0);
  assert.equal(Locker.kit('vesper',data.gear.vesper).shoe.name,'Aurora');
  for (const boots of [undefined,-1,6,'1',false,2.4]) assert.equal(Locker.remoteKit({rider:'cosmo',boots}).boots,0);
});
test('every boot can be equipped without changing awards, deck, or handling', () => {
  assert.equal(new Set(Locker.boots.map(b=>b.height)).size,6);
  for(const id of Ride.roster.ids) for(const {value} of Locker.boots){
    const gear = Locker.kit(id,{coat:2,board:6,boots:value,variation:1});
    assert.equal(gear.boots,value);
    assert.equal(gear.board,0);
    assert.equal(gear.coat,2);
    assert.equal(gear.variation,1);
    assert.deepEqual(Ride.roster.loadout(id,gear),Ride.roster.loadout(id,{}));
    assert.equal(Locker.catalogue(id,{gear:{[id]:gear}})[0].kit.boots,value);
  }
});
test('graded board sizes keep their print within the texture and each line has seven lengths', () => {
  for (const id of Ride.roster.ids) {
    const lengths=new Set();
    for (let n=0;n<7;n++){
      const k=Print.shape(id,n);
      lengths.add(Print.lengthCM(id,n));
      assert.equal(Print.span(k),Print.lengthCM(id,n)/156);
      assert.ok(Print.profiles[k].every(r=>r.half>0 && r.half*440<96 && r.rise>=0));
    }
    assert.equal(lengths.size,7);
  }
});
test('Cosmo occupies the final replay rider slot with no control or variation collision', () => {
  const s = Ride.practice('sky','cosmo');
  s.pro=true; s.assist=false; s.gear={variation:1};
  const log = Challenges.begin(s);
  Challenges.input(log,Ride.empty());
  const header=Challenges.inspect(Challenges.encode(log));
  assert.equal(header.rider,'cosmo');
  assert.equal(header.pro,true);
  assert.equal(header.assist,false);
  assert.equal(header.variation,1);
});
test('menu score and Cosmo cues have complete audio payloads', () => {
  for(const name of ['sunup','sugar','ovate','lines/cosmo0','supers/cosmo','stings/cosmo']) {
    const data=fs.readFileSync(require.resolve('../assets/'+name+'.mp3'));
    assert.ok(data.length > (['sunup','sugar'].includes(name)?1_000_000:18000));
    assert.equal(data.toString('ascii',0,3),'ID3');
  }
});
test('both new outfits are free and keep the existing career reward slots', () => {
  for (const id of Ride.roster.ids) {
    const list = Locker.jackets(id, {});
    assert.deepEqual(list.map(item => item.value), [0,1,2,3,4,5,6,7,8,9]);
    assert.equal(list[9].open,false);
    for (const coat of [7,8]) {
      const kit = Locker.kit(id,{coat,boots:5});
      assert.equal(kit.coat,coat);
      assert.equal(kit.coatName,list[coat].name);
      assert.deepEqual(Ride.roster.loadout(id,kit),Ride.roster.loadout(id,{}));
    }
  }
});
