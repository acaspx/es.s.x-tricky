// World Tour broadcast presentation. No race state is mutated by these views.
'use strict';
const TourStage = (() => {
  function el(tag, css, value) {
    const item = document.createElement(tag);
    if (css) item.className = css;
    if (value != null) item.textContent = value;
    return item;
  }
  function stars(n, count=3) {
    const row = el('span','wtStars');
    row.setAttribute('role','img');
    row.setAttribute('aria-label',n+' of '+count+' stars');
    for (let i=0;i<count;i++) {
      const star=el('b',i<n?'lit':'',i<n?'★':'☆');
      star.setAttribute('aria-hidden','true');
      row.append(star);
    }
    return row;
  }
  function badge(level) {
    const icon=el('i','wtBadge');
    icon.dataset.level=level;
    icon.setAttribute('aria-hidden','true');
    return icon;
  }
  function medal(level) {
    const tag=el('span','wtMedal');
    tag.dataset.level=level;
    tag.append(badge(level),el('span','',WorldTour.rating[level]));
    return tag;
  }
  function progress(host, status) {
    host.replaceChildren(el('b','wtRank',status.rank),stars(status.stars,9));
  }
  function casting(hero,id,solo=false) {
    hero.dataset.racer=id;
    if (solo || id!=='jett') {
      const portrait=el('div','wtGuest');
      portrait.dataset.pilot=id;
      portrait.append(el('i'));
      hero.append(portrait);
    }
  }
  function art(data) {
    const hero = el('div','wtHero');
    hero.append(el('div','wtImage'),el('b','wtVersus','VS'));
    const names = el('div','wtNames');
    const {name}=WorldTour.opponent(data);
    const {wins,losses}=WorldTour.record(data);
    if (name!=='Kai') {
      const portrait=el('div','wtOpponent');
      portrait.dataset.name=name;
      portrait.append(el('i'));
      hero.append(portrait);
    }
    names.append(el('strong','',Roster.get(data.rider).name),el('span','','Race record  '+wins+' – '+losses),el('strong','',name));
    casting(hero,data.rider);
    hero.append(names);
    return hero;
  }
  function speech(data,i,player=false,champion=false) {
    const q=el('div','wtQuote');
    const name=Roster.get(data.rider).name;
    const line=champion ? ({
      nova:'Same as when we were kids. You got home first. Kestrel’s yours, Nova.',
      jett:'You pick the track tonight, Dom. I’ll carry your board.'
    })[data.rider] || 'That’s my title and my gold board. You earned them, '+name+'.'
      : player ? WorldTour.reply(data,i) : WorldTour.quote(data,i);
    q.append(el('b','',player?name:WorldTour.opponent(data).name),el('span','', '“'+line+'”'));
    return q;
  }
  function meter(after, before=after) {
    const wrap=el('div','wtLevel');
    const gauge=el('div','wtTrack');
    const fill=el('div','wtFill');
    fill.style.setProperty('--prev', (before.stars/9*100)+'%');
    fill.style.width=(after.stars/9*100)+'%';
    gauge.append(fill);
    wrap.append(el('strong','',after.rank),gauge,el('span','',after.xp+' / 900 XP'));
    return wrap;
  }
  function chapter(data,i,choose) {
    const panel=el('section','wtPanel wtHub'), status=WorldTour.status(data);
    const event=WorldTour.events[i];
    const row=data.events[i], locked=i>status.next;
    const strip=el('div','wtTabs');
    strip.setAttribute('role','group');
    strip.setAttribute('aria-label','Kestrel Ridge events');
    WorldTour.events.forEach((e,j)=>{
      const tab=el('button');
      tab.setAttribute('aria-pressed', i===j);
      const disabled=j>status.next;
      tab.append(el('strong','',e.title),
        disabled ? el('span','wtLock','Locked') : medal(WorldTour.grade(data.events[j])));
      tab.onclick=()=>choose(j);
      strip.append(tab);
    });
    const card=el('div','wtBrief');
    const info=el('div','wtInfo');
    info.append(el('span','wtKicker',locked?'Clear '+WorldTour.events[i-1].title+' first':
      row.attempts ? 'Best  ·  '+(i===1 ? Ride.format(row.best)+' pts' : Ride.clock(row.best)) : 'Event goal'),
      el('strong','',objective(data,i)));
    const prize = WorldTour.prizes[i];
    const preview=el('button','wtPrize');
    preview.setAttribute('aria-label','View '+event.reward);
    preview.dataset.slot=prize.slot;
    const caption=el('span','wtRewardName');
    caption.append(el('b','wtKicker',row.stars ? 'Owned' : 'Reward'),el('strong','',event.reward));
    const display=el('span','wtPreview');
    display.append(Locker.thumbnail(document,data.rider,prize.slot,prize.value));
    preview.append(caption,display);
    card.append(info,preview);
    panel.append(art(data),speech(data,i),meter(status),strip,card);
    return {panel,preview,locked};
  }
  const stat = (i,value) => i===1 ? Ride.format(value)+' pts' : Ride.clock(value);
  function challenge(i,diamond=false) {
    const goal=stat(i,(diamond ? WorldTour.diamondLimits : WorldTour.limits)[i]);
    const margin=diamond ? WorldTour.diamondMargin : 75;
    return i===1 ? 'Score '+goal : (i===2 ? 'Win by '+margin+' m in ' : 'Win in ')+goal+' or faster';
  }
  function nextMedal(row,i) {
    if (row.stars<3) {
      const target=WorldTour.events[i].stars[row.stars];
      return WorldTour.rating[row.stars+1]+' · '+(i===1 ? 'Score '+target+' pts' : target);
    }
    return (row.platinum?'Diamond':'Platinum')+' · '+challenge(i,row.platinum);
  }
  function objective(data,i) {
    const row=data.events[i];
    if (row.diamond) return 'Beat your best · '+stat(i,row.best);
    return row.stars ? nextMedal(row,i) : WorldTour.goal(data,i);
  }
  function ratings(data,selected,onSelect) {
    const panel=el('section','wtPanel wtHub wtRatings');
    const status=WorldTour.status(data);
    const summary=el('div','wtStanding');
    summary.append(el('b','',status.rank),el('span','',data.clears+(data.clears===1?' tour':' tours')+' complete'),
      el('strong','',status.diamonds ? status.diamonds+' / 3 Diamond' : status.platinums+' / 3 Platinum'));
    const list=el('div','wtSheets');
    list.setAttribute('role','group');
    list.setAttribute('aria-label','Choose an event to replay');
    const target=el('div','wtChase');
    target.setAttribute('aria-live','polite');
    const cards=data.events.map((row,i)=>{
      const level=WorldTour.grade(row);
      const card=el('button','wtSheet');
      card.dataset.level=level;
      card.append(badge(level),el('strong','',WorldTour.events[i].title),el('b','',WorldTour.rating[level]),
        el('span','','Best  '+stat(i,row.best)));
      const run=(data.replay || data.lastTour)?.[i];
      if (run) card.append(el('small','',(data.replay?'This':'Last')+' tour · '+WorldTour.rating[run.grade]+' · '+stat(i,run.mark)));
      else if (data.replay) card.append(el('small','',i===data.replay.length?'Up next':'Pending'));
      card.onclick=()=>{ select(i); onSelect(i); };
      list.append(card);
      return card;
    });
    function select(i) {
      cards.forEach((card,j)=>card.setAttribute('aria-pressed',i===j));
      const row=data.events[i];
      target.replaceChildren(el('b','',row.diamond?'New best':row.platinum?'Diamond':'Platinum'),
        el('span','',row.diamond ? 'Beat '+stat(i,row.best)+' in '+WorldTour.events[i].title : challenge(i,row.platinum)));
    }
    select(selected);
    panel.append(art(data),summary,list,target);
    return panel;
  }
  function load(host, data, i, skip, series=false) {
    const e=WorldTour.events[i], surface=el('section','wtStaging');
    const top=el('div','wtBroadcast');
    top.append(el('b','',series?'Tour replay':'World Tour'),el('span','','Kestrel Ridge   /   0'+(i+1)+' of 03'));
    const bottom=el('div','wtForecast'), body=el('div','');
    const course=Ride.courses[0];
    body.append(el('span','wtKicker',course.conditions+'   ·   '+course.temperature+'°C   ·   '+course.wind+' km/h'),
      el('strong','',e.title),el('b','',objective(data,i)),el('p','',e.tip));
    const button=el('button','wtSkip','Skip intro');
    button.onclick=skip;
    bottom.append(body,button);
    surface.append(top,art(data),speech(data,i,true),bottom,el('div','wtTimer'));
    host.style.setProperty('--elapsed','0');
    host.replaceChildren(surface);
    host.hidden=false;
  }
  function fireworks(hero) {
    const confetti=el('div','wtConfetti');
    confetti.setAttribute('aria-hidden','true');
    for (let i=0;i<38;i++) {
      const p=el('i');
      p.style.cssText='left:'+(i*43%100)+'%;animation-delay:'+((i*17%30)/16-.65)+'s;animation-duration:'+(1.45+(i*7%17)/11)+'s';
      confetti.append(p);
    }
    hero.append(confetti);
  }
  function result(data, s, r, extras, recruits, browse) {
    const panel=el('section','wtPanel wtResults');
    const i=r.index, event=WorldTour.events[i], success=r.stars>0;
    const crown=i===2 && success;
    const hero=el('div','wtHero wtFinish'+(crown?' wtCrown':success?' wtClear':' wtDefeat'));
    const score=i===1, record=data.events[i], gap=record.last;
    const place=['1st','2nd','3rd','4th','5th','6th'][s.place-1];
    const title=crown ? (r.completed ? 'Ridge champion' : 'Duel won') : i===0 && success ? (s.place===1 ? 'Race victory' : 'Qualified') :
      success ? 'Jam cleared' : i===2 ? r.name+' wins' : 'Try again';
    const mark=score ? Ride.format(s.score)+' pts' : place+'   /   '+Ride.clock(s.time);
    const detail=score ? (success ? 'Best combo  ×'+s.maxCombo : Ride.format(18000-s.score)+' pts short') :
      s.chapter.tie ? 'Dead heat · Rider wins the tie' :
      s.chapter.photo ? 'Photo finish · '+(r.won?'You':r.name)+' by '+(gap<.01?'<1':Math.floor(100*gap))+' cm' :
      (r.won?'Beat '+r.name+' by ':r.name+' led by ')+gap+' m';
    const banner=el('div','wtOutcome');
    banner.append(el('span','wtKicker',r.record ? 'New event best' : event.title),
      el('strong','',title),el('b','',mark),el('span','',detail),success ? medal(r.level) : el('span','wtKicker','Goal missed'));
    hero.append(el('div','wtImage'),banner);
    casting(hero,data.rider,r.name!=='Kai');
    if(success) fireworks(hero);
    const row=el('div','wtCall');
    const {wins,losses}=WorldTour.record(data);
    const change=r.change;
    const comparison=change===0 ? 'Matched best' : (change>0?'+':'−')+
      (score ? Ride.format(Math.abs(change))+' pts' : Math.abs(change).toFixed(2)+' s')+' vs best';
    row.append(el('b','',success ? r.earned ? '+'+r.earned+' XP' : 'Best · '+WorldTour.rating[WorldTour.grade(record)] : 'Retry'),
      el('strong','',r.after.rank!==r.before.rank ? 'Rank up  /  '+r.after.rank :
        r.promoted ? 'Rating up' :
        r.record ? 'Personal best' : success ? 'Run complete' : WorldTour.goal(data,i)),
      el('span','',change!=null ? comparison : score ? 'Freestyle' : Roster.get(s.rider).name+'  '+wins+' – '+losses+'  '+r.name));
    panel.append(hero,speech(data,i,false,crown && r.unlocked),row,meter(r.after,r.before));
    const news=el('div','wtNews');
    for (const id of recruits) {
      const card=el('button','wtRecruit');
      card.dataset.pilot=id;
      card.setAttribute('aria-label','View new rider '+Roster.get(id).name);
      card.append(el('i'),el('span','', 'Rider unlocked'),el('strong','',Roster.get(id).name+'  ›'));
      card.onclick=()=>browse(id);
      news.append(card);
    }
    if (r.unlocked) news.append(el('b','',event.reward+' unlocked'));
    if (extras.length) news.append(el('span','',extras.join('   ·   ')));
    if (!news.childElementCount) news.append(el('span','',success ?
      record.diamond ? 'Best  /  '+stat(i,record.best) : nextMedal(record,i) : event.tip));
    panel.append(news);
    return panel;
  }
  function prize(i,owner,kit,best,first) {
    const id=best.rider;
    const item=WorldTour.prizes[i], deck=item.slot==='board';
    const panel=el('section','wtPanel wtVault');
    const studio=el('div','wtStudio');
    const view=el('canvas');
    view.width=deck?1440:780;
    view.height=deck?500:780;
    view.setAttribute('aria-label',item.name+(deck?' board':' jacket')+' · Drag to rotate');
    const text=el('div','wtDescription');
    text.append(el('span','wtKicker',first?'New gear unlocked':owner?'In your locker':'Reward preview'),
      el('strong','',item.name),el('b','', Roster.get(id).name+'  /  '+(deck ? FieldPrint.lengthCM(id,item.value)+' cm board' : 'Jacket')),
      el('p','',owner ? ['Cut for the opening gates at Kestrel Ridge.','An icy mint shell with violet panels.','A gold race deck for the rider who beat Kai.'][i] : item.goal));
    studio.append(view,el('span','wtDrag',deck?'Tap to flip  ·  Drag to turn':'Drag to turn'));
    panel.append(studio,text);
    const demo=Locker.remoteKit({...kit,rider:id,[item.slot]:item.value});
    const display=deck ? Showcase.turntable(view,false,best) : Locker.preview(view,best);
    if (deck) display.set(id,demo);
    else display.start(id,demo);
    return {panel,display};
  }
  function moveRow(label,icon,name,description,rotation) {
    const row=el('div','wtMove');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use=document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#'+icon);
    svg.setAttribute('aria-hidden','true');
    svg.append(use);
    const title=el('div','wtMoveTitle');
    title.append(el('span','',label),el('b','',name));
    if (rotation) title.append(el('small','',rotation));
    row.append(svg,title,el('span','wtMoveDetail',description));
    row.title=description;
    return row;
  }

  // Use the same bindings and move selection as the riding HUD. Render
  // physical inputs as keycaps and keep all player text out of markup.
  function proTips(best,controls) {
    const strip=el('div','wtCaption');
    const label=el('b','wtTipLabel','Pro tip'), text=el('span','wtTipText');
    const buttons=el('div','wtTipControls');
    const pause=el('button','wtTipPause'), next=el('button','wtTipNext');
    next.setAttribute('aria-label','Next pro tip');
    next.title='Next pro tip';
    buttons.append(pause,next);
    let paused=!!best.reduced, rider, move, mode, index=0, elapsed=0, last;
    function updatePause() {
      const action=paused?'Play pro tips':'Pause pro tips';
      pause.title=action;
      pause.setAttribute('aria-label',action);
      pause.classList.toggle('paused',paused);
    }
    function show(manual=false) {
      mode=controls.mode();
      const key=(code,pad,touch)=>el('kbd','',mode==='pad'?pad:mode==='touch'?touch:controls.binding(code));
      const grab=()=>key('KeyX','X',best.scheme==='assist'?'Trick':'Grab');
      const jump=()=>key('Space','A','Jump');
      const special=superReady=>el('kbd','',mode==='pad'?'RB':mode==='touch'?(superReady?'Super':'Special'):'Enter');
      const tips=[
        ()=>['Fill the cyan meter, then press ',special(false),' at takeoff for '+move.signature+'.'],
        ()=>['Hold ',grab(),' in the air to grab. Release and tap again to switch grips.'],
        ()=>['For Backdraft, hold ',jump(),' + ',grab(),' in the air until both hands lock on.'],
        ()=>['Hold ',jump(),' + ',key('ShiftLeft','RT','Boost'),' in the air to kick one foot free.'],
        ()=>['Keep ',jump(),' held as you switch from Backdraft to Kickout. Land both for FROSTY.'],
        ()=>['Keep cyan full and link different tricks to build your pink Super meter.'],
        ()=>['With both meters full, press ',special(true),' at a pink ramp lip for '+rider.superMove.name+'.'],
        ()=>['Link three different moves to trigger Rush and get four seconds of free boost.'],
        ()=>[rider.name+'  ·  '+rider.perk+'.']
      ];
      index%=tips.length;
      text.setAttribute('aria-live',manual?'polite':'off');
      text.replaceChildren(...tips[index]());
      if (!best.reduced && elapsed) text.animate?.([{opacity:.45},{opacity:1}],{duration:260});
      elapsed=0;
      last=undefined;
    }
    pause.onclick=()=>{
      paused=!paused;
      last=undefined;
      updatePause();
    };
    next.onclick=()=>{ index++;show(true); };
    updatePause();
    return {
      strip,
      select(profile,equipped,access,total) {
        rider=access.open ? profile : null;
        if (!rider) {
          strip.replaceChildren(el('b','wtTipLabel','Unlock'),el('span','wtUnlockHint',access.hint));
          return;
        }
        move=equipped;
        elapsed=index=0;
        strip.replaceChildren(label,text,buttons,stars(total,9));
        show();
      },
      // Share the visible preview clock. Time away from the tab never
      // burns through a tip and closing the view leaves no timers behind.
      draw(ms) {
        if (!rider) return;
        if (mode!==controls.mode()) show();
        if (paused) return;
        if (last!==undefined && ms-last<1000) elapsed+=ms-last;
        last=ms;
        if (elapsed>=10000) {index++;show();last=ms;}
      }
    };
  }

  // Keep a single articulated preview rig alive while the roster rotates.
  // Browsing a locked rider must never replace the current loadout.
  function carousel(best,access,gearFor,onChange,initial,controls) {
    const panel=el('section','wtPanel wtSelect'), ids=Roster.ids;
    const stage=el('div','wtStage'), ring=el('div','wtRing');
    const model=el('canvas','wtModel');
    model.width=model.height=768;
    const stand=Locker.preview(model,best,true);
    let index=ids.indexOf(initial);
    const info=el('div','wtProfile'), bio=el('div','wtBio'), numbers=el('div','wtStats');
    const moves=el('div','wtMoves'), tips=proTips(best,controls);
    bio.setAttribute('aria-live','polite');
    info.append(bio,moves,numbers);
    const tabs=el('div','wtRoster');
    const buttons=ids.map((id,j)=>{
      const rider=Roster.get(id), open=access(id).open;
      const card=el('button','wtCard');
      card.dataset.pilot=id;
      card.classList.toggle('isLocked',!open);
      card.append(el('i'),el('span','',rider.name));
      card.tabIndex=-1;
      card.setAttribute('aria-hidden','true');
      const tile=el('button','wtTile');
      tile.dataset.pilot=id;
      tile.setAttribute('aria-label',rider.name+(open?'':' · Locked'));
      tile.classList.toggle('isLocked',!open);
      tile.append(el('i'),el('span','',rider.name));
      if (WorldTour.status(best.worldTour[id]).complete) tile.append(el('b','','★'));
      card.onclick=tile.onclick=()=>select(j);
      ring.append(card);
      tabs.append(tile);
      return {card,tile};
    });
    function select(n) {
      index=(n+ids.length)%ids.length;
      const id=ids[index], rider=Roster.get(id), kit=gearFor(id), entry=access(id);
      const {open}=entry, move=Roster.moveFor(id,kit.variation);
      buttons.forEach(({card,tile},j)=>{
        const offset=(j-index+ids.length*1.5)%ids.length-ids.length/2;
        const dist=Math.abs(offset);
        card.style.setProperty('--travel',Math.sign(offset)*[0,144,209,240,270][dist]+'%');
        card.style.setProperty('--turn',-Math.sign(offset)*(dist===1 ? 28 : 46)+'deg');
        card.style.setProperty('--depth',dist===1 ? '1' : '.82');
        card.style.zIndex=String(4-dist);
        card.classList.toggle('outside', !dist || dist>2);
        card.classList.toggle('distant',dist===2);
        tile.setAttribute('aria-pressed',j===index);
      });
      stage.style.setProperty('--radiance',rider.color);
      stage.dataset.number=rider.number;
      model.setAttribute('aria-label',rider.name+' in '+kit.coatName+' jacket holding '+kit.boardName+' board');
      stand.start(id,kit);
      const status=WorldTour.status(best.worldTour[id]);
      bio.replaceChildren(el('span','wtKicker',rider.role+'   /   '+(open ? status.rank : 'Locked')),
        el('strong','',rider.name));
      moves.replaceChildren(
        moveRow('Signature','pose-'+id+(kit.variation===1?'-alt':''),move.signature,move.move,move.rotation),
        moveRow('Super','stat-boost',rider.superMove.name,rider.superMove.move)
      );
      numbers.replaceChildren();
      for (const [label,value] of Object.entries(Roster.loadout(id,kit).stats)) {
        const line=el('div'),bar=el('i');
        bar.style.setProperty('--stat',(value*10)+'%');
        line.append(el('span','',label),bar,el('b','',value));
        numbers.append(line);
      }
      tips.select(rider,move,entry,status.stars);
      onChange(id,open,best.worldTour[id].events[0].attempts>0);
    }
    const shift=d=>select(index+d);
    let swipe;
    stage.addEventListener('pointerdown',e=>{ if(e.isPrimary) swipe=e.clientX; });
    stage.addEventListener('pointercancel',()=>{swipe=null;});
    stage.addEventListener('pointerup',e=>{
      if (swipe==null || Math.abs(e.clientX-swipe)<35) return;
      shift(Math.sign(swipe-e.clientX));
      swipe=null;
      stage.addEventListener('click',cancel,true);
      function cancel(e) {e.stopPropagation();stage.removeEventListener('click',cancel,true);}
      setTimeout(()=>stage.removeEventListener('click',cancel,true),250);
    });
    for (const dir of [-1,1]) {
      const b=el('button','wtCycle',dir<0?'‹':'›');
      b.setAttribute('aria-label',dir<0?'Previous rider':'Next rider');
      b.onclick=()=>shift(dir);
      stage.append(b);
    }
    stage.append(ring,model);
    panel.append(stage,info,tips.strip,tabs);
    return {
      panel,shift,init:()=>select(index),
      draw(ms) {stand.draw(ms);tips.draw(ms);},
      dispose() {stand.dispose();}
    };
  }
  return { progress,chapter,objective,ratings,load,result,prize,carousel};
})();
