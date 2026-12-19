import test from 'node:test';
import assert from 'node:assert/strict';
import {W,GROUND,FPS,TIME,CHARACTERS,MOVES,newMatch,nextRound,step} from './engine.js';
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
  for(const [kind,m] of Object.entries(MOVES)){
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
test('a timed jump avoids low projectiles while airborne',()=>{
  const s=start();s.fighters[1].x=320;
  run(s,95,(_,i)=>i?{}:{low:true},(_,i)=>({up:i===23}));
  assert.equal(damage(s,1),0);
});
test('one jump for a held up control and no duplicate jumping in midair',()=>{
  const s=start();let jumps=0,max=0;
  for(let i=0;i<140;i++){step(s,{up:true});jumps+=s.events.filter(e=>e.type==='jump').length;max=Math.max(max,s.fighters[0].y);}
  assert.equal(jumps,1);assert.equal(s.fighters[0].y,0);assert.ok(max>70&&max<120);
  step(s,{});step(s,{up:true});assert.equal(s.fighters[0].state,'jump');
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
test('both birds stay in bounds with no grounded overlap and flip sides on jumping across',()=>{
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
    const input={left:i%40>35,right:i%120<17,up:i%123===0,guard:i%71<8,high:i%240<45,normal:i%240>85};
    step(a,input);step(b,input);if(a.phase==='roundEnd'){nextRound(a);nextRound(b);}
  }
  assert.deepEqual(a,b);
});
test('hard CPU counters straight-spit spam but varied play can win with legal moves',()=>{
  const play=(mixed)=>{
    const s=start({mode:'cpu',p2:'rose',difficulty:'hard',seed:2});
    for(let n=0;n<12000&&s.phase!=='matchEnd';n++){
      let input={normal:true};
      if(mixed){
        const f=s.fighters[0],o=s.fighters[1],dist=Math.abs(o.x-f.x);
        const incoming=s.projectiles.filter(p=>p.owner===1&&(p.x-f.x)*p.vx<0).sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x))[0];
        input={};
        if(incoming&&Math.abs(incoming.x-f.x)<130){input.guard=true;input.down=incoming.kind!=='high';}
        else if(dist>280)input[o.x>f.x?'right':'left']=true;
        else if(o.crouching)input.high=true;
        else if(n%130<60)input.low=true;
        else input.normal=true;
      }
      step(s,input);if(s.phase==='roundEnd')nextRound(s);
    }return s;
  };
  assert.equal(play(false).winner,1);assert.equal(play(true).winner,0);
});
