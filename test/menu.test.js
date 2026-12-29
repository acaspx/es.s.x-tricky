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
