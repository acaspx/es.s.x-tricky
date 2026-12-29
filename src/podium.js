// The ceremony consumes a snapshot of the classification. No profile writes
// or gameplay ticks. Keep one animation alive only while its canvas is visible.
'use strict';
const Podium = (() => {
  const medals = ['#ffe353','#d0eeff','#ffa166'];
  const flags = ['#ed3870','#7c5ef3','#35f8f3','#ffb344','#408bea','#fcffff'];
  const { sin, cos, PI } = Math;
  const width=1120, height=548;
  function crowd(c,t) {
    c.lineCap = 'round';
    for (let i=0; i<65; i++) {
      const front = i>=36;
      const x = front ? (i-36)*40 : i*32, y = front ? 417 : 350;
      c.save();
      c.translate(x,y - Math.max(0,sin(5*t+i*3.8))*14 - (i%5)*4);
      c.scale(front?1.06:.73,front?1.06:.73);
      c.fillStyle='#071336';
      c.fillRect(-13,-22,10,54);
      c.fillRect(3,-22,10,54);
      const coat = flags[(i*5+Math.floor(i/4))%flags.length];
      c.lineWidth=11;
      for(const d of [-1,1]){
        const swing=sin(5*t+i+d);
        c.strokeStyle=coat;
        c.beginPath();
        c.moveTo(0,-45);
        c.lineTo(21*d,-51-swing*7);
        c.lineTo(25*d+8*cos(t*6+i),-66-12*swing);
        c.stroke();
      }
      c.fillStyle=coat;
      c.fillRect(-14,-52,28,40);
      c.fillStyle='#081439';
      c.fillRect(-14,-28,28,6);
      c.beginPath();
      c.arc(0,-60,13,0,PI*2);
      c.fill();
      c.fillStyle='#ffeca3';
      c.fillRect(-9,-64,18,5);
      c.fillStyle=coat;
      c.fillRect(-12,-73,24,7);
      c.restore();
    }
    c.fillStyle='#0a2457';
    c.fillRect(0,390,width,58);
    c.fillStyle='#47f8ff';
    c.fillRect(0,390,width,6);
    c.font='italic 700 26px Barlow,sans-serif';
    for (const x of [65,1055]) c.fillText('SHRED X',x,431);
  }
  function rostrum(c,x,y,place,r) {
    const tint = medals[place];
    c.fillStyle='#061332aa';
    c.fillRect(x-144,y+28,308,502-y);
    const g=c.createLinearGradient(x-146,y,x+130,516);
    g.addColorStop(0,'#285197');
    g.addColorStop(.49,'#102f69');
    g.addColorStop(1,'#041432');
    c.fillStyle=g;
    c.fillRect(x-148,y,296,516-y);
    c.fillStyle=tint;
    c.fillRect(x-148,y,296,7);
    c.beginPath();
    c.moveTo(x-148,y);
    c.lineTo(x-118,y-32);
    c.lineTo(x+118,y-32);
    c.lineTo(x+148,y);
    c.fillStyle='#b3daff';
    c.fill();
    c.fillStyle='#1426518c';
    c.beginPath();
    c.ellipse(x,y-13,104,12,0,0,2*PI);
    c.fill();
    c.fillStyle=tint;
    c.font='italic 700 70px Barlow,sans-serif';
    c.fillText(String(place+1),x-106,y+77);
    c.font='italic 700 37px Barlow,sans-serif';
    c.fillStyle=r.me?'#e6ff27':'white';
    c.fillText(r.name.toUpperCase(),x+23,y+67,194);
    if(!place) {
      c.fillStyle=tint;
      c.font='italic 700 26px Barlow,sans-serif';
      c.fillText('★  CHAMPION  ★',x,y+120);
    }
  }
  function create(riders,reduced,bonus=false) {
    const panel=document.createElement('section');
    panel.className='ceremony';
    const canvas=document.createElement('canvas');
    canvas.width=width;
    canvas.height=height;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',riders.map((r,i)=>(i+1)+'. '+r.name+(r.me?' (you)':'')).join(' · '));
    panel.append(canvas);
    if (bonus) {
      const reward=document.createElement('strong');
      reward.textContent='New mountain  /  Everest Icefall';
      panel.append(reward);
    }
    const c=canvas.getContext('2d');
    const poses=riders.map(r=>({...r,finish:true, time:0,salute:0,spin:0}));
    const start=performance.now();
    let last=-100;
    function frame(now) {
      if(!panel.isConnected) return;
      if(!reduced) requestAnimationFrame(frame);
      if(now-last<1000/30-.8) return;
      last=now;
      const t=reduced ? 1.32 : (now-start)/1000;
      c.clearRect(0,0,width,height);
      c.textAlign='center';
      const wash=c.createLinearGradient(0,130,0,540);
      wash.addColorStop(0,'#0718401a');
      wash.addColorStop(.68,'#0d2341a3');
      wash.addColorStop(.72,'#d9efff');
      wash.addColorStop(1,'#6589cc');
      c.fillStyle=wash;
      c.fillRect(0,0,width,height);
      for(const d of [-1,1]) {
        const x=560+d*323;
        const glow=c.createRadialGradient(x,157,1,x,157,208);
        glow.addColorStop(0,'#fff5bade');
        glow.addColorStop(1,'#ff890000');
        c.fillStyle=glow;
        c.fillRect(x-208,-51,416,416);
      }
      crowd(c,t);
      for(const i of [1,2,0]){
        const x=[560,258,862][i], y=[353,398,421][i];
        const p=poses[i];
        rostrum(c,x,y,i,p);
        // Each rider's own salute. Only the winner leaves the podium.
        const beat=t*3.8-i*.75;
        const jump=i || reduced ? 0 : Math.max(0,sin(beat))**2;
        p.salute=.37*(.87+.62*sin(beat));
        p.time=t;
        p.spin=PI-.6+.14*cos(beat)+.11*(Math.sign(x-560));
        p.lean=.12*cos(beat);
        p.squat=.25*Math.max(0,-sin(beat));
        p.meditation=p.rider==='zen' ? .82 : 0;
        drawRider(c,p,x,y-18-jump*33,i ? 109:132,undefined,true);
      }
      for(let j=0;j<122;j++){
        const v=(j*.618+t*(.21+.04*(j%4)))%1;
        const x=(j*227)%width+sin(j+v*7)*62;
        if(Math.abs(x-560)<97 && v<.59)continue;
        c.save();
        c.fillStyle=flags[j%6];
        c.translate(x, v*(height+35)-20);
        c.rotate(j+3*t);
        c.fillRect(-3,-6,6,10*cos(j+4*t));
        c.restore();
      }
    }
    requestAnimationFrame(frame);
    return panel;
  }
  return {create};
})();
