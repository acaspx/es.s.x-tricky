'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const Ride = require('../src/ride');
const Rhythm = require('../src/rhythm');
const Soundscape = require('../src/soundscape');
const Challenges = require('../src/challenges');
const Festival = require('../src/festival');

test('the final tunnel shelters only the technical lane and shares weather with the mixer', () => {
  const voices = new Set(), frequencies = new Set();
  for (const [id,course] of Ride.courses.entries()) {
    Ride.setCourse(id);
    const x = -5*course.park.side;
    const z = Ride.gallery.start + 50;
    const s = Object.assign(Ride.start(),{x,z,v:32});
    const sample = Soundscape.surface(s);
    assert.equal(sample.cover,1);
    assert.equal(Soundscape.surface({...s,x:-x}).cover,0);
    assert.equal(Festival.gust(id,z,1,x),0);
    assert.ok(Festival.gust(id,z,1,-x)>0);
    assert.equal(Ride.cavernLight(z,x),1);
    assert.equal(Ride.cavernLight(z,-x),0);
    voices.add(sample.echo);
    frequencies.add(Soundscape.mix(s,false).railHz);
    let last=0;
    for(const [start,end] of course.passages) {
      assert.ok(start>last && !(start%8) && !(end%8) && end>start);
      for(let at=start;at<end;at+=8) {
        assert.ok(Ride.vault(at));
        assert.equal(Ride.cavernLight(at,x),1);
        assert.equal(Festival.gust(id,at,0,-x),0);
      }
      assert.equal(Ride.vault(end),false);
      last=end;
    }
  }
  assert.equal(voices.size,7);
  assert.equal(frequencies.size,7);
});

function grind(f, mode, direction=1) {
  const s=Object.assign(Ride.start('style','nova'),{z:f.z-.04,x:f.x,v:32,charge:0});
  const k=Ride.empty();
  let cues=0;
  for(let i=0;i<600 && !s.grinds && s.z<f.end+1;i++) {
    const switchNow = mode==='early' ? s.press :
      mode==='late' ? s.z>f.switchEnd-1 :
      mode==='tap' ? s.z>=f.switchAt && s.z<f.switchAt+2 :
      mode==='repeat' && s.railBonus ? s.z<f.switchEnd-6 :
      mode!=='steady' && s.z>=f.switchAt;
    k.x=s.rail ? (switchNow ? -direction : direction) : 0;
    const x=s.x;
    Ride.tick(s,k);
    assert.ok(Math.abs(x-s.x)<.11);
    cues+=s.events.filter(e=>e==='switchRail').length;
    s.events.length=0;
  }
  assert.equal(s.grinds,1);
  assert.equal(s.presses,1);
  assert.equal(cues,s.railSwaps);
  assert.equal(s.railBonus,0);
  assert.equal(s.railSwitch,0);
  return s;
}

test('on all seven S rails, only a well timed switch pays and a second reversal cannot farm the bonus', () => {
  for(const [id,c] of Ride.courses.entries()) {
    Ride.setCourse(id);
    const rail=Ride.features.find(f=>f.gallery);
    assert.ok(rail.z>Ride.gallery.start && rail.end<Ride.gallery.end);
    for(let z=rail.z;z<=rail.end;z++) {
      const lane=-Ride.railX(rail,z)*c.park.side;
      assert.ok(lane>2 && lane<9);
    }
    const steady=grind(rail,'steady');
    for(const mode of ['early','late','tap']) {
      const missed=grind(rail,mode);
      assert.equal(missed.railSwaps,0);
      assert.equal(missed.score,steady.score);
    }
    for (const side of [-1,1]) {
      const won=grind(rail,'repeat',side);
      assert.equal(won.railSwaps,1);
      assert.equal(won.score,steady.score+1100);
      assert.equal(won.charge,steady.charge+12);
      assert.ok(won.driveTime>1);
    }
  }
});

test('a deliberate edge change crosses neutral sooner with a softer initial impulse than v15', () => {
  Ride.setCourse(0);
  for(const dir of [1,-1]) {
    const trace = (oldFlow) => {
      const s = Object.assign(Ride.start('style','nova'),{v:28,oldFlow});
      const dx=[];
      for(let i=0;i<70;i++) {
        Ride.tick(s,{...Ride.empty(),x:dir*(i<40?1:-1)});
        dx.push(dir*s.vx);
      }
      return {kick:dx[39]-dx[40],zero:dx.findIndex((v,i)=>i>=40 && v<0)};
    };
    const before=trace(true),after=trace(false);
    assert.ok(after.kick<before.kick && after.zero<before.zero);
  }
});

test('all signature and super poses ease into and out of contact, preserving the apex', () => {
  for(const rider of Ride.roster.ids) for(const superMove of [true,false]) {
    const phase = special => Rhythm.pose({rider,special,superMove,air:1,airLength:2}).phase;
    assert.equal(phase(0),0);
    assert.equal(phase(.5),.5);
    assert.equal(phase(1),1);
    assert.ok(phase(.01)<.002 && phase(.99)>.998);
    for(let i=1;i<=120;i++) assert.ok(phase(i/120)>phase((i-1)/120));
  }
});

test('a v15 Cosmo arch and landing carve from the previous build still resolve', () => {
  Ride.setCourse(0);
  const run=Challenges.resolve('DwABDn8B_3-BxP6BI38BXA');
  assert.equal(run.score,360);
  assert.equal(Math.round(run.time*120),578);
});
