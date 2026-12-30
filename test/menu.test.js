'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const base=path.resolve(__dirname,fs.existsSync(path.join(__dirname,'../src'))?'../src':'../public/src');
const WorldTour=require(path.join(base,'world-tour'));
const Roster=require(path.join(base,'roster'));
const Ride=require(path.join(base,'ride'));
function element() {
  return {children:[],dataset:{},style:{setProperty(){}},
    append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
    setAttribute(k,v){this[k]=String(v)}};
}
const stage=vm.runInNewContext(fs.readFileSync(path.join(base,'tour-stage.js'),'utf8')+'\nTourStage',
 {document:{createElement:element},WorldTour,Roster,Ride,Locker:{thumbnail:element}});
test('Story Mode always shows nine stars and announces the exact total on rider changes',()=>{
  const host=element();
  for (let n=9;n>=0;n--){
    stage.progress(host,{rank:'Pro',stars:n});
    assert.equal(host.children.length,2);
    const row=host.children[1];
    assert.equal(row.children.length,9);
    assert.equal(row.children.filter(e=>e.className==='lit').length,n);
    assert.equal(row['aria-label'],n+' of 9 stars');
  }
});
test('Chapter panel keeps one goal and the correct prize for each rider and event',()=>{
  for (const id of Roster.ids) for (const i of [0,1,2]) {
    const {panel,preview,locked}=stage.chapter(WorldTour.restore(null,id),i,()=>{});
    assert.equal(locked,i>0);
    assert.equal(preview.dataset.slot,WorldTour.prizes[i].slot);
    assert.equal(preview['aria-label'],'View '+WorldTour.events[i].reward);
    const info=panel.children.at(-1).children[0];
    assert.equal(info.children.length,2);
    assert.equal(info.children[1].textContent,WorldTour.events[i].target);
    assert.doesNotMatch(panel.children[1].children[1].textContent,/going big/i);
  }
});

function carousel({variation=0,reduced=false,locked='',scheme='assist'}={}) {
  const best={reduced,scheme,worldTour:Object.fromEntries(Roster.ids.map(id=>
    [id,WorldTour.restore({events:[{attempts:1,stars:2}]},id)]))};
  const view={mode:'keys',now:0};
  function create() {
    return {...element(),classList:{toggle(){}},addEventListener(){}};
  }
  const preview={start(){},draw(){},dispose(){view.closed=true;}};
  const api=vm.runInNewContext(fs.readFileSync(path.join(base,'tour-stage.js'),'utf8')+'\nTourStage',
    {document:{createElement:create,createElementNS:create},WorldTour,Roster,Locker:{preview:()=>preview}});
  const reel=api.carousel(best,id=>({open:id!==locked,hint:'Win a cup'}),()=>({variation}),
    id=>{view.id=id;},'nova',{mode:()=>view.mode,binding:k=>({KeyX:'H',Space:'J',ShiftLeft:'K'})[k]});
  reel.init();
  const [,profile,strip]=reel.panel.children;
  function text(item) {
    return typeof item==='string' ? item : item.textContent || item.children.map(text).join('');
  }
  return Object.assign(view,{
    reel,strip,profile,tip:()=>text(strip.children[1]),
    advance(ms) {
      reel.draw(view.now);
      for(let dt=0;dt<ms;dt+=100) reel.draw(view.now+=Math.min(ms-dt,100));
    }
  });
}

test('every equipped signature has its own description, icon and rider-specific Super',()=>{
  for(const variation of [0,1]) {
    const v=carousel({variation});
    for(const id of Roster.ids) {
      const move=Roster.moveFor(id,variation), superMove=Roster.get(id).superMove;
      const [signature,superRow]=v.profile.children[1].children;
      assert.equal(v.id,id);
      assert.equal(signature.children[0].children[0].href,'#pose-'+id+(variation?'-alt':''));
      assert.equal(signature.children[1].children[1].textContent,move.signature);
      assert.equal(signature.children[2].textContent,move.move);
      assert.equal(superRow.children[1].children[1].textContent,superMove.name);
      assert.equal(superRow.children[2].textContent,superMove.move);
      assert.ok(v.tip().includes(move.signature));
      assert.equal(v.strip.children[2]['aria-label'],'2 of 9 stars');
      v.reel.shift(1);
    }
    v.reel.dispose();
    assert.equal(v.closed,true);
  }
});

test('tips use visible time and switch between remapped keyboard, touch and pad controls',()=>{
  const v=carousel();
  assert.deepEqual(v.strip.children.map(c=>c.className),['wtTipLabel','wtTipText','wtStars']);
  v.advance(9900);
  assert.match(v.tip(),/Enter.*Comet Kick/);
  v.now+=60000;
  v.advance(0);
  assert.match(v.tip(),/Comet Kick/);
  v.advance(100);
  assert.match(v.tip(),/Hold H/);
  v.advance(10000);
  assert.match(v.tip(),/J \+ H/);
  v.mode='touch'; v.advance(10);
  assert.match(v.tip(),/Jump \+ Trick/);
  v.mode='pad'; v.advance(10);
  assert.match(v.tip(),/A \+ X/);
  v.advance(10000);
  assert.match(v.tip(),/A \+ RT/);
  v.advance(30000);
  assert.match(v.tip(),/RB.*Starburst/);
  v.advance(20000);
  assert.match(v.tip(),/X.*Bluntslide.*A.*Crossbow/);
  v.advance(20000);
  assert.match(v.tip(),/RB.*Comet Kick/);
});

test('reduced motion keeps a static tip and locked hints stay visible without controls',()=>{
  const v=carousel({reduced:true,locked:'jett',scheme:'pro'});
  v.mode='touch';
  v.advance(30000);
  assert.match(v.tip(),/Special.*Comet Kick/);
  assert.equal(v.strip.children[2].className,'wtStars');
  v.reel.shift(1);
  v.advance(40000);
  assert.equal(v.tip(),'Win a cup');
  assert.equal(v.strip.children.length,2);
  v.reel.shift(1);
  v.advance(11000);
  assert.match(v.tip(),/Catwheel/);
});

test('tour ratings show all three bests and the selected challenge with the current rival',()=>{
  const data=WorldTour.restore({clears:2,events:[166,120000,167].map(best=>({best,attempts:1,stars:3}))});
  let selected=0;
  const [hero,summary,list,target]=stage.ratings(data,0,i=>selected=i).children;
  assert.equal(hero.children.find(c=>c.className==='wtOpponent').dataset.name,'Sol');
  assert.equal(summary.children[2].textContent,'1 / 3 Platinum');
  assert.equal(list.children.length,3);
  assert.equal(list.children[1].children[2].textContent,'Platinum');
  assert.match(target.children[1].textContent,/02:45.00/);
  list.children[1].onclick();
  assert.equal(selected,1);
  assert.equal(target.children[0].textContent,'Diamond');
  assert.match(target.children[1].textContent,/250,000/);
  list.children[2].onclick();
  assert.deepEqual(list.children.map(b=>b['aria-pressed']),['false','false','true']);
  assert.match(target.children[1].textContent,/75 m in 02:43.00/);
});

test('a rematch shows the right rival, current result and delta even after a slower or losing run',()=>{
  const d=WorldTour.restore({clears:1,events:[166,120000,162].map(best=>({best,attempts:1,stars:3}))});
  assert.ok(WorldTour.startReplay(d));
  Ride.setCourse(0);
  const s=Ride.start('race','nova');
  WorldTour.setup(s,d,2);
  Object.assign(s,{finish:true,time:164.25,place:2});
  s.chapter.margin=-6;
  const r=WorldTour.award(d,s);
  const [hero,quote,,news]=stage.result(d,s,r,[],[],()=>{}).children;
  assert.equal(hero.children[1].children[1].textContent,'Sol wins');
  assert.equal(quote.children[0].textContent,'Sol');
  assert.equal(news.children[0].textContent,'+2.25 s vs best');
  assert.ok(!hero.children.some(c=>c.className==='wtGrant'));
  assert.equal(d.events[2].best,162);
  assert.equal(d.replay.length,0);
});

test('event cards replace star rows with the best named metal and leave locks intact',()=>{
  const data=WorldTour.restore();
  for (let level=0;level<=5;level++) {
    Object.assign(data.events[0],{stars:Math.min(level,3),platinum:level>=4,diamond:level===5});
    const tabs=stage.chapter(data,0,()=>{}).panel.children[3];
    const tag=tabs.children[0].children[1];
    assert.equal(tag.className,'wtMedal');
    assert.equal(tag.children[0].className,'wtBadge');
    assert.equal(tag.children[0]['aria-hidden'],'true');
    assert.equal(tag.children[1].textContent,WorldTour.rating[level]);
    assert.equal(tabs.children[2].children[1].textContent,'Locked');
  }
});

test('World Tour replays show the next attainable medal and retire the target at Diamond',()=>{
  const data=WorldTour.restore(null,'nova');
  assert.equal(stage.objective(data,0),'Finish in the top 3');
  const row=data.events[1];
  Object.assign(row,{stars:2,best:40000});
  assert.equal(stage.objective(data,1),'Gold · Score 45,000 pts');
  row.stars=3;
  assert.match(stage.objective(data,1),/Platinum.*120,000/);
  Object.assign(row,{platinum:true,best:120000});
  assert.match(stage.objective(data,1),/Diamond.*250,000/);
  Object.assign(row,{diamond:true,best:275400});
  assert.equal(stage.objective(data,1),'Beat your best · 275,400 pts');
});


test('each first clear shows the actual gear, rank first and incremental rider XP',()=>{
  const d=WorldTour.restore(null,'cosmo');
  Ride.setCourse(0);
  for(let i=0;i<3;i++){
    const s=Ride.start(WorldTour.events[i].mode,'cosmo');
    WorldTour.setup(s,d,i);
    Object.assign(s,{finish:true,time:145.61,place:1,score:300000});
    s.chapter.margin=561;
    const r=WorldTour.award(d,s);
    const [hero,quote,bar]=stage.result(d,s,r,[],[],()=>{}).children;
    const grant=hero.children.find(c=>c.className==='wtGrant');
    assert.equal(grant.dataset.slot,WorldTour.prizes[i].slot);
    assert.equal(grant.children[2].textContent,WorldTour.events[i].reward);
    assert.equal(bar.children[0].textContent,r.after.rank);
    assert.equal(bar.children[1].textContent,'+300 XP');
    assert.equal(bar.children.at(-1).textContent,'Cosmo · '+(i+1)*300+' / 900 XP');
    if (i===2) assert.match(quote.children[1].textContent,/back to claim this slope/);
  }
});
