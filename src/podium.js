// The ceremony reads a frozen classification. Its local animation clock never
// advances a race, a replay or the player's career.
'use strict';
const Podium = (() => {
  const W=1120, H=548, tau=2*Math.PI;
  const {sin,cos,PI} = Math;
  const metal = [
    ['Gold','#95500b','#ffbb25','#fff9b3','#ffde53'],
    ['Silver','#465575','#9ab8df','#ffffff','#d9f3ff'],
    ['Bronze','#763726','#e68246','#ffe2b6','#ffab65']
  ];
  const flags = ['#ed3870','#7868ff','#35f8f3','#ffb344','#408bea','#fcffff'];
  const positions = [[560,361,135],[245,401,117],[875,422,117]];
  const ease = u => (u=Math.max(0,Math.min(1,u)), u*u*(3-2*u));
  function outcome(riders, championship=false) {
    const rank=riders.findIndex(r=>r.me);
    return {
      title: riders[0].name + (championship ? ' wins the Cup' : ' wins'),
      place: rank < 0 ? 0 : rank+1,
      medal: metal[rank]?.[0] || null
    };
  }
  function linear(c,x,y,w,h,...stops) {
    const g=c.createLinearGradient(x,y,x+w,y+h);
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));
    return g;
  }
  function oval(c,x,y,w,h,paint) {
    c.fillStyle=paint;
    c.beginPath();
    c.ellipse(x,y,w,h,0,0,tau);
    c.fill();
  }
  function polygon(c,paint,...coords) {
    c.fillStyle=paint;
    c.beginPath();
    for (let i=0;i<coords.length;i+=2) c.lineTo(coords[i],coords[i+1]);
    c.closePath();
    c.fill();
  }
  function glow(c,x,y,r,tint) {
    const halo=c.createRadialGradient(x,y,0,x,y,r);
    halo.addColorStop(0,tint);
    halo.addColorStop(1,tint.slice(0,7)+'00');
    c.fillStyle=halo;
    c.fillRect(x-r,y-r,r*2,r*2);
  }
  // An engraved coin with a knurled rim and folded racing ribbon. Draw at
  // display resolution once per result. The same mould stamps each plinth.
  function medal(c,x,y,size,i,ribbon=false) {
    const [,low,mid,high,face]=metal[i];
    c.save();
    c.translate(x,y);
    c.scale(size/50,size/50);
    if(ribbon) for(const d of [-1,1]) {
      polygon(c,linear(c,0,-89,0,75,'#58f2ff','#1052d7','#071550'),
        -9*d,-35,19*d,-87,52*d,-87,21*d,-24);
      polygon(c,'#dbfaff',9*d,-47,31*d,-87,36*d,-87,14*d,-47);
    }
    oval(c,0,4,50,50,'#010d28b0');
    oval(c,0,2,50,50,low);
    oval(c,0,0,50,50,linear(c,-32,-34,62,65,high,face,low,high,mid));
    for(let j=0;j<60;j++) {
      c.rotate(tau/60);
      c.fillStyle=j%3 ? low+'8a' : high;
      c.fillRect(-.7,-48,1.4,4);
    }
    oval(c,0,0,43,43,low);
    oval(c,0,0,41,41,linear(c,-32,16,66,-32,mid,face,high,face,mid));
    c.textAlign='center';
    c.font='italic 700 63px Barlow,sans-serif';
    c.fillStyle=high;
    c.fillText(String(i+1),-2,22);
    c.fillStyle=low;
    c.fillText(String(i+1),-2,19);
    for(const d of [-1,1]) for(let k=0;k<6;k++){
      c.save();
      c.rotate(d*(.46+.205*k));
      c.translate(0,32);
      c.rotate(d*.74);
      oval(c,0,0,1.85,4.1,low);
      c.restore();
    }
    c.restore();
  }
  function award(place, name) {
    const badge=document.createElement('div');
    badge.className='raceMedal';
    const mark=document.createElement('canvas');
    mark.width=220;mark.height=286;
    mark.setAttribute('aria-hidden','true');
    medal(mark.getContext('2d'),110,177,98,place-1,true);
    badge.append(mark,document.createTextNode(name));
    badge.setAttribute('aria-label',name+' medal · '+place+['','st','nd','rd'][place]+' place');
    return badge;
  }
  function spectators(c,t) {
    c.lineCap='round';
    for(let i=0;i<71;i++){
      const near=i>=39, j=near ? i-39 : i;
      const x=near ? j*36 : j*30, beat=5.8*t+.87*i;
      c.save();
      c.translate(x, (near?412:369)-Math.max(0,sin(beat))*11-i%7*3);
      const s=(near?.86:.64)+.06*cos(i*7);
      c.scale(s,s);
      const coat=flags[(i*5+Math.floor(i/4))%flags.length];
      for(const d of [-1,1]){
        const wrist=d*(23+9*cos(beat+d)), h=-60-25*sin(beat+.5*d);
        c.lineWidth=10;
        c.strokeStyle=coat;
        c.beginPath(); c.moveTo(9*d,-32); c.lineTo(23*d,-43); c.lineTo(wrist,h); c.stroke();
        oval(c,wrist,h,6,7,'#0b1735');
        if(i%6===1 && d>0){
          c.fillStyle='#bedfff'; c.fillRect(wrist,h-40,2,42);
          polygon(c,coat,wrist,h-39,wrist+33,h-35+cos(beat)*5,wrist,h-21);
        }
      }
      oval(c,0,-15,17,31,'#07142b');
      oval(c,1,-25,16,24,coat);
      oval(c,-5,-25,10,23,'#021a4759');
      oval(c,0,-51,13,15,'#081439');
      oval(c,0,-52,11,5,i%3?'#8bcdff':'#ffe1b3');
      oval(c,-1,-62,13,7,coat);
      oval(c,-2,-70,4,4,'#fafafa');
      c.restore();
    }
    c.fillStyle='#081a36';c.fillRect(0,384,W,56);
    c.fillStyle='#8efaff';c.fillRect(0,384,W,3);
    for(let x=0;x<W;x+=28) polygon(c,'#2d4771',x,391,x+17,391,x+4,423,x-13,423);
  }
  function platform(c,i,r,x,y,hop) {
    const [,low,mid,high,face]=metal[i];
    const w=i?151:159;
    c.save();
    c.translate(x,y);
    const h=520-y;
    polygon(c,linear(c,0,-34,0,36,'#658ab9','#f3fbff'),-w,0,-w+19,-35,w-19,-35,w,0);
    oval(c,0,-15,115-hop*.65,13,'#1b377363');
    oval(c,0,-15,93-hop*.66,6,'#0e265173');
    c.fillStyle=linear(c,-w,-10,w*2,h,'#355681','#0d2245','#071328','#204269','#0a1835');
    c.fillRect(-w,0,w*2,h);
    c.fillStyle=linear(c,-w,0,w*2,0,low,mid,high,face,low);
    c.fillRect(-w,0,w*2,8);
    c.fillRect(1-w,h-7,w*2-2,3);
    for(const d of [-1,1]){
      c.fillStyle='#ffffff29';c.fillRect(d*(w-6),10,2,h-22);
      for(let k=0;k<4;k++){
        c.fillStyle=d>0?'#ffffff11':'#0b132628';
        c.fillRect((w-26-k*5)*d,16,2,h-35);
      }
    }
    const line=i?49:61;
    medal(c,-w+52,line, i?31:36,i);
    c.fillStyle=r.me?'#eaff32':'#fff';
    c.font='italic 700 '+(i?38:47)+'px Barlow,sans-serif';
    c.textAlign='center';c.fillText(r.name.toUpperCase(),31,line+12,w*2-126);
    if(!i){
      c.font='italic 700 24px Barlow,sans-serif';c.fillStyle=face;
      c.fillText('★   CHAMPION   ★',0,h-27);
    }
    c.restore();
  }
  function pyrotechnics(c,t,reduced) {
    for (const d of [-1,1]) {
      const origin=560+d*492;
      glow(c,origin,132,128,'#ffdefb66');
      const age=(t+(d>0?.42:0))%3.2;
      if (!reduced && age<1.45) {
        c.globalAlpha=1-ease((age-.52)/.93);
        const r=104*(1-Math.exp(-age*3));
        for(let j=0;j<30;j++){
          const a=j*tau/30, x=cos(a)*r, y=sin(a)*r;
          c.strokeStyle=flags[j%6];c.lineWidth=2;
          c.beginPath();c.moveTo(origin+x*.73,96+y*.73+21*age*age);
          c.lineTo(origin+x,96+y+29*age*age);c.stroke();
        }
        c.globalAlpha=1;
      }
      for(let j=0;j<46;j++){
        const k=(j*.618+t*.95)%1, vx=sin(j*239)*88;
        const x=origin+vx*k, y=478-k*(380+97*cos(j*17))+206*k*k;
        c.fillStyle=j%2?'#fff9ec':'#ffcb62';
        c.fillRect(x,y,2.5,15*(1-k));
      }
      glow(c,origin,464,46,'#fff5bded');
    }
    for(let j=0;j<146;j++){
      const v=(j*.618+t*(.21+.035*(j%4)))%1;
      c.save();c.translate(j*227%W+sin(j+v*7)*65,v*(H+30)-20);
      c.rotate(j+3*t);c.fillStyle=flags[j%6];c.fillRect(-3,-6,6,11*cos(j+4*t));c.restore();
    }
  }
  // Match the illustrated stage in pixel space, with a separate alpha
  // pass for the real articulated riders, prints, boots and accessories.
  function studio(canvas,riders) {
    const T=window.THREE, gl=T && canvas.getContext('webgl2',{alpha:true,antialias:true});
    if(!gl) return null;
    const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
    const scene=new T.Scene(), camera=new T.OrthographicCamera(0,W,H,0,1,3200);
    camera.position.z=1500;
    const rim=new T.DirectionalLight(0x78c9ff,3.1), key=new T.DirectionalLight(0xffefdf,2.44);
    key.position.set(-3,5,4);rim.position.set(1,2,-2);
    scene.add(key,rim,new T.HemisphereLight(0xf0f6ff,0xbed6ff,1.76));
    const make=riderFactory(T,scene,false,false,renderer), models=riders.map(r=>make(r.rider,r.gear));
    const submit=batchRiders(T,scene,models);
    return {
      pose(i,p,x,y,size){
        const model=models[i];
        model.root.position.set(x,H-y,0);
        model.root.scale.setScalar(size);
        model.root.rotation.x=.12;
        model.pose(p,p.time);
      },
      render(){submit();renderer.render(scene,camera);},
      dispose(){
        submit.dispose();
        for(const m of models) m.releasePrints();
        make.dispose();renderer.dispose();renderer.forceContextLoss();
      }
    };
  }
  function create(riders,reduced,bonus=false,classic=false) {
    const panel=document.createElement('section');
    panel.className='ceremony';
    const canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',riders.map((r,i)=>(i+1)+'. '+r.name+(r.me?' (you)':'')).join(' · '));
    panel.append(canvas);
    const layer=document.createElement('canvas');
    layer.width=W*1.5;layer.height=H*1.5;
    layer.className='podiumCast';
    layer.setAttribute('aria-hidden','true');
    const cast=!classic && studio(layer,riders);
    if(cast) panel.append(layer);
    const {medal:name,place}=outcome(riders);
    if(name) panel.append(award(place,name));
    if(bonus){
      const reward=document.createElement('strong');
      reward.textContent='New mountain  /  Everest Icefall';
      panel.append(reward);
    }
    const c=canvas.getContext('2d');
    const poses=riders.map(r=>({...r,finish:true, time:0,salute:0,spin:0}));
    const wash=linear(c,0,16,0,520,'#06163d0a','#09163733','#0c1a4caa','#dbedff','#6b92bb');
    let start,last=-100,frameId,done=false;
    panel.dispose=()=>{
      if(done)return;
      done=true;cancelAnimationFrame(frameId);cast?.dispose?.();
    };
    function frame(now){
      if(!panel.isConnected || done) return panel.dispose();
      if(!reduced) frameId=requestAnimationFrame(frame);
      if(now-last<1000/30-1) return;
      last=now;
      start??=now;
      const t=reduced ? 1.2 : (now-start)/1000;
      c.clearRect(0,0,W,H);
      c.fillStyle=wash;c.fillRect(0,0,W,H);
      spectators(c,t);pyrotechnics(c,t,reduced);
      for(const i of [1,2,0]){
        const p=poses[i];
        if(!p) continue;
        const [x,y,size]=positions[i];
        const phase=t*3.1-i*.9, wave=sin(phase);
        const launch=(!i && !reduced) ? (t+3.52)%4.1 : 3;
        const u=Math.min(1,Math.max(0,launch/.59));
        const hop=140*u*(1-u);
        platform(c,i,p,x,y,hop);
        p.time=t;
        p.celebrate=reduced ? .93 : .57+.43*cos(phase);
        p.salute=.37*(.75+.25*wave);
        p.spin=PI-.55+.09*wave+.17*Math.sign(x-560);
        p.lean=.066*cos(phase);
        p.squat=.12*(1-wave)+.49*Math.max(0,1-Math.abs(launch-.62)*5);
        p.meditation=p.rider==='zen' ? .95 : 0;
        if(cast) cast.pose(i,p,x,y-15-hop,size);
        else drawRider(c,p,x,y-15-hop,size,undefined,true);
      }
      if(cast) cast.render();
    }
    frameId=requestAnimationFrame(frame);
    return panel;
  }
  return {create,outcome};
})();
if(typeof module!=='undefined') module.exports=Podium;
