// Deterministic combat. Positions use 640 × 360 world pixels; velocity is per tick.
export const W=640, H=360, GROUND=302, FPS=60, TIME=60;
// Positive fighter y is elevation above GROUND, projectile y is screen-space.
export const MAX_ALTITUDE=206, MAX_METER=100;
const EDGE=36, PUSH=40, BUFFER=5, METER_REGEN=.08;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const CHARACTERS=[
  {id:'sulfur',name:'キバタン',description:'バランス型。白い羽と黄色い冠羽。',color:'#fff4c8',crest:'#f1d254',hp:100,speed:3.1,spit:1,power:1,flight:1.15},
  {id:'rose',name:'クルマサカオウム',description:'俊敏型。ツバが速く、身軽。',color:'#ffc5bf',crest:'#e66c69',hp:90,speed:3.65,spit:1.13,power:.87,flight:1.15},
  {id:'black',name:'アカオクロオウム',description:'重量型。体力と一発が強い。',color:'#666477',crest:'#d55752',hp:116,speed:2.55,spit:.89,power:1.17,flight:1.15},
];
// Costs are paid at startup. A volley interrupted before all releases loses the remaining shots.
export const SPECIALS={
  burst:{label:'速射ツバ',cost:40,startup:14,active:9,recovery:26,speed:14.8,life:45,radius:6,damage:7,hitstun:16,blockstun:9,push:12,chip:1,offset:49,vy:0,gravity:0},
  rain:{label:'ツバの雨',cost:45,startup:22,active:17,recovery:31,speed:6.3,life:91,radius:5,damage:5,hitstun:15,blockstun:8,push:10,chip:1,offset:55,vy:-8,gravity:.28},
  fan:{label:'拡散ツバ',cost:35,startup:16,active:1,recovery:32,speed:8.8,life:75,radius:5,damage:4,hitstun:14,blockstun:8,push:10,chip:1,offset:49,vy:0,gravity:0}
};
export const MOVES={
  normal:{label:'直ツバ',startup:10,active:1,recovery:21,speed:9.4,life:62,radius:5,damage:10,hitstun:17,blockstun:10,push:14,chip:1,offset:49,vy:0,gravity:0},
  low:{label:'低ツバ',startup:15,active:1,recovery:29,speed:7.9,life:62,radius:4,damage:12,hitstun:20,blockstun:12,push:15,chip:1,offset:11,vy:0,gravity:0},
  high:{label:'山なりツバ',startup:21,active:1,recovery:32,speed:6.1,life:74,radius:7,damage:17,hitstun:25,blockstun:15,push:20,chip:2,offset:55,vy:-7,gravity:.30},
  ...SPECIALS
};
const character=id=>CHARACTERS.find(c=>c.id===id)||CHARACTERS[0];
const readyFighter=(id,index,wins=0)=>{
  const c=character(id);return {character:c.id,index,x:index?W-140:140,y:0,vx:0,vy:0,facing:index?-1:1,hp:c.hp,maxHP:c.hp,state:'idle',stateFrame:0,attack:null,stun:0,guarding:false,crouching:false,wins,meter:MAX_METER,maxMeter:MAX_METER,lastSpecial:false,attackBuffer:null,attackBufferLeft:0};
};
const AI={easy:{reaction:24,period:17,defend:.43,attack:.52,special:.08},normal:{reaction:15,period:10,defend:.67,attack:.72,special:.17},hard:{reaction:8,period:6,defend:.86,attack:.87,special:.24}};
export function newMatch({p1='sulfur',p2='rose',mode='cpu',difficulty='normal',seed=1}={}){
  return {fighters:[readyFighter(p1,0),readyFighter(p2,1)],projectiles:[],phase:'intro',phaseFrame:0,time:TIME,timeFrames:TIME*FPS,round:1,roundWinner:null,winner:null,frame:0,tick:0,hitstop:0,events:[],mode,difficulty:AI[difficulty]?difficulty:'normal',rng:Number(seed)>>>0||1,serial:0,ai:{history:[],input:{},next:0},lastHit:null};
}
function emit(s,type,extra={}){s.events.push({type,...extra});}
function random(s){let x=s.rng;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0;return s.rng/4294967296;}
function state(f,name){if(f.state!==name){f.state=name;f.stateFrame=0;}}
function face(s){for(let i=0;i<2;i++){const f=s.fighters[i],o=s.fighters[1-i];if(!f.attack&&Math.abs(o.x-f.x)>1)f.facing=o.x>f.x?1:-1;}}
function attackChoice(input){
  if(input.low)return 'low';
  if(input.high)return 'high';
  if(input.normal)return 'normal';
  return null;
}
const charge=(f,amount)=>{f.meter=clamp(f.meter+amount,0,f.maxMeter);};
function launch(s,f){
  const kind=f.attack,m=MOVES[kind],c=character(f.character),elapsed=f.stateFrame-m.startup;
  const air=f.y>0;
  let variants=[];
  if(kind==='burst'&&[0,4,8].includes(elapsed))variants=[{vy:[0,-.25,.25][elapsed/4]}];
  else if(kind==='rain'&&[0,4,8,12,16].includes(elapsed)){
    const i=elapsed/4;
    // Five separate arcs: near, far, then intermediate distances.
    variants=[{speed:[4.5,7.6,5.7,7,6.4][i],vy:[-6.8,-10.2,-8,-9.6,-8.7][i]}];
  }else if(kind==='fan'&&elapsed===0){
    const angles=air?[-.45,-.22,0,.22,.45]:[-.50,-.26,0,.09,.22];
    variants=angles.map(a=>({speed:m.speed*Math.cos(a),vy:m.speed*Math.sin(a)}));
  }else if(!m.cost&&elapsed===0){
    variants=[kind==='low'&&air?{offset:37,vy:2.15,gravity:.015}:{}];
  }
  for(const v of variants){
    const offset=v.offset??(kind==='fan'&&!air?22:m.offset),x=f.x+f.facing*23,y=GROUND-f.y-offset;
    s.projectiles.push({id:++s.serial,owner:f.index,x,y,vx:(v.speed??m.speed)*c.spit*f.facing,vy:v.vy??m.vy,gravity:v.gravity??m.gravity,kind,radius:m.radius,age:0,damage:Math.max(1,Math.round(m.damage*c.power))});
  }
  if(variants.length&&elapsed===0)emit(s,m.cost?'special':'spit',{player:f.index,x:f.x+f.facing*23,y:GROUND-f.y-(variants[0].offset??(kind==='fan'&&!air?22:m.offset)),kind});
}
function pressAttack(s,f,kind){
  const m=MOVES[kind];
  f.attackBuffer=null;f.attackBufferLeft=0;
  if(m.cost&&f.meter+1e-9<m.cost){emit(s,'nometer',{player:f.index,kind});return false;}
  if(m.cost)charge(f,-m.cost);
  f.attack=kind;f.state='attack';f.stateFrame=0;
  f.guarding=false;f.crouching=f.y===0&&(kind==='low'||kind==='fan');f.vx=0;f.vy=0;
  emit(s,'attack',{player:f.index,x:f.x,y:GROUND-f.y,kind});return true;
}
function bufferInput(s,f,input){
  if(input.special&&!f.lastSpecial){
    // Sample the command direction on the edge, including during hitstop.
    const kind=Object.hasOwn(SPECIALS,input.specialKind)?input.specialKind:input.up&&!input.down?'rain':input.down&&!input.up?'fan':'burst';
    if(f.meter+1e-9<MOVES[kind].cost)emit(s,'nometer',{player:f.index,kind});
    else{f.attackBuffer=kind;f.attackBufferLeft=BUFFER;}
  }
  f.lastSpecial=!!input.special;
  // Normal moves may repeat when held. Do not overwrite a buffered special.
  const choice=attackChoice(input);
  if(choice&&!(f.attackBufferLeft>0&&SPECIALS[f.attackBuffer])){f.attackBuffer=choice;f.attackBufferLeft=BUFFER;}
}
function flightMotion(f,c,direction,vertical,factor){
  const norm=direction&&vertical?Math.SQRT1_2:1;
  f.vx=direction*c.speed*c.flight*factor*norm;
  f.vy=vertical*c.speed*c.flight*factor*norm;
}
function moveFighter(s,f,input){
  const grounded=f.y<=0,c=character(f.character),direction=Number(!!input.right)-Number(!!input.left),vertical=Number(!!input.up)-Number(!!input.down);
  const airborne=(!grounded||vertical>0),back=direction===-f.facing;
  charge(f,s.mode==='training'?METER_REGEN*2:METER_REGEN);
  if(f.stun>0){
    --f.stun;++f.stateFrame;f.vx*=.74;f.vy=0;
    // Retain the guard posture during stun, but allow the correct high/low choice.
    if(f.state==='block'){f.crouching=grounded&&!!input.down;f.guarding=true;}
    else f.guarding=false;
  }else if(f.attack){
    const m=MOVES[f.attack];
    f.state='attack';f.stateFrame++;f.guarding=false;f.crouching=grounded&&(f.attack==='low'||f.attack==='fan');
    if(f.stateFrame>=m.startup&&f.stateFrame<m.startup+m.active)launch(s,f);
    if(airborne)flightMotion(f,c,direction,vertical,.58);
    else{f.vx=0;f.vy=0;}
    if(f.stateFrame>=m.startup+m.active+m.recovery){
      f.attack=null;state(f,grounded?'idle':'fly');f.crouching=false;
    }
  }else{
    ++f.stateFrame;
    f.crouching=grounded&&vertical<=0&&!!input.down;
    f.guarding=!!input.guard||back;
    if(f.attackBufferLeft>0&&!input.guard&&pressAttack(s,f,f.attackBuffer)){
      if(airborne)flightMotion(f,c,direction,vertical,.58);
    }else if(airborne){
      f.crouching=false;state(f,f.guarding?'guard':'fly');
      flightMotion(f,c,direction,vertical,f.guarding?.53:1);
    }else if(f.crouching){state(f,f.guarding?'guard':'crouch');f.vx=f.vy=0;}
    else if(input.guard){state(f,'guard');f.vx=f.vy=0;}
    else if(direction){state(f,f.guarding?'guard':'walk');f.vx=direction*c.speed*(back?.79:1);f.vy=0;}
    else{state(f,'idle');f.vx=f.vy=0;}
  }
  f.x=clamp(f.x+f.vx,EDGE,W-EDGE);
  f.y=clamp(f.y+f.vy,0,MAX_ALTITUDE);
  if(f.y===0&&f.vy<0||f.y===MAX_ALTITUDE&&f.vy>0)f.vy=0;
  if(f.y>0){f.crouching=false;if(grounded)emit(s,'jump',{player:f.index,x:f.x,y:GROUND});}
  else if(f.state==='fly')state(f,input.down?'crouch':'idle');
  f.attackBufferLeft=Math.max(0,f.attackBufferLeft-1);
}
function separate(s){
  let [a,b]=s.fighters;
  if(Math.abs(a.y-b.y)>=61)return;
  if(a.x>b.x)[a,b]=[b,a];
  if(b.x-a.x>=PUSH)return;
  const mid=(a.x+b.x)/2;
  a.x=clamp(mid-PUSH/2,EDGE,W-EDGE-PUSH);b.x=a.x+PUSH;
}
function snapshot(s){
  return {fighters:s.fighters.map(f=>({x:f.x,y:f.y,vx:f.vx,vy:f.vy,facing:f.facing,hp:f.hp,maxHP:f.maxHP,meter:f.meter,attack:f.attack,state:f.state,stateFrame:f.stateFrame,crouching:f.crouching,stun:f.stun})),projectiles:s.projectiles.map(p=>({owner:p.owner,x:p.x,y:p.y,vx:p.vx,vy:p.vy,gravity:p.gravity,kind:p.kind,age:p.age}))};
}
function cpuInput(s){
  const a=s.ai,level=AI[s.difficulty];
  a.history.push(snapshot(s));if(a.history.length>level.reaction+1)a.history.shift();
  if(s.tick<a.next)return {...a.input,special:false};
  a.next=s.tick+level.period+Math.floor(random(s)*4);
  if(a.history.length<=level.reaction){a.input={};return a.input;}
  const old=a.history[0],f=old.fighters[1],o=old.fighters[0],dir=o.x>f.x?1:-1,dist=Math.abs(o.x-f.x),out={};
  const go=d=>{out[d>0?'right':'left']=true;};
  // Only react to stale observations. Known projectiles can be extrapolated,
  // but unobserved attacks and current player input remain unknown to the CPU.
  const threats=old.projectiles.filter(p=>p.owner===0).map(p=>{
    const m=MOVES[p.kind],dx=f.x-p.x,t=dx/p.vx;
    if(t<0||t>level.reaction+level.period+10||t+p.age>m.life)return null;
    const y=p.y+p.vy*t+.5*(p.gravity??m.gravity)*t*t;
    if(y<GROUND-f.y-77||y>GROUND-f.y+7)return null;
    return {...p,t:t-level.reaction};
  }).filter(Boolean).filter(p=>p.t>=-7).sort((p,q)=>p.t-q.t);
  if(threats.length&&random(s)<level.defend){
    const threat=threats[0];
    if((threat.kind==='normal'||threat.kind==='burst')&&f.y===0){
      // Crouching under straight shots is a stronger response than chip damage.
      out.down=true;
      if(dist<370&&random(s)<(s.difficulty==='hard'?.62:s.difficulty==='normal'?.34:.10))out.low=true;
      else out.guard=true;
    }else if(threat.kind==='low'&&threat.t>4&&f.y===0&&random(s)<.47)out.up=true;
    else if(f.y>0&&threat.t>8&&random(s)<.33){
      if(threat.vy>=0&&f.y<MAX_ALTITUDE-40)out.up=true;
      else out.down=true;
    }else{out.guard=true;out.down=f.y===0&&threat.kind==='low';}
    a.input=out;return out;
  }
  // Read a visible windup just as a human would. A dedicated crouching
  // counter keeps high-level opponents from blindly trading straight spit.
  if(f.y===0&&o.y===0&&(o.attack==='normal'||o.attack==='burst')&&dist<440&&random(s)<level.defend){
    out.down=true;
    if(random(s)<(s.difficulty==='hard'?.84:s.difficulty==='normal'?.55:.17))out.low=true;
    else out.guard=true;
    a.input=out;return out;
  }
  const altitude=o.y-f.y;
  // Match the foe's height, except when an intentional offset allows a rain
  // or downward shot. At high altitude, remain able to descend and re-engage.
  if(altitude>26)out.up=true;
  else if(altitude<-28)out.down=true;
  else if(f.y===0&&o.y>8&&random(s)<.12&&dist>120)out.up=true;
  if(f.hp/f.maxHP>o.hp/o.maxHP+.18&&dist<125&&random(s)<.3)go(-dir);
  else if(dist>295)go(dir);
  else if(dist<86&&random(s)<.42)go(-dir);
  else if(random(s)<.24)go(dir);
  const busy=f.attack?MOVES[f.attack].startup+MOVES[f.attack].active+MOVES[f.attack].recovery-f.stateFrame:f.stun;
  if(busy<=level.reaction+BUFFER&&f.meter>=35&&dist<420&&random(s)<level.special){
    const r=random(s);
    if(f.meter>=45&&dist>175&&altitude>-45&&r<.30){out.up=true;delete out.down;}
    else if(r<.60||f.meter<40){out.down=true;delete out.up;}
    else if(f.meter>=40){delete out.up;delete out.down;}
    out.special=true;
  }else if(random(s)<level.attack&&dist<510){
    const r=random(s);
    // Attack at the target's observed height; low spit slopes down in flight.
    const kind=altitude>65?'high':altitude<-35?'low':dist<145?(r<.68?'normal':'low'):o.crouching&&o.y===0?(r<.55?'low':'high'):r<.68?'normal':r<.87?'low':'high';
    out[kind]=true;
  }
  a.input=out;return out;
}
// Distance of simultaneous moving centers, avoiding tunneling across the other
// projectile even when two fast shots exchange x ordering within a tick.
function collideShots(p,q){
  const x=p.oldX-q.oldX,y=p.oldY-q.oldY,dx=(p.x-p.oldX)-(q.x-q.oldX),dy=(p.y-p.oldY)-(q.y-q.oldY);
  const t=dx*dx+dy*dy?clamp(-(x*dx+y*dy)/(dx*dx+dy*dy),0,1):0;
  return (x+dx*t)**2+(y+dy*t)**2<=(p.radius+q.radius)**2;
}
// Slab intersection of the projectile segment with a radius-expanded hurtbox.
function sweep(p,x0,x1,y0,y1){
  let lo=0,hi=1;
  for(const [start,d,min,max] of [[p.oldX,p.x-p.oldX,x0-p.radius,x1+p.radius],[p.oldY,p.y-p.oldY,y0-p.radius,y1+p.radius]]){
    if(Math.abs(d)<1e-9){if(start<min||start>max)return false;continue;}
    const a=(min-start)/d,b=(max-start)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi)return false;
  }
  return true;
}
function resolveHit(s,p,f){
  const m=MOVES[p.kind],low=p.kind==='low',high=p.kind==='high'||p.kind==='rain';
  const block=f.guarding&&(f.y>0||(!low||f.crouching)&&(!high||!f.crouching))&&f.state!=='hit';
  const dealt=block?Math.min(m.chip,Math.max(0,f.hp-1)):Math.min(f.hp,p.damage);
  f.hp-=dealt;charge(s.fighters[p.owner],m.cost?.35:block?1:3);charge(f,block?.8:1.8);f.attack=null;f.state=block?'block':'hit';f.stateFrame=0;f.stun=block?m.blockstun:m.hitstun;
  f.vx=Math.sign(p.vx)*m.push*(block?.13:.21);f.vy=0;
  if(!block){f.guarding=false;f.attackBuffer=null;f.attackBufferLeft=0;}
  const type=block?'block':'hit';s.lastHit={type,kind:p.kind,player:f.index,frame:s.frame};
  s.hitstop=Math.max(s.hitstop,block?3:5);
  emit(s,type,{x:p.x,y:p.y,player:f.index,kind:p.kind,damage:dealt});
}
function projectiles(s){
  const list=s.projectiles,dead=new Set();
  for(const p of list){p.oldX=p.x;p.oldY=p.y;p.age++;p.x+=p.vx;p.y+=p.vy;p.vy+=p.gravity??MOVES[p.kind].gravity;if(p.y<9){p.y=9;p.vy=Math.max(0,p.vy);}}
  for(let i=0;i<list.length;i++){
    const p=list[i];if(dead.has(p.id))continue;
    for(let j=i+1;j<list.length;j++){
      const q=list[j];if(p.owner===q.owner||dead.has(q.id)||!collideShots(p,q))continue;
      dead.add(p.id);dead.add(q.id);s.hitstop=Math.max(s.hitstop,2);
      emit(s,'clash',{x:(p.x+q.x)/2,y:(p.y+q.y)/2,kind:p.kind});break;
    }
  }
  // A simultaneous release remains valid even if its owner takes a hit this tick.
  for(const p of list){
    if(dead.has(p.id))continue;
    const f=s.fighters[1-p.owner],feet=GROUND-f.y,height=f.crouching?35:70,hw=f.crouching?22:20;
    if(sweep(p,f.x-hw,f.x+hw,feet-height,feet)){
      dead.add(p.id);if(f.hp>0)resolveHit(s,p,f);continue;
    }
    if(p.age>=MOVES[p.kind].life||p.x<-15||p.x>W+15||p.y>GROUND+2)dead.add(p.id);
  }
  s.projectiles=list.filter(p=>!dead.has(p.id));
}
function finish(s,winner,reason){
  s.roundWinner=winner;s.phaseFrame=0;s.projectiles=[];
  if(winner>=0){const victor=s.fighters[winner];victor.wins++;}
  for(const f of s.fighters){f.vx=f.vy=0;f.attack=null;if(f.hp<=0)state(f,'ko');}
  const match=s.fighters.some(f=>f.wins>=2);
  s.phase=match?'matchEnd':'roundEnd';s.winner=match?s.fighters.findIndex(f=>f.wins>=2):null;
  emit(s,'ko',{player:winner,x:W/2,y:GROUND-85,reason});
  if(match)emit(s,'win',{player:s.winner,x:W/2,y:GROUND-120});
}
export function nextRound(s){
  if(s.phase!=='roundEnd')return false;
  if(s.roundWinner!==-1)s.round++;
  s.fighters=s.fighters.map((f,i)=>readyFighter(f.character,i,f.wins));
  s.phase='intro';s.phaseFrame=0;s.time=TIME;s.timeFrames=TIME*FPS;
  s.projectiles=[];s.hitstop=0;s.roundWinner=null;s.winner=null;s.lastHit=null;s.ai={history:[],input:{},next:0};
  s.events=[];return true;
}
export function step(s,input1={},input2={}){
  s.events.length=0;s.frame++;
  if(s.phase==='roundEnd'||s.phase==='matchEnd'){s.phaseFrame++;return s;}
  if(s.phase==='intro'){
    if(++s.phaseFrame>=90){s.phase='fight';s.phaseFrame=0;emit(s,'round',{round:s.round,x:W/2,y:140});}
    return s;
  }
  if(s.hitstop>0){
    s.fighters.forEach((f,i)=>bufferInput(s,f,i===0?input1??{}:s.mode==='cpu'?{...s.ai.input,special:false}:input2??{}));
    s.hitstop--;return s;
  }
  s.tick++;s.phaseFrame++;
  const controls=[input1??{},s.mode==='cpu'?cpuInput(s):input2??{}];
  face(s);s.fighters.forEach((f,i)=>{bufferInput(s,f,controls[i]);moveFighter(s,f,controls[i]);});separate(s);face(s);projectiles(s);
  if(s.mode==='training'){
    for(const f of s.fighters)if(f.hp<=0)f.hp=f.maxHP;
    return s;
  }
  if(s.timeFrames>0)s.timeFrames--;
  s.time=Math.ceil(s.timeFrames/FPS);
  const [a,b]=s.fighters;
  if(a.hp<=0||b.hp<=0)finish(s,a.hp===b.hp?-1:a.hp<=0?1:0,'ko');
  else if(s.timeFrames===0){const d=a.hp*b.maxHP-b.hp*a.maxHP;finish(s,d===0?-1:d>0?0:1,'time');}
  return s;
}
