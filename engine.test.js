import test from 'node:test';
import assert from 'node:assert/strict';
import {W,GROUND,FPS,TIME,MAX_ALTITUDE,MAX_METER,CHARACTERS,MOVES,SPECIALS,newMatch,nextRound,step} from './engine.js';
const run=(s,n,a={},b={})=>{for(let i=0;i<n;i++)step(s,typeof a==='function'?a(s,i):a,typeof b==='function'?b(s,i):b);return s;};
const start=(config={})=>run(newMatch({p1:'sulfur',p2:'sulfur',mode:'versus',...config}),90);
const shots=s=>s.events.filter(e=>e.type==='spit');
const damage=(s,i)=>s.fighters[i].maxHP-s.fighters[i].hp;
test('intro lasts ninety fixed ticks, without moving the fighters or spending the combat timer',()=>{
  const s=newMatch({mode:'versus'}),x=s.fighters[0].x;
  run(s,89,{right:true,normal:true});
  assert.equal(s.phase,'intro');assert.equal(s.fighters[0].x,x);assert.equal(s.projectiles.length,0);
  run(s,1);assert.equal(s.phase,'fight');assert.equal(s.events[0].type,'round');
  run(s,FPS);assert.equal(s.time,TIME-1);
});
test('three spit types release once at their listed startup frame, with separate recovery',()=>{
  for(const [kind,m] of Object.entries(MOVES).filter(([,m])=>!m.cost)){
    const s=start();step(s,{[kind]:true});
    assert.equal(s.fighters[0].stateFrame,0);assert.equal(s.projectiles.length,0);
    run(s,m.startup-1);assert.equal(s.projectiles.length,0);
    step(s);assert.equal(s.projectiles.length,1);assert.equal(shots(s)[0].kind,kind);assert.equal(s.fighters[0].stateFrame,m.startup);
    run(s,m.active+m.recovery-1);assert.equal(s.fighters[0].attack,kind);
    step(s);assert.equal(s.fighters[0].attack,null);
  }
});
test('normal spit travels past a crouching bird and hits an exposed standing bird',()=>{
  const s=start(),q=start();
  run(s,80,(_,i)=>i?{}:{normal:true});
  run(q,80,(_,i)=>i?{}:{normal:true},{down:true});
  assert.equal(damage(s,1),MOVES.normal.damage);assert.equal(damage(q,1),0);
});
test('low spit defeats standing guard, standing guard covers overhead and crouching guard covers lows',()=>{
  const low=(b)=>{const s=start();s.fighters[1].x=320;run(s,90,(_,i)=>i?{}:{low:true},b);return s;};
  const a=low({guard:true}),b=low({guard:true,down:true});
  assert.equal(damage(a,1),MOVES.low.damage);assert.equal(damage(b,1),MOVES.low.chip);
  const high=(b)=>{const s=start();s.fighters[1].x=480;run(s,110,(_,i)=>i?{}:{high:true},b);return s;};
  const c=high({guard:true}),d=high({guard:true,down:true});
  assert.equal(damage(c,1),MOVES.high.chip);assert.equal(damage(d,1),MOVES.high.damage);
});
test('holding back while grounded also guards a straight shot',()=>{
  const s=start();run(s,94,(_,i)=>i?{}:{normal:true},{right:true});
  assert.equal(damage(s,1),MOVES.normal.chip);
});
test('holding up avoids a low shot and released directions hover in air',()=>{
  const s=start();s.fighters[1].x=320;
  run(s,95,(_,i)=>i?{}:{low:true},(_,i)=>({up:i>=16&&i<33}));
  assert.equal(damage(s,1),0);assert.ok(s.fighters[1].y>30);assert.equal(s.fighters[1].vy,0);
});
test('flight ascends, hovers and descends, respects bounds, lands into crouch and emits a single takeoff',()=>{
  const s=start();let jumps=0;
  for(let i=0;i<140;i++){step(s,{up:true});jumps+=s.events.filter(e=>e.type==='jump').length;}
  const f=s.fighters[0];assert.equal(jumps,1);assert.equal(f.y,MAX_ALTITUDE);assert.equal(f.state,'fly');
  run(s,70);assert.equal(f.y,MAX_ALTITUDE);assert.equal(f.vy,0);
  run(s,120,{down:true});assert.equal(f.y,0);assert.equal(f.state,'crouch');assert.equal(f.crouching,true);
  step(s,{up:true});assert.equal(f.state,'fly');assert.equal(f.crouching,false);assert.equal(s.events[0].type,'jump');
});
test('flight normalizes diagonal input and stays responsive during an airborne attack',()=>{
  const s=start(),q=start();
  run(s,20,{up:true});run(q,20,{up:true,right:true});
  const f=s.fighters[0],g=q.fighters[0];
  assert.ok(Math.abs(Math.hypot(g.x-140,g.y)-f.y)<1e-6);
  const before=g.y;step(q,{up:true,normal:true});run(q,12,{up:true,right:true});
  assert.ok(g.y>before);assert.equal(g.attack,'normal');assert.ok(q.projectiles.length>0);
  assert.ok(q.projectiles[0].y<GROUND-49);
});
test('air guard blocks a straight shot; airborne low spit angles down and can be guarded',()=>{
  const s=start();s.fighters[0].y=s.fighters[1].y=95;
  run(s,95,(_,i)=>i?{}:{normal:true},{guard:true});assert.equal(damage(s,1),MOVES.normal.chip);
  const q=start();q.fighters[0].y=100;q.fighters[1].y=20;q.fighters[1].x=340;
  step(q,{low:true});run(q,MOVES.low.startup);
  assert.ok(q.projectiles[0].vy>0);assert.ok(!q.fighters[0].crouching);
  run(q,90,{}, {guard:true});assert.equal(damage(q,1),MOVES.low.chip);
});
test('opposing simultaneous projectiles collide even across a shared tick without damaging either bird',()=>{
  let s=start();let clashes=0;
  for(let i=0;i<85;i++){step(s,{normal:i===0},{normal:i===0});clashes+=s.events.filter(e=>e.type==='clash').length;}
  assert.equal(clashes,1);assert.equal(s.projectiles.length,0);assert.equal(damage(s,0)+damage(s,1),0);
  s=start();s.projectiles=[{id:1,owner:0,kind:'normal',x:275,y:GROUND-49,vx:90,vy:0,radius:5,damage:10,age:2},{id:2,owner:1,kind:'normal',x:365,y:GROUND-49,vx:-90,vy:0,radius:5,damage:10,age:2}];
  step(s);assert.equal(s.projectiles.length,0);assert.equal(s.events[0].type,'clash');
});
test('hitstop freezes movement and countdown while preserving a brief button tap',()=>{
  const s=start();s.hitstop=4;
  const before=s.timeFrames,x=s.fighters[0].x;
  step(s,{right:true,normal:true});
  run(s,3);
  assert.equal(s.timeFrames,before);assert.equal(s.fighters[0].x,x);assert.equal(s.projectiles.length,0);
  step(s);assert.equal(s.fighters[0].attack,'normal');
});
test('inputs pressed at the end of recovery are buffered for five active ticks',()=>{
  const s=start();step(s,{normal:true});
  run(s,MOVES.normal.startup+MOVES.normal.active+MOVES.normal.recovery-3);
  step(s,{high:true});run(s,3);
  assert.equal(s.fighters[0].attack,'high');
});
test('a high-speed projectile cannot skip a hurtbox when it crosses in one tick',()=>{
  const s=start();s.projectiles=[{id:1,owner:0,kind:'normal',x:430,y:GROUND-49,vx:150,vy:0,radius:5,damage:10,age:0}];
  step(s);assert.equal(damage(s,1),10);
});
test('both birds stay in bounds with no grounded overlap and flip sides on flying across',()=>{
  const s=start();
  run(s,1000,{right:true},{left:true});
  assert.ok(s.fighters.every(f=>f.x>=0&&f.x<=W));assert.ok(Math.abs(s.fighters[0].x-s.fighters[1].x)>=40-1e-7);
  const f=s.fighters[0],b=s.fighters[1];f.x=280;b.x=320;
  run(s,80,{right:true,up:true});
  assert.ok(f.x>b.x);assert.equal(f.facing,-1);assert.equal(b.facing,1);
});
test('a guarded shot cannot chip KO',()=>{
  const s=start();s.fighters[1].hp=1;
  run(s,160,{normal:true},{guard:true});
  assert.equal(s.fighters[1].hp,1);assert.equal(s.phase,'fight');
});
test('timeout compares remaining HP percentage, draws replay the same round and two wins finish the match',()=>{
  const s=start({p2:'black'});
  s.fighters[0].hp=80;s.fighters[1].hp=90;s.timeFrames=1;step(s);
  assert.equal(s.phase,'roundEnd');assert.equal(s.roundWinner,0);assert.equal(s.fighters[0].wins,1);
  assert.ok(nextRound(s));assert.equal(s.round,2);assert.ok(s.fighters.every(f=>f.hp===f.maxHP));
  run(s,90);s.timeFrames=1;step(s);
  assert.equal(s.roundWinner,-1);assert.ok(nextRound(s));assert.equal(s.round,2);
  run(s,90);s.fighters[1].hp=1;s.timeFrames=1;step(s);
  assert.equal(s.phase,'matchEnd');assert.equal(s.winner,0);assert.equal(nextRound(s),false);
});
test('training never loses a round and resets HP after defeat',()=>{
  const s=start({mode:'training'});s.fighters[1].hp=1;s.timeFrames=1;
  run(s,180,{normal:true});assert.equal(s.phase,'fight');assert.equal(s.round,1);
  assert.equal(s.time,TIME);assert.ok(s.fighters[1].hp>0);
});
test('character tradeoffs remain meaningful and mirrored input is symmetric',()=>{
  assert.equal(CHARACTERS.length,3);
  assert.ok(CHARACTERS.find(c=>c.id==='rose').speed>CHARACTERS.find(c=>c.id==='black').speed);
  assert.ok(CHARACTERS.find(c=>c.id==='black').hp>CHARACTERS.find(c=>c.id==='rose').hp);
  for(const c of CHARACTERS){
    let s=start({p1:c.id,p2:c.id});run(s,22,{right:true},{left:true});
    assert.ok(Math.abs(s.fighters[0].x+s.fighters[1].x-W)<1e-6);
  }
});
test('CPU waits for delayed observations and identical seed/control sequences reproduce the same battle',()=>{
  const a=start({mode:'cpu',difficulty:'normal',seed:73}),b=start({mode:'cpu',difficulty:'normal',seed:73});
  for(let i=0;i<14;i++)step(a,{right:true});
  assert.equal(a.fighters[1].x,W-140);assert.equal(a.fighters[1].attack,null);
  run(b,14,{right:true});assert.deepEqual(a,b);
  for(let i=0;i<1800;i++){
    const input={left:i%40>35,right:i%120<17,up:i%123<20,down:i%123>=85,special:i%191===0,guard:i%71<8,high:i%240<45,normal:i%240>85};
    step(a,input);step(b,input);if(a.phase==='roundEnd'){nextRound(a);nextRound(b);}
  }
  assert.deepEqual(a,b);
});
test('special command captures direction at press and preserves it in the five-tick buffer',()=>{
  const s=start();step(s,{normal:true});
  run(s,MOVES.normal.startup+MOVES.normal.active+MOVES.normal.recovery-3);
  step(s,{up:true,special:true});run(s,3,{down:true});
  assert.equal(s.fighters[0].attack,'rain');
  const q=start();step(q,{special:true,specialKind:'fan',up:true});assert.equal(q.fighters[0].attack,'fan');
  const r=start();step(r,{special:true,up:true,down:true});assert.equal(r.fighters[0].attack,'burst');
});
test('specials launch the correct number, spacing and velocities, paying their cost once',()=>{
  const counts={burst:3,rain:5,fan:5};
  for(const [kind,m] of Object.entries(SPECIALS)){
    const s=start();s.fighters[0].y=115;s.fighters[1].x=604;
    step(s,{special:true,specialKind:kind});assert.equal(s.fighters[0].attack,kind);assert.equal(s.fighters[0].meter,MAX_METER-m.cost);
    run(s,m.startup-1);assert.equal(s.projectiles.length,0);
    step(s);assert.equal(s.events.filter(e=>e.type==='special').length,1);
    assert.equal(s.projectiles.length,kind==='fan'?5:1);
    run(s,m.active-1);
    assert.equal(s.projectiles.length,counts[kind]);
    assert.ok(s.projectiles.every(p=>p.kind===kind));
    assert.equal(new Set(s.projectiles.map(p=>p.id)).size,counts[kind]);
    if(kind==='burst')assert.equal(new Set(s.projectiles.map(p=>p.x)).size,3);
    if(kind==='rain')assert.ok(new Set(s.projectiles.map(p=>p.vx)).size===5&&s.projectiles.every(p=>p.gravity>0));
    if(kind==='fan')assert.ok(s.projectiles.some(p=>p.vy<0)&&s.projectiles.some(p=>p.vy>0));
    const meter=s.fighters[0].meter;run(s,2,{special:true,specialKind:kind});
    assert.ok(s.fighters[0].meter>=meter);assert.ok(s.fighters[0].meter<MAX_METER);
  }
});
test('special hold does not auto-repeat, and insufficient meter alerts once per press',()=>{
  const s=start();step(s,{special:true,down:true});assert.ok(s.fighters[0].crouching);
  run(s,180,{special:true,down:true});assert.equal(s.fighters[0].attack,null);assert.equal(s.serial,5);
  const q=start();q.fighters[0].meter=0;let denied=0;
  for(let i=0;i<20;i++){step(q,{special:true});denied+=q.events.filter(e=>e.type==='nometer').length;}
  assert.equal(denied,1);assert.equal(q.serial,0);assert.ok(q.fighters[0].meter>0);
  step(q);step(q,{special:true,down:true});assert.equal(q.events.filter(e=>e.type==='nometer'&&e.kind==='fan'&&e.player===0).length,1);
  run(q,2000);assert.equal(q.fighters[0].meter,MAX_METER);
});
test('special edge during hitstop survives release, and special hitstop moves neither fighters nor meter',()=>{
  const s=start();s.hitstop=4;step(s,{special:true,up:true});run(s,3,{down:true});
  assert.equal(s.fighters[0].meter,MAX_METER);
  step(s);assert.equal(s.fighters[0].attack,'rain');assert.equal(s.fighters[0].meter,MAX_METER-SPECIALS.rain.cost);
  const q=start();q.fighters[0].meter=10;q.fighters[0].y=205;
  run(q,2,{up:true});assert.equal(q.fighters[0].y,MAX_ALTITUDE);
});
test('CPU pursues airborne opponent with delayed reaction, and uses specials only within resource limits',()=>{
  const s=start({mode:'cpu',difficulty:'hard',seed:24});let specials=0,maxY=0;
  for(let i=0;i<2400&&s.phase==='fight';i++){
    step(s,{up:i<70||i%320<80,down:i%320>230,normal:i%151>75,high:i%173<37});
    maxY=Math.max(maxY,s.fighters[1].y);
    specials+=s.events.filter(e=>e.type==='special'&&e.player===1).length;
    assert.ok(s.fighters[1].meter>=0&&s.fighters[1].meter<=MAX_METER);
  }
  assert.ok(maxY>90);assert.ok(specials>0);
});
test('hard CPU counters straight-spit spam, while easy CPU remains beatable with legal moves',()=>{
  function play(difficulty){
    const s=start({mode:'cpu',p2:'rose',difficulty,seed:2});
    for(let i=0;i<14000&&s.phase!=='matchEnd';i++){
      step(s,{normal:true});if(s.phase==='roundEnd')nextRound(s);
    }return s;
  }
  assert.equal(play('hard').winner,1);assert.equal(play('easy').winner,0);
});
