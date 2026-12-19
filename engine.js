// Deterministic combat. Positions use 640 × 360 world pixels; velocity is per tick.
export const W=640, H=360, GROUND=302, FPS=60, TIME=60;
const EDGE=36, PUSH=40, GRAVITY=.53;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const CHARACTERS=[
  {id:'sulfur',name:'キバタン',description:'バランス型。白い羽と黄色い冠羽。',color:'#fff4c8',crest:'#f1d254',hp:100,speed:3.1,spit:1,power:1,jump:9.7},
  {id:'rose',name:'クルマサカオウム',description:'俊敏型。ツバが速く、身軽。',color:'#ffc5bf',crest:'#e66c69',hp:90,speed:3.65,spit:1.13,power:.87,jump:10.2},
  {id:'black',name:'アカオクロオウム',description:'重量型。体力と一発が強い。',color:'#666477',crest:'#d55752',hp:116,speed:2.55,spit:.89,power:1.17,jump:9.2},
];
export const MOVES={
  normal:{label:'直ツバ',startup:10,active:1,recovery:21,speed:9.4,life:62,radius:5,damage:10,hitstun:17,blockstun:10,push:14,chip:1,offset:49,vy:0,gravity:0},
  low:{label:'低ツバ',startup:15,active:1,recovery:29,speed:7.9,life:62,radius:4,damage:12,hitstun:20,blockstun:12,push:15,chip:1,offset:11,vy:0,gravity:0},
  high:{label:'山なりツバ',startup:21,active:1,recovery:32,speed:6.1,life:74,radius:7,damage:17,hitstun:25,blockstun:15,push:20,chip:2,offset:55,vy:-7,gravity:.30}
};
const character=id=>CHARACTERS.find(c=>c.id===id)||CHARACTERS[0];
const readyFighter=(id,index,wins=0)=>{
  const c=character(id);return {character:c.id,index,x:index?W-140:140,y:0,vx:0,vy:0,facing:index?-1:1,hp:c.hp,maxHP:c.hp,state:'idle',stateFrame:0,attack:null,stun:0,guarding:false,crouching:false,wins,lastUp:false,jumpBuffer:0,attackBuffer:null,attackBufferLeft:0};
};
const AI={easy:{reaction:24,period:17,defend:.47,attack:.59},normal:{reaction:15,period:10,defend:.73,attack:.78},hard:{reaction:8,period:6,defend:.92,attack:.9}};
export function newMatch({p1='sulfur',p2='rose',mode='cpu',difficulty='normal',seed=1}={}){
  return {fighters:[readyFighter(p1,0),readyFighter(p2,1)],projectiles:[],phase:'intro',phaseFrame:0,time:TIME,timeFrames:TIME*FPS,round:1,roundWinner:null,winner:null,frame:0,tick:0,hitstop:0,events:[],mode,difficulty:AI[difficulty]?difficulty:'normal',rng:Number(seed)>>>0||1,serial:0,ai:{history:[],input:{},next:0},lastHit:null};
}
function emit(s,type,extra={}){s.events.push({type,...extra});}
function random(s){let x=s.rng;x^=x<<13;x^=x>>>17;x^=x<<5;s.rng=x>>>0;return s.rng/4294967296;}
function state(f,name){if(f.state!==name){f.state=name;f.stateFrame=0;}}
function face(s){for(let i=0;i<2;i++){const f=s.fighters[i],o=s.fighters[1-i];if(!f.attack&&Math.abs(o.x-f.x)>1)f.facing=o.x>f.x?1:-1;}}
function attackChoice(f,input){
  if(input.low&&f.y===0)return 'low';
  if(input.high)return 'high';
  if(input.normal)return 'normal';
  return null;
}
function launch(s,f){
  const kind=f.attack,m=MOVES[kind],c=character(f.character),x=f.x+f.facing*23,y=GROUND-f.y-m.offset;
  const p={id:++s.serial,owner:f.index,x,y,vx:m.speed*c.spit*f.facing,vy:m.vy,kind,radius:m.radius,age:0,damage:Math.round(m.damage*c.power)};
  s.projectiles.push(p);emit(s,'spit',{player:f.index,x,y,kind});
}
function pressAttack(s,f,kind){
  f.attack=kind;f.state='attack';f.stateFrame=0;f.attackBuffer=null;f.attackBufferLeft=0;
  f.guarding=false;f.crouching=kind==='low';f.vx*=.15;
  emit(s,'attack',{player:f.index,x:f.x,y:GROUND-f.y,kind});
}
function bufferInput(f,input){
  if(input.up&&!f.lastUp)f.jumpBuffer=5;
  f.lastUp=!!input.up;
  const choice=attackChoice(f,input);
  if(choice){f.attackBuffer=choice;f.attackBufferLeft=5;}
}
function moveFighter(s,f,input){
  const grounded=f.y<=0,c=character(f.character),direction=Number(!!input.right)-Number(!!input.left);
  if(f.stun>0){
    --f.stun;++f.stateFrame;f.vx*=.74;
    if(f.state==='block'&&grounded){f.crouching=!!input.down;f.guarding=true;}
    else f.guarding=false;
  }else if(f.attack){
    const m=MOVES[f.attack];
    f.state='attack';f.stateFrame++;f.guarding=false;f.crouching=f.attack==='low';
    if(f.stateFrame===m.startup)launch(s,f);
    f.vx*=grounded?.25:.96;
    if(f.stateFrame>=m.startup+m.active+m.recovery){
      f.attack=null;state(f,grounded?'idle':'jump');f.crouching=false;
    }
  }else{
    ++f.stateFrame;
    f.crouching=grounded&&!!input.down;
    const back=direction===-f.facing;
    f.guarding=grounded&&(!!input.guard||back);
    if(grounded&&f.jumpBuffer>0&&!input.down&&!input.guard){
      f.y=.01;f.vy=c.jump;f.vx=direction*c.speed;f.crouching=false;f.guarding=false;f.jumpBuffer=0;
      state(f,'jump');emit(s,'jump',{player:f.index,x:f.x,y:GROUND});
    }else if(f.attackBufferLeft>0&&(!input.guard)&&(f.attackBuffer!=='low'||grounded)){
      pressAttack(s,f,f.attackBuffer);
    }else if(f.y>0){
      f.guarding=f.crouching=false;state(f,'jump');
      if(direction)f.vx=f.vx*.90+c.speed*direction*.10;
    }else if(f.crouching){state(f,f.guarding?'guard':'crouch');f.vx=0;}
    else if(input.guard){state(f,'guard');f.vx=0;}
    else if(direction){state(f,'walk');f.vx=direction*c.speed*(back?.79:1);}
    else{state(f,'idle');f.vx=0;}
  }
  f.x=clamp(f.x+f.vx,EDGE,W-EDGE);
  if(f.y>0||f.vy>0){f.y+=f.vy;f.vy-=GRAVITY;if(f.y<=0){f.y=0;f.vy=0;if(f.state==='jump')state(f,'idle');}}
  f.jumpBuffer=Math.max(0,f.jumpBuffer-1);f.attackBufferLeft=Math.max(0,f.attackBufferLeft-1);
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
  return {fighters:s.fighters.map(f=>({x:f.x,y:f.y,facing:f.facing,hp:f.hp,maxHP:f.maxHP,attack:f.attack,state:f.state,stateFrame:f.stateFrame,crouching:f.crouching})),projectiles:s.projectiles.map(p=>({owner:p.owner,x:p.x,y:p.y,vx:p.vx,vy:p.vy,kind:p.kind,age:p.age}))};
}
function cpuInput(s){
  const a=s.ai,level=AI[s.difficulty];
  a.history.push(snapshot(s));if(a.history.length>level.reaction+1)a.history.shift();
  if(s.tick<a.next)return a.input;
  a.next=s.tick+level.period+Math.floor(random(s)*4);
  if(a.history.length<=level.reaction){a.input={};return a.input;}
  const old=a.history[0],f=old.fighters[1],o=old.fighters[0],dir=o.x>f.x?1:-1,dist=Math.abs(o.x-f.x),out={};
  const go=d=>{out[d>0?'right':'left']=true;};
  // Decisions use delayed observations. Project known hostile spit trajectories
  // forward by the reaction delay to account for travel, not future player input.
  const threats=old.projectiles.filter(p=>p.owner===0).map(p=>{
    const m=MOVES[p.kind],dx=f.x-p.x,t=dx/p.vx;
    if(t<0||t>level.reaction+level.period+9||t+p.age>m.life)return null;
    const y=p.y+p.vy*t+.5*m.gravity*t*t;
    if(y<GROUND-f.y-77||y>GROUND-f.y+7)return null;
    return {...p,t:t-level.reaction};
  }).filter(Boolean).filter(p=>p.t>=-7).sort((p,q)=>p.t-q.t);
  if(threats.length&&random(s)<level.defend){
    const threat=threats[0];
    if(threat.kind==='normal'&&f.y===0){
      // A straight shot passes over a crouched bird. Experienced CPU opponents
      // can answer with low spit instead of repeatedly paying chip damage.
      out.down=true;
      if(dist<440&&random(s)<(s.difficulty==='hard'?.82:s.difficulty==='normal'?.55:.18))out.low=true;
      else out.guard=true;
    }else if(threat.kind==='low'&&random(s)<.35&&threat.t>4&&f.y===0)out.up=true;
    else{out.guard=true;out.down=threat.kind==='low';}
    a.input=out;return out;
  }
  if(f.hp/f.maxHP>o.hp/o.maxHP+.18&&dist<150&&random(s)<.35)go(-dir);
  else if(dist>350)go(dir);
  else if(dist<82&&random(s)<.46)go(-dir);
  else if(random(s)<.28)go(dir);
  if(random(s)<level.attack&&dist<510){
    const r=random(s);const kind=dist<145?(r<.6?'normal':'low'):dist>255?(r<.47?'high':r<.8?'normal':'low'):(r<.34?'high':r<.70?'low':'normal');
    out[kind]=true;
  }else if(random(s)<.12&&dist<260)out.up=true;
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
  const m=MOVES[p.kind],low=p.kind==='low',high=p.kind==='high';
  const block=f.guarding&&f.y<=0&&(!low||f.crouching)&&(!high||!f.crouching)&&f.state!=='hit';
  const dealt=block?Math.min(m.chip,Math.max(0,f.hp-1)):Math.min(f.hp,p.damage);
  f.hp-=dealt;f.attack=null;f.state=block?'block':'hit';f.stateFrame=0;f.stun=block?m.blockstun:m.hitstun;
  f.vx=Math.sign(p.vx)*m.push*(block?.13:.21);
  if(!block){f.guarding=false;f.attackBuffer=null;f.attackBufferLeft=0;}
  const type=block?'block':'hit';s.lastHit={type,kind:p.kind,player:f.index,frame:s.frame};
  s.hitstop=Math.max(s.hitstop,block?3:5);
  emit(s,type,{x:p.x,y:p.y,player:f.index,kind:p.kind,damage:dealt});
}
function projectiles(s){
  const list=s.projectiles,dead=new Set();
  for(const p of list){p.oldX=p.x;p.oldY=p.y;p.age++;p.x+=p.vx;p.y+=p.vy;p.vy+=MOVES[p.kind].gravity;}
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
    s.fighters.forEach((f,i)=>bufferInput(f,i===0?input1??{}:s.mode==='cpu'?s.ai.input:input2??{}));
    s.hitstop--;return s;
  }
  s.tick++;s.phaseFrame++;
  const controls=[input1??{},s.mode==='cpu'?cpuInput(s):input2??{}];
  face(s);s.fighters.forEach((f,i)=>{bufferInput(f,controls[i]);moveFighter(s,f,controls[i]);});separate(s);face(s);projectiles(s);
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
