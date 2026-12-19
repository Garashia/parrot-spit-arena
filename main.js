import {newMatch,step,nextRound,CHARACTERS,MOVES,SPECIALS,FPS} from './engine.js?v=2';
import {makeRenderer,drawPortrait} from './render.js?v=2';
import {toggleSound,playSound,playSounds} from './sound.js?v=2';
import {stickInput,specialKind} from './input.js?v=2';

const $=id=>document.getElementById(id);
const view=makeRenderer($('stage'));
const byId=id=>CHARACTERS.find(c=>c.id===id)??CHARACTERS[0];
const roles={sulfur:'万能',rose:'速度',black:'重量'};
let picks=['sulfur','rose'],selecting=0,active=false,modal='',game=newMatch(),noticeUntil=0;
let confirmMain=null,confirmAlt=null,stepSeconds=1/FPS;
const mode=$('mode'),difficulty=$('difficulty'),cards=new Map();
const keys=['left','right','up','down','normal','low','high','guard','special'];
const directions=['left','right','up','down'];
let stickPointer=null;
const stick=$('stick'),knob=$('stickKnob');
function controls(){return Object.fromEntries(keys.map(k=>[k,new Set()]));}
const held=[controls(),controls()],latched=[new Set(),new Set()],commands=[null,null];
const directionNow=p=>({up:held[p].up.size>0,down:held[p].down.size>0});
const keyboard1={KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',KeyJ:'normal',KeyK:'low',KeyU:'high',KeyL:'guard',KeyI:'special'};
const arrows={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
const keyboard2={...arrows,Numpad1:'normal',Numpad2:'low',Numpad3:'high',Numpad0:'guard',Numpad4:'special',KeyB:'normal',KeyN:'low',KeyM:'high',Comma:'guard',KeyH:'special'};
const single={...keyboard1,...arrows,Space:'normal'};
function setText(id,value){const node=$(id);value=String(value);if(node.textContent!==value)node.textContent=value;}
function setKey(player,key,source,on){
  if(on){
    if(!held[player][key].size){
      latched[player].add(key);
      if(key==='special')commands[player]=specialKind(directionNow(player));
    }
    held[player][key].add(source);
  }else held[player][key].delete(source);
  if(player===0){
    document.querySelector('[data-key="'+key+'"]')?.classList.toggle('held',held[0][key].size>0);
    if(directions.includes(key))stick.querySelector('.stickDir.'+key)?.classList.toggle('held',held[0][key].size>0);
  }
}
function updateStick(x=0,y=0){
  knob.style.setProperty('--dx',x+'px');knob.style.setProperty('--dy',y+'px');
  stick.classList.toggle('active',stickPointer!==null);
}
function clearInput(){
  if(stickPointer!==null){
    const prev=stickPointer;stickPointer=null;
    if(stick.hasPointerCapture(prev))stick.releasePointerCapture(prev);
  }
  updateStick();
  for(let p=0;p<2;p++)for(const k of keys){held[p][k].clear();}
  latched.forEach(s=>s.clear());commands.fill(null);
  document.querySelectorAll('[data-key].held,.stickDir.held').forEach(el=>el.classList.remove('held'));
}
function inputFor(p){
  const result=Object.fromEntries(keys.map(k=>[k,held[p][k].size>0||latched[p].has(k)]));
  if(result.special&&commands[p])result.specialKind=commands[p];
  latched[p].clear();commands[p]=null;
  return result;
}

for(const c of CHARACTERS){
  const button=document.createElement('button');button.className='birdCard';button.type='button';
  const badge=document.createElement('span');badge.className='pmark';
  const canvas=document.createElement('canvas');canvas.width=104;canvas.height=112;canvas.setAttribute('aria-hidden','true');
  drawPortrait(canvas,c.id,1);
  const info=document.createElement('span');info.className='birdInfo';
  const name=document.createElement('b');name.textContent=c.name;
  const type=document.createElement('small');type.textContent=roles[c.id]+'型　HP '+c.hp;
  info.append(name,type);button.append(canvas,info,badge);button.onclick=()=>{
    picks[selecting]=c.id;playSound('select');updateSelect();
  };
  cards.set(c.id,{button,badge});$('roster').append(button);
}
function updateSelect(){
  for(const c of CHARACTERS){
    const {button,badge}=cards.get(c.id);
    button.setAttribute('aria-pressed',String(picks[selecting]===c.id));
    badge.replaceChildren();
    picks.forEach((id,i)=>{
      if(id!==c.id)return;
      const el=document.createElement('i');if(i)el.className='foe';
      el.textContent=i?(mode.value==='versus'?'2P':mode.value==='training'?'標的':'CPU'):'1P';badge.append(el);
    });
  }
  document.querySelectorAll('[data-side]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.side===selecting)));
  const c=byId(picks[selecting]);
  setText('selectedDesc',c.description+'　体力 '+c.hp);
  $('difficultyLabel').hidden=mode.value!=='cpu';
  if(!active){game=newMatch({p1:picks[0],p2:picks[1],mode:mode.value,difficulty:difficulty.value});updateHUD();view.draw(game,0);}
}
document.querySelectorAll('[data-side]').forEach(el=>el.onclick=()=>{selecting=+el.dataset.side;updateSelect();});
mode.onchange=updateSelect;difficulty.onchange=updateSelect;
function signal(big='',small=''){
  $('signal').hidden=!big;setText('signalBig',big);setText('signalSmall',small);
}
const skillNames={burst:'閃唾',fan:'散唾',rain:'雨唾'};
function updateSpecial(){
  const skill=specialKind(directionNow(0));
  const m=SPECIALS[skill],f=game.fighters[0],ready=f.meter>=m.cost;
  setText('specialName',skillNames[skill]);
  setText('specialHint','I / SP'+m.cost);
  $('special').classList.toggle('ready',ready);
  $('special').setAttribute('aria-label','必殺ツバ '+skillNames[skill]+' SP'+m.cost+(ready?' 発射可能':' ゲージ不足'));
}
function updateHUD(){
  game.fighters.forEach((f,i)=>{
    const n=i+1;
    setText('name'+n,byId(f.character).name);
    $('hp'+n).style.width=(Math.max(0,f.hp)/f.maxHP*100)+'%';
    $('hp'+n).parentElement.setAttribute('aria-label','体力 '+f.hp+' / '+f.maxHP);
    const meter=Math.floor(Math.max(0,f.meter)),pct=meter/f.maxMeter*100;
    $('meter'+n).style.width=pct+'%';
    $('meterTrack'+n).setAttribute('aria-valuenow',String(meter));
    $('meterTrack'+n).classList.toggle('ready',meter>=Math.min(...Object.values(SPECIALS).map(m=>m.cost)));
    setText('meterValue'+n,meter);
    setText('wins'+n,'◆ '.repeat(f.wins)+'◇ '.repeat(Math.max(0,2-f.wins)));
    const m=f.attack&&MOVES[f.attack];
    let label=f.state==='hit'?'被弾':f.state==='block'?'防御成功':f.guarding?'ガード':f.crouching?'しゃがみ':f.y>0?'飛行中':'';
    if(m)label=f.stateFrame<m.startup?'予備動作':f.stateFrame<m.startup+Math.max(m.active,3)?'発射':'硬直';
    setText('status'+n,label);
  });
  updateSpecial();
  setText('oppoTag',game.mode==='versus'?'2P':game.mode==='training'?'標的':'CPU');
  setText('round',game.mode==='training'?'PRACTICE':'ROUND '+game.round);
  setText('clock',game.mode==='training'?'∞':game.time);
  $('clock').classList.toggle('urgent',game.mode!=='training'&&game.time<=10);
}
function note(msg,frames=70){
  setText('notice',msg);noticeUntil=game.frame+frames;
}
function events(){
  playSounds(game.events);
  for(const event of game.events){
    view.event(event);
    if(event.type==='clash')note('相殺！');
    if(event.type==='block')note('ガード成功！');
    if(event.type==='hit')note((skillNames[event.kind]??(event.kind==='low'?'低射':event.kind==='high'?'山なり':'直射'))+'　HIT!  −'+event.damage);
    if(event.type==='special')note((event.player===0?'1P':'相手')+'　'+skillNames[event.kind]+'！',90);
    if(event.type==='nometer'&&event.player===0)note('SPが足りない！');
    if(event.type==='round')note('ツバを飛ばせ！',90);
  }
}
const info='左スティックをドラッグして8方向に飛行。指を離すと空中で停止。下に飛んで着地し、地上ではしゃがみ。空中ガードも可能。\n\n必殺ツバはSPを消費し、時間や攻撃で回復。方向を入れたまま必殺ボタンを押す。\n・上下入力なし：閃唾（集中連射）\n・上＋必殺：雨唾（遅れて降る連続弾）\n・下＋必殺：散唾（広範囲に拡散）\n\n直射はしゃがみで回避。地上で低射には下＋ガード、山なりには立ちガード。空中ガードでも防げる。ツバ同士は相殺。';
function help(){
  if(modal)return;
  const msg=info+'\n\nPC：WASD飛行 / J直射 / K低射 / U山なり / Lガード / I必殺。'+
   '\nCPU・練習では矢印キーも可。2Pは矢印キー＋B/N/M/,/H（必殺）。';
  showModal('help','遊び方',msg,active?'対戦に戻る':'閉じる',()=>closeModal());
  $('moveList').hidden=false;$('moveList').replaceChildren();
  for(const [key,m] of Object.entries(MOVES)){
    const el=document.createElement('div');el.textContent=(skillNames[key]??m.label)+'　予備 '+m.startup+'F ／ 硬直 '+m.recovery+'F'+(m.cost?'　SP'+m.cost:'');$('moveList').append(el);
  }
}
function showModal(type,title,body,primary,main,alt='',altFn=null){
  clearInput();modal=type;$('overlay').hidden=false;$('moveList').hidden=true;
  setText('dialogTitle',title);setText('dialogBody',body);setText('dialogMain',primary);
  setText('dialogAlt',alt);$('dialogAlt').hidden=!alt;confirmMain=main;confirmAlt=altFn;
  $('pause').disabled=true;$('help').disabled=true;
  $('controls').querySelectorAll('button').forEach(b=>b.disabled=true);
}
function closeModal(){
  modal='';$('overlay').hidden=true;$('moveList').hidden=true;$('help').disabled=false;
  $('pause').disabled=!active;
  $('controls').querySelectorAll('button').forEach(b=>b.disabled=false);
  clearInput();
}
$('dialogMain').onclick=()=>confirmMain?.();$('dialogAlt').onclick=()=>confirmAlt?.();
$('help').onclick=help;
$('pause').onclick=()=>{if(active&&!modal)showModal('pause','一時停止','対戦を中断しています。','再開',closeModal,'選び直す',menu);};
$('sound').onclick=()=>{
  const on=toggleSound();$('sound').setAttribute('aria-pressed',String(on));setText('sound',on?'♪ ON':'♪ OFF');
};
function start(){
  game=newMatch({p1:picks[0],p2:picks[1],mode:mode.value,difficulty:difficulty.value,seed:Math.floor(Math.random()*4294967295)});
  active=true;document.querySelector('.cabinet').classList.add('playing');noticeUntil=0;$('select').hidden=true;$('controls').hidden=false;
  $('footerHint').textContent=game.mode==='versus'?'2P：矢印 / B直 / N低 / M山 / ,防 / H必':'↑＋必殺＝雨唾　↓＋必殺＝散唾';
  closeModal();updateHUD();view.draw(game,0);playSound('select');note('対戦準備',90);
}
function menu(){
  active=false;document.querySelector('.cabinet').classList.remove('playing');noticeUntil=0;signal();$('select').hidden=false;$('controls').hidden=true;
  setText('footerHint','1本60秒・2本先取。攻撃はツバだけ。');setText('notice','飛びながらツバで勝負！');
  closeModal();updateSelect();
}
function finishRound(){
  const i=game.roundWinner;
  const winner=i===null||i===-1?'引き分け':byId(game.fighters[i].character).name+'の勝ち！';
  const match=game.phase==='matchEnd';
  if(!match)showModal('result',winner,game.fighters.map(f=>f.wins).join('  –  '),'次のラウンド',()=>{nextRound(game);closeModal();},'選び直す',menu);
  else showModal('result',game.winner===0?'勝利！':game.mode==='versus'?'2P 勝利！':'敗北…',winner+'\n'+game.fighters.map(f=>f.wins).join('  –  '),'もう一戦',start,'選び直す',menu);
}
$('start').onclick=start;
for(const btn of document.querySelectorAll('[data-key]')){
  const k=btn.dataset.key;
  btn.addEventListener('pointerdown',e=>{if(e.button!==0||!active||modal)return;e.preventDefault();btn.setPointerCapture(e.pointerId);setKey(0,k,e.pointerId,true);});
  const release=e=>setKey(0,k,e.pointerId,false);
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(ev,release);
  btn.addEventListener('contextmenu',e=>e.preventDefault());
  btn.addEventListener('click',e=>{if(e.detail===0&&active&&!modal){latched[0].add(k);if(k==='special')commands[0]=specialKind(directionNow(0));}});
}
// One pointer controls the whole stick; the other thumb may hold or tap
// any attack button independently. Capture preserves control outside its ring.
function moveStick(e){
  if(stickPointer!==e.pointerId)return;
  const r=stick.getBoundingClientRect(),result=stickInput(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2,Math.min(r.width,r.height)/2);
  const source='stick:'+e.pointerId;
  for(const k of directions){
    const on=result.keys.includes(k),was=held[0][k].has(source);
    if(on!==was){
      setKey(0,k,source,on);
      // Do not leave contradictory direction taps behind when sliding to the
      // next sector before the next simulation tick.
      if(!on&&!held[0][k].size)latched[0].delete(k);
    }
  }
  updateStick(result.x,result.y);updateSpecial();
}
stick.addEventListener('pointerdown',e=>{
  if(e.button!==0||stickPointer!==null||!active||modal)return;
  e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e);
});
stick.addEventListener('pointermove',moveStick);
function releaseStick(e){
  if(e.pointerId!==stickPointer)return;
  for(const k of directions)setKey(0,k,'stick:'+e.pointerId,false);
  stickPointer=null;updateStick();updateSpecial();
}
for(const e of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(e,releaseStick);
stick.addEventListener('contextmenu',e=>e.preventDefault());
function lookup(code){
  if(game.mode!=='versus')return single[code]?[0,single[code]]:null;
  return keyboard1[code]?[0,keyboard1[code]]:keyboard2[code]?[1,keyboard2[code]]:null;
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='Escape'&&!e.repeat){
    if(modal==='pause'||modal==='help'){e.preventDefault();closeModal();}
    else if(active&&!modal){e.preventDefault();$('pause').click();}
    return;
  }
  if(!active||modal)return;
  const v=lookup(e.code);
  if(v){e.preventDefault();if(!e.repeat)setKey(...v,e.code,true);}
});
window.addEventListener('keyup',e=>{const v=lookup(e.code);if(v)setKey(...v,e.code,false);});
function autoPause(){
  clearInput();if(active&&!modal&&game.phase==='fight')$('pause').click();
}
window.addEventListener('blur',autoPause);document.addEventListener('visibilitychange',()=>{if(document.hidden)autoPause();});
let last=performance.now(),accumulator=0;
function frame(now){
  const elapsed=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
  if(active&&!modal){
    accumulator+=elapsed;
    for(let i=0;i<6&&accumulator>=stepSeconds;i++){
      step(game,inputFor(0),inputFor(1));events();accumulator-=stepSeconds;
    }
    if(game.phase==='intro')signal(game.mode==='training'?'PRACTICE':'ROUND '+game.round,'構えろ！');
    else if(game.phase==='fight'&&game.phaseFrame<30)signal('FIGHT!','');
    else if(['matchEnd','roundEnd'].includes(game.phase)){
      signal(game.roundWinner===-1?'DRAW':game.fighters.some(f=>f.hp===0)?'K.O.':'TIME UP','');
      if(game.phaseFrame>=70){signal();finishRound();}
    }else signal();
    if(game.frame>noticeUntil&&game.phase==='fight')setText('notice',game.mode==='training'?'標的に向かって技の練習':'飛行・ツバ・ガード');
    updateHUD();
  }else accumulator=0;
  view.draw(game,modal?0:elapsed);
  requestAnimationFrame(frame);
}
updateSelect();requestAnimationFrame(frame);
