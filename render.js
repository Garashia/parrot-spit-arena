// Original 1x pixel sprites. Geometry and palette stay separate from the fight simulation.
// The canvas presents a 640 × 360 fight at a 320 × 180 native pixel resolution.
const WIDTH=320, HEIGHT=180, FLOOR=151;
const TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const color={
 sulfur:{dark:'#172337',deep:'#5c8495',shade:'#b9d1d1',mid:'#e1ead2',light:'#fff9df',gleam:'#fffdf0',wing:'#9bb8b8',crest:'#ffcf4e',crestShadow:'#c88231',crestLight:'#ffff99',cheek:'#f9df8f',beak:'#455b66',foot:'#b9aaa1',eye:'#e5b756'},
 rose:{dark:'#36233c',deep:'#91536e',shade:'#cf8498',mid:'#efbec1',light:'#ffded4',gleam:'#fff4e4',wing:'#c48591',crest:'#ee5c5f',crestShadow:'#9b3650',crestLight:'#ffcc79',cheek:'#e88394',beak:'#d8b08a',foot:'#977882',eye:'#ddb37a'},
 black:{dark:'#142031',deep:'#263546',shade:'#485866',mid:'#62717b',light:'#8b9596',gleam:'#adb5ad',wing:'#35434d',crest:'#d44751',crestShadow:'#7b3249',crestLight:'#f89a71',cheek:'#e66e64',beak:'#686762',foot:'#9a8e82',eye:'#de785c'}
};
function pset(ctx,col,x,y,w=1,h=1){ctx.fillStyle=col;ctx.fillRect(Math.round(x),Math.round(y),w,h)}
// Software rasterization keeps all edges sharp even when the native canvas is scaled.
function poly(ctx,col,points){
 const ymax=Math.ceil(Math.max(...points.map(p=>p[1]))),ymin=Math.floor(Math.min(...points.map(p=>p[1])));
 ctx.fillStyle=col;
 for(let y=ymin;y<ymax;y++){
  const t=y+.5,cross=[];
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length];
   if((a[1]<=t&&b[1]>t)||(b[1]<=t&&a[1]>t))cross.push(a[0]+(t-a[1])*(b[0]-a[0])/(b[1]-a[1]));
  }
  cross.sort((a,b)=>a-b);
  for(let i=0;i+1<cross.length;i+=2){const x=Math.ceil(cross[i]-.5),end=Math.ceil(cross[i+1]-.5);if(end>x)ctx.fillRect(x,y,end-x,1)}
 }
}
function oval(ctx,col,cx,cy,rx,ry){
 ctx.fillStyle=col;
 for(let yy=Math.floor(cy-ry);yy<=Math.ceil(cy+ry);yy++){
  const ratio=(yy+.5-cy)/ry;
  if(Math.abs(ratio)>1)continue;
  const edge=rx*Math.sqrt(1-ratio*ratio);
  const x=Math.ceil(cx-edge-.5),r=Math.ceil(cx+edge-.5);
  if(r>x)ctx.fillRect(x,yy,r-x,1);
 }
}
function line(ctx,col,x1,y1,x2,y2,w=1){
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(x2-x1),Math.abs(y2-y1))));
 const o=Math.floor(w/2);
 for(let i=0;i<=steps;i++)pset(ctx,col,x1+(x2-x1)*i/steps-o,y1+(y2-y1)*i/steps-o,w,w);
}
function rng(seed=3549){let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let x=Math.imul(a^a>>>15,a|1);x^=x+Math.imul(x^x>>>7,x|61);return((x^x>>>14)>>>0)/4294967296}}
function surface(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;return{c,ctx}}
function paletteFor(id){const key=typeof id==='object'?id?.id:id;return color[key]??color.sulfur}
function sparkle(c,x,y,ink,size=2){
 pset(c,ink,x-size,y,size*2+1,1);pset(c,ink,x,y-size,1,size*2+1)
}
function drawBird(ctx,character,pose='idle',frame=0){
 const p=paletteFor(character),ko=pose==='ko';
 // Bird coordinates are relative to its claws. Plumage, face and feet have
 // independent shapes so anticipation, recoil and crouching remain readable.
 ctx.save();
 if(ko){ctx.translate(0,-14);ctx.scale(1,.62);ctx.rotate(Math.PI/2);ctx.translate(0,20)}
 const walk=pose==='walk',jump=pose==='jump',hit=pose==='hit',block=pose==='block',guard=pose==='guard'||block;
 const low=pose.startsWith('low'),crouch=pose==='crouch'||low;
 const prepare=pose.endsWith('wind'),release=pose.endsWith('spit'),recover=pose.endsWith('cool');
 const high=pose.startsWith('high');
 const bob=walk?[0,-1,0,1][frame%4]:pose==='idle'&&frame%2?-1:0;
 const lean=hit?-3:release?2:prepare?-2:walk?1:0;
 const backLeg=walk?[3,0,-3,0][frame%4]:jump?-2:-1;
 const frontLeg=walk?[-3,0,3,0][frame%4]:jump?3:2;
 const footY=jump?-3:0,bodyY=(crouch?6:0)+bob+(jump?-1:0);
 function foot(x,advance,back){
  line(ctx,p.dark,x,-8,x+advance,-2+footY,3);
  line(ctx,p.foot,x,-8,x+advance,-2+footY,1);
  const px=x+advance;
  pset(ctx,p.dark,px-4,footY-1,9,2);
  pset(ctx,p.foot,px-3,footY-1,7,1);
  pset(ctx,p.dark,px+4,footY,3,1);
  pset(ctx,p.gleam,px+4,footY-1,1,1);
  if(!back)pset(ctx,p.foot,px+1,footY-3,2,2);
 }
 foot(-5,backLeg,true);foot(4,frontLeg,false);
 ctx.save();ctx.translate(lean,bodyY);if(crouch)ctx.scale(1,.72);
 if(jump){
  // Lifted feathers on an aerial dodge. Their tips move behind the body.
  poly(ctx,p.dark,[[-8,-22],[-14,-24],[-25,-37],[-23,-40],[-17,-31],[-10,-33],[-5,-26]]);
  poly(ctx,p.shade,[[-8,-23],[-14,-25],[-23,-36],[-23,-38],[-16,-30],[-10,-32],[-6,-26]]);
  poly(ctx,p.mid,[[-12,-25],[-14,-28],[-19,-33],[-17,-28],[-10,-26]]);
 }
 // Tail feathers form a tapered stepped fan behind the rounded body.
 poly(ctx,p.dark,[[-7,-21],[-16,-15],[-22,-8],[-21,-6],[-9,-7],[-1,-15]]);
 poly(ctx,p.deep,[[-7,-20],[-14,-14],[-20,-8],[-15,-8],[-7,-12],[-2,-16]]);
 poly(ctx,character==='black'?p.crest:p.shade,[[-11,-17],[-16,-13],[-19,-10],[-17,-9],[-8,-13],[-5,-18]]);
 line(ctx,p.light,-16,-13,-10,-17);
 poly(ctx,p.dark,[[-5,-32],[4,-32],[10,-25],[11,-18],[10,-11],[4,-7],[-5,-7],[-12,-12],[-13,-21],[-10,-28]]);
 poly(ctx,p.deep,[[-5,-31],[4,-31],[9,-24],[10,-18],[9,-12],[4,-8],[-4,-8],[-11,-13],[-12,-20],[-9,-27]]);
 poly(ctx,p.shade,[[-6,-30],[3,-31],[9,-24],[8,-14],[3,-10],[-4,-11],[-10,-14],[-11,-21],[-8,-27]]);
 poly(ctx,p.mid,[[-4,-30],[4,-30],[9,-24],[9,-17],[5,-13],[1,-12],[-4,-15],[-6,-22]]);
 poly(ctx,p.light,[[-2,-29],[4,-28],[8,-23],[9,-18],[6,-15],[4,-15],[2,-18],[2,-24]]);
 pset(ctx,p.gleam,5,-22,2,5);
 // Folded wing; partly unfurls on guard and impact. Line details are actual pixel feathers.
 const wy=guard?-5:jump?-3:0;
 ctx.save();ctx.translate(guard?2:0,wy);
 poly(ctx,p.dark,[[-9,-26],[-4,-28],[3,-24],[4,-18],[1,-13],[-5,-11],[-10,-13],[-12,-18],[-11,-23]]);
 poly(ctx,p.wing,[[-8,-25],[-3,-27],[2,-23],[3,-18],[0,-14],[-5,-12],[-9,-14],[-11,-18],[-10,-22]]);
 poly(ctx,p.shade,[[-8,-25],[-4,-26],[-1,-23],[-1,-18],[-4,-16],[-8,-16],[-10,-20]]);
 poly(ctx,p.light,[[-8,-24],[-5,-25],[-2,-23],[-3,-20],[-6,-20],[-8,-21]]);
 line(ctx,p.deep,-10,-16,-6,-12);line(ctx,p.deep,-7,-17,-3,-13);line(ctx,p.mid,-9,-20,-7,-18);
 if(guard){line(ctx,p.mid,0,-25,3,-19,2);line(ctx,p.gleam,-1,-25,0,-23)}
 ctx.restore();ctx.restore();
 // Head position changes enough to visually communicate a low or high attack.
 const hx=lean+(low?3:crouch?2:high?-1:prepare?-1:release?1:0)-4,hy=low?19:crouch?17:high?-3:prepare?-1:recover?1:0;
 ctx.save();ctx.translate(hx,hy+bob+(jump?-1:0));ctx.scale(.83,1);
 const crestRaised=release||prepare||guard||hit||jump;
 const cr=crouch?3:crestRaised?-3:recover?1:0;
 // Crest: distinctive hooked, feather-shaped silhouette with stepped tip.
 const crest=character==='rose'
 ? [[-6,-33],[-17,-33+cr],[-18,-39+cr],[-14,-43+cr],[-10,-43+cr],[-6,-40+cr],[0,-36],[5,-32]]
 : character==='black'
 ? [[-7,-33],[-17,-37+cr],[-18,-44+cr],[-12,-40+cr],[-13,-46+cr],[-7,-41+cr],[-7,-44+cr],[0,-38],[5,-32]]
 : [[-7,-33],[-21,-37+cr],[-22,-43+cr],[-19,-44+cr],[-16,-41+cr],[-15,-46+cr],[-11,-43+cr],[-10,-40+cr],[-9,-44+cr],[-6,-40+cr],[-4,-37+cr],[3,-33]];
 poly(ctx,p.dark,crest);
 if(character==='rose'){
  poly(ctx,p.crestShadow,[[-6,-34],[-16,-34+cr],[-17,-39+cr],[-14,-42+cr],[-9,-42+cr],[-5,-38+cr],[1,-35]]);
  poly(ctx,p.crest,[[-16,-38+cr],[-14,-41+cr],[-10,-41+cr],[-5,-37+cr],[-2,-36],[-8,-36],[-12,-38]]);
  poly(ctx,p.crestLight,[[-16,-38+cr],[-10,-39+cr],[-6,-36+cr],[-9,-36+cr],[-14,-37+cr]]);
 }else{
  poly(ctx,p.crestShadow,[[-6,-34],[-20,-37+cr],[-21,-42+cr],[-18,-43+cr],[-11,-40+cr],[-6,-39+cr],[1,-34]]);
  poly(ctx,p.crest,[[-20,-42+cr],[-17,-43+cr],[-12,-41+cr],[-8,-40+cr],[-4,-36],[-8,-36],[-18,-39+cr]]);
  line(ctx,p.crestLight,-18,-42+cr,-13,-41+cr);line(ctx,p.crestLight,-12,-40+cr,-7,-38+cr);
 }
 if(character==='sulfur'){
  poly(ctx,p.crest,[[-15,-45+cr],[-12,-43+cr],[-9,-39+cr],[-12,-40+cr],[-14,-41+cr]]);
  poly(ctx,p.crest,[[-9,-43+cr],[-6,-40+cr],[-3,-36+cr],[-6,-38+cr]]);
  line(ctx,p.crestLight,-14,-44+cr,-11,-41+cr,1);
 }
 if(character==='black'){line(ctx,p.deep,-12,-45+cr,-5,-38+cr,2);line(ctx,p.shade,-17,-42+cr,-10,-37+cr)}
 // A large curved bill, cheek feather patch and eye with an expressive eyebrow.
 poly(ctx,p.dark,[[-7,-34],[-1,-37],[6,-35],[10,-32],[11,-29],[16,-27],[17,-23],[14,-19],[9,-19],[6,-20],[0,-20],[-4,-23],[-8,-27],[-9,-31]]);
 poly(ctx,p.deep,[[-7,-33],[-1,-36],[5,-34],[9,-31],[10,-26],[6,-22],[0,-21],[-5,-24],[-8,-28]]);
 poly(ctx,p.mid,[[-6,-33],[-1,-35],[5,-34],[9,-31],[9,-25],[5,-23],[-1,-23],[-6,-26],[-7,-29]]);
 poly(ctx,p.light,[[-5,-32],[-1,-34],[4,-33],[6,-31],[4,-28],[0,-27],[-5,-28]]);
 pset(ctx,p.gleam,-3,-32,4,1);
 oval(ctx,p.cheek,3,-25,4,3);
 pset(ctx,p.mid,-2,-24,3,2);
 const brow=hit?'#df8866':p.dark;
 const blink=pose==='idle'&&frame===2;
 if(hit||ko){line(ctx,p.dark,2,-31,5,-28);line(ctx,p.dark,5,-31,2,-28)}
 else if(blink)pset(ctx,p.dark,2,-30,5,1);
 else{
  pset(ctx,p.dark,2,-32,5,5);pset(ctx,p.eye,3,-31,3,3);pset(ctx,'#101c2c',4,-31,2,3);pset(ctx,'#fffbee',4,-31);
  if(release||prepare||guard)line(ctx,brow,1,-33,6,-31,1);
  else pset(ctx,p.mid,1,-33,4,1);
 }
 if(release){
  // Open beak; visible throat color emphasizes the timed spit.
  poly(ctx,p.dark,[[8,-29],[14,-29],[20,-26],[19,-23],[16,-22],[13,-25],[9,-24]]);
  poly(ctx,p.beak,[[9,-28],[14,-28],[18,-26],[18,-24],[16,-23],[14,-25],[10,-25]]);
  line(ctx,p.gleam,11,-28,15,-27);
  poly(ctx,p.dark,[[9,-23],[13,-23],[18,-19],[16,-17],[12,-19],[9,-21]]);
  poly(ctx,p.beak,[[10,-22],[13,-22],[16,-19],[15,-18],[11,-20]]);
  pset(ctx,'#df7c76',11,-23,3,2);
 }else{
  poly(ctx,p.dark,[[8,-30],[13,-29],[16,-27],[17,-24],[15,-20],[12,-19],[12,-23],[8,-25]]);
  poly(ctx,p.beak,[[9,-29],[13,-28],[15,-26],[16,-24],[14,-21],[13,-22],[13,-24],[9,-26]]);
  line(ctx,p.gleam,10,-29,13,-28);pset(ctx,p.dark,9,-27,1,1);pset(ctx,p.deep,13,-23,2,1);
 }
 if(prepare) {
  oval(ctx,p.dark,-1,-24,6,5);oval(ctx,p.mid,-1,-24,5,4);oval(ctx,p.cheek,1,-25,4,3);pset(ctx,p.gleam,-2,-26,2,2);
  pset(ctx,'#e2f7ce',13,-24,2,2);
 }
 if(release){line(ctx,'#8edbce',18,-24,23,-24,2);pset(ctx,'#f7fff3',21,-25,3,1)}
 ctx.restore();
 ctx.restore();
}
const starts={normal:10,low:15,high:21};
function poseOf(f,t){
 const s=f.state??'idle',a=typeof f.attack==='string'?f.attack:f.attack?.kind;
 if(s==='attack'){
  const kind=['normal','low','high'].includes(a)?a:'normal',n=f.stateFrame??0;
  return [kind+(n<starts[kind]?'wind':n<starts[kind]+5?'spit':'cool'),0];
 }
 if(f.crouching&&(s==='guard'||s==='block'))return ['crouch',0];
 if(s==='walk')return [s,Math.floor(t*12)%4];
 if(s==='idle')return[s,Math.floor(t*3)%12===8?2:Math.floor(t*3)%2];
 return [s,0];
}
function makeSprite(character,pose,frame){
 const {c,ctx}=surface(66,66);
 ctx.translate(32,57);drawBird(ctx,character,pose,frame);return c;
}
function drawPortrait(canvas,id,face=1){
 // Compact portrait cards use the same sprite art as the actual duel.
 const {c,ctx}=surface(52,56);
 pset(ctx,'#102a35',0,0,52,56);
 for(let y=0;y<56;y++)for(let x=0;x<52;x++)if((x+y)%8===0)pset(ctx,'#163e45',x,y);
 oval(ctx,'#213e45',25,26,20,24);oval(ctx,'#345257',25,26,17,20);
 ctx.save();ctx.translate(27,52);ctx.scale(face<0?-1:1,1);drawBird(ctx,id,'idle',0);ctx.restore();
 const target=canvas.getContext('2d');
 if (!canvas.width||canvas.width===300)canvas.width=104;
 if (!canvas.height||canvas.height===150)canvas.height=112;
 target.imageSmoothingEnabled=false;target.clearRect(0,0,canvas.width,canvas.height);
 target.drawImage(c,0,0,canvas.width,canvas.height);
}
export {drawPortrait};

function drawLandscape(ctx){
 const random=rng(1337);
 const bands=['#123145','#163c4c','#1a4653','#245661','#336669','#477775','#6a8c7c','#9aa88d'];
 for(let i=0;i<bands.length;i++)pset(ctx,bands[i],0,i*19,WIDTH,19);
 // Golden disk through the haze. A dithered pixel rim lends the sky its own texture.
 oval(ctx,'#a9b18a',160,60,40,39);
 oval(ctx,'#d7cf99',160,60,38,37);
 oval(ctx,'#eadea7',160,60,35,34);
 for(let y=40;y<95;y+=5){
  if(random()>.4)line(ctx,y>76?'#b5bc92':'#ded49f',126,y,194,y,1);
 }
 // Distant cliffs and tree-covered island ridges.
 const ridge=(base,ink,pts)=>poly(ctx,ink,[[0,base],...pts,[WIDTH,base],[WIDTH,150],[0,150]]);
 ridge(109,'#507f77',[[0,77],[16,72],[28,64],[40,65],[45,73],[62,72],[75,80],[87,73],[94,76],[109,90],[125,92],[139,101],[150,115],[180,103],[190,94],[205,83],[220,84],[240,73],[256,75],[267,62],[291,65],[320,84]]);
 ridge(123,'#3d6e68',[[0,99],[19,96],[32,83],[46,83],[55,90],[65,90],[78,98],[90,99],[106,110],[120,112],[130,121],[149,124],[168,115],[176,119],[190,107],[206,102],[215,95],[229,91],[237,99],[252,100],[258,86],[267,85],[278,93],[291,93],[302,82],[320,83]]);
 for(let x=0;x<WIDTH;x+=6){let y=108+Math.floor(random()*28);pset(ctx,'#49796f',x,y,2,1)}
 // Broken temple silhouettes on both banks behind the fighting platform.
 const plinth=(x,y,w,h)=>{
  pset(ctx,'#284f51',x,y,w,h);
  pset(ctx,'#467365',x,y,w,2);pset(ctx,'#203e47',x,y+h-2,w,2);
  for(let yy=y+3;yy<y+h-1;yy+=5){line(ctx,'#3a615a',x,yy,x+w-1,yy);for(let xx=x+4+(yy%10===0?0:3);xx<x+w-1;xx+=8)pset(ctx,'#1d4246',xx,yy+1,1,4)}
 };
 for(const mirror of [false,true]){
  ctx.save();if(mirror){ctx.translate(320,0);ctx.scale(-1,1)}
  plinth(16,114,65,37);plinth(38,91,9,23);plinth(64,101,9,13);plinth(34,88,17,4);plinth(60,98,17,4);
  plinth(4,132,15,19);plinth(20,125,15,26);
  ctx.restore();
 }
 // Forest silhouette is generated once; no changing random foliage per frame.
 function bamboo(x,bottom,h,width,col,strip){
  const top=bottom-h,tilt=Math.floor((random()-.5)*17);
  poly(ctx,col,[[x-width,bottom],[x+width,bottom],[x+width+tilt,top],[x-width+tilt,top]]);
  line(ctx,strip,x-width+1,bottom,x-width+tilt+1,top,1);
  for(let y=bottom-12;y>top;y-=12){
   const xx=x+tilt*(bottom-y)/h;
   line(ctx,strip,xx-width-1,y,xx+width+1,y,2);
   const d=random()<.5?-1:1,yy=y-7-Math.round(random()*9);
   line(ctx,col,xx,y,xx+d*12,yy,1);
   for(let j=0;j<3;j++){
    const lx=xx+d*(7+j*4),ly=yy+j*2;
    poly(ctx,col,[[xx,yy+j*3],[lx,ly-4],[lx+d*7,ly-5],[lx+d*2,ly],[lx,ly+2]]);
   }
  }
 }
 for(let i=0;i<44;i++){
  const left=i<22,x=left?Math.floor(random()*94):226+Math.floor(random()*94);
  bamboo(x,150,34+Math.floor(random()*97),1+Math.floor(random()*2),'#24565a','#386d65');
 }
 // Leaf silhouettes close to the arena edges, with subtle rim lighting.
 for(let side=0;side<2;side++){
  ctx.save();if(side){ctx.translate(320,0);ctx.scale(-1,1)}
  for(let i=0;i<20;i++){
   let x=Math.round(random()*44)-18,y=Math.round(random()*72)-18;
   const dx=14+Math.floor(random()*20),dy=10+Math.floor(random()*19);
   line(ctx,'#102c3b',x,y,x+dx,y+dy,2);
   poly(ctx,'#183d48',[[x,y],[x+3,y-5],[x+dx-4,y+dy-7],[x+dx,y+dy],[x+dx-5,y+dy+1],[x+5,y+5]]);
   line(ctx,'#28615d',x+4,y+3,x+dx-3,y+dy-2);
  }
  ctx.restore();
 }
 // Warm detailed fighting deck. Horizontal edge exactly matches collision ground.
 for(let x=0;x<WIDTH;x++){
  if(x%40===0)pset(ctx,'#96724c',x,150,1,3);
 }
 pset(ctx,'#263d3b',0,146,WIDTH,5);pset(ctx,'#856849',0,151,WIDTH,29);
 pset(ctx,'#c9aa6b',0,151,WIDTH,2);pset(ctx,'#8c7750',0,153,WIDTH,2);
 pset(ctx,'#ad8d59',0,155,WIDTH,3);pset(ctx,'#354c40',0,158,WIDTH,1);
 pset(ctx,'#8d6f4b',0,159,WIDTH,7);pset(ctx,'#694d3f',0,166,WIDTH,1);
 pset(ctx,'#73543f',0,167,WIDTH,9);pset(ctx,'#3e3339',0,176,WIDTH,4);
 for(let x=-4;x<WIDTH;x+=18){
  line(ctx,'#4d4737',x,155,x-4,158);
  line(ctx,'#604739',x-4,159,x-4,175);
  pset(ctx,'#deba73',x+3,153,7,1);
  pset(ctx,'#b89053',x+1,160,10,1);
  pset(ctx,'#a2804f',x+1,165,13,1);
  pset(ctx,'#956b4b',x+2,172,7,1);
  const a=x-2;pset(ctx,'#3f3440',a,162,2,2);pset(ctx,'#b49263',a,161,1,1);
 }
 for(let i=0;i<52;i++){
  const x=Math.floor(random()*WIDTH),y=155+Math.floor(random()*19),w=2+Math.floor(random()*7);
  pset(ctx,random()<.3?'#b4935d':'#785b43',x,y,w,1);
 }
 // Arena center inset: a diamond cut into the floor (rather than a visual obstacle).
 poly(ctx,'#694d3e',[[160,158],[169,162],[160,166],[151,162]]);
 poly(ctx,'#c6ab6d',[[160,159],[166,162],[160,165],[154,162]]);
 poly(ctx,'#735f43',[[160,160],[163,162],[160,164],[157,162]]);
 // Tall gateposts frame the duel, each with its own hanging textile and feather crest.
 for(let side=0;side<2;side++){
  ctx.save();if(side){ctx.translate(WIDTH,0);ctx.scale(-1,1)}
  pset(ctx,'#142d38',3,39,10,112);pset(ctx,'#857752',5,41,5,110);pset(ctx,'#c3a067',5,41,1,110);
  pset(ctx,'#4d6d5b',10,43,2,106);pset(ctx,'#253b3d',2,146,12,5);
  pset(ctx,'#243d40',0,38,54,6);pset(ctx,'#6b573f',0,38,53,2);pset(ctx,'#af8c5a',0,37,48,1);
  pset(ctx,'#b69a64',18,41,1,5);pset(ctx,'#b69a64',39,41,1,5);
  poly(ctx,'#343c47',[[15,46],[43,46],[43,76],[30,82],[15,76]]);
  poly(ctx,side?'#3f6777':'#80574e',[[17,47],[41,47],[41,74],[30,79],[17,74]]);
  pset(ctx,'#d2b27b',19,49,20,1);pset(ctx,'#c39867',19,73,20,1);
  poly(ctx,'#e5c67f',[[26,68],[23,59],[26,56],[30,64],[35,53],[37,55],[34,63],[37,64],[33,69]]);
  line(ctx,'#f7dba1',30,63,36,54);pset(ctx,'#f7ddb0',29,68,4,2);
  for(let k=0;k<2;k++){pset(ctx,'#c8a068',5,64+k*50,6,2);pset(ctx,'#6f543e',5,66+k*50,6,1)}
  ctx.restore();
 }
}
function drawShot(ctx,p){
 const x=p.x/2,y=p.y/2,r=Math.max(2.5,(p.radius??5)/2);
 const face=Math.sign(p.vx||1),speed=Math.abs(p.vx||0);
 const kind=p.kind??'normal',large=kind==='high',low=kind==='low';
 const trail=large?10:clamp(Math.floor(speed*1.05),5,12);
 if(!Number.isFinite(x+y))return;
 line(ctx,'#285560',x-face*trail,y+(low?1:0),x-face,y,2);
 line(ctx,'#85d7cc',x-face*(trail-2),y,x-face*2,y,1);
 pset(ctx,'#ecfff1',x-face*(trail-2),y-1,2,1);
 if(large){
  oval(ctx,'#1d3c4c',x,y,r+1.2,r+1.2);
  oval(ctx,'#65b5b1',x,y,r,r);
  oval(ctx,'#bfeadd',x-.5,y-.5,r-1,r-1);
  pset(ctx,'#fffddf',x-2,y-2,2,2);
  pset(ctx,'#eef9e9',x-face*7,y-3,2,2);
 }else{
  poly(ctx,'#1b4351',[[x-face*5,y],[x-face,y-r-1],[x+face*r,y-r],[x+face*(r+1),y],[x+face*r,y+r],[x-face,y+r+1]]);
  poly(ctx,low?'#94d2ad':'#79cbd0',[[x-face*4,y],[x-face,y-r],[x+face*(r-.2),y-1],[x+face*r,y+1],[x-face,y+r-.3]]);
  pset(ctx,'#edfff2',x-face,y-1,Math.max(2,r),1);
  pset(ctx,'#eef9e9',x+face*r-1,y,1,1);
 }
}
function shell(ctx,x,y,col='#68cdd2'){
 for(let i=0;i<12;i++){
  const a=TAU*i/12;
  const x1=x+Math.cos(a)*9,y1=y+Math.sin(a)*15;
  const x2=x+Math.cos(a+.22)*10,y2=y+Math.sin(a+.22)*15;
  line(ctx,col,x1,y1,x2,y2,1);
 }
}
export function makeRenderer(canvas){
 canvas.width=WIDTH;canvas.height=HEIGHT;
 const ctx=canvas.getContext('2d',{alpha:false});ctx.imageSmoothingEnabled=false;
 const {c:bg,ctx:stage}=surface(WIDTH,HEIGHT);drawLandscape(stage);
 const sprites=new Map(),fx=[],rand=rng(2717);
 let anim=0,lastState=null;
 const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 function sprite(id,pose,frame){
  const k=typeof id==='object'?id?.id:id, key=[k,pose,frame].join(':');
  if(!sprites.has(key))sprites.set(key,makeSprite(k,pose,frame));
  return sprites.get(key)
 }
 function event(e){
  if(!['spit','hit','block','clash','jump','ko'].includes(e.type))return;
  const x=Number(e.x),y=Number(e.y);
  if(!Number.isFinite(x+y))return;
  const type=e.type,amount=type==='hit'?14:type==='clash'?11:type==='block'?8:type==='ko'?18:type==='jump'?5:4;
  const colors=type==='hit'||type==='ko'?['#fff2b1','#ffa26b','#fffcec','#91dccc']:type==='block'?['#6cd3d7','#b0f2ed','#e9ffff']:['#edfbed','#8ed8d1','#78b9b3'];
  if(type==='clash'||type==='block'||type==='hit')fx.push({kind:'burst',type,x:x/2,y:y/2,t:.16,life:.16});
  const n=reduced?Math.ceil(amount*.4):amount;
  for(let i=0;i<n;i++){
   const a=rand()*TAU,s=16+rand()*68,life=.16+rand()*.26;
   fx.push({kind:'particle',x:x/2,y:y/2,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life,t:life,c:colors[Math.floor(rand()*colors.length)],size:i%3===0?2:1});
  }
  if(fx.length>140)fx.splice(0,fx.length-140)
 }
 function draw(s,dt=1/60){
  if(dt>1)dt/=1000;
  dt=clamp(dt,0,.07);anim+=dt;
  if(s!==lastState){lastState=s;fx.length=0;anim=0}
  ctx.drawImage(bg,0,0);
  // Motes suggest breezy, humid air. Motion is disabled by reduced-motion prefs.
  if(!reduced){
   for(let i=0;i<14;i++){
    const x=((i*61+anim*(4+i%3))%320),y=18+i*8%112+Math.sin(anim*.7+i)*3;
    pset(ctx,i%3===0?'#b7ba85':'#65877a',x,y,i%4===0?2:1,1);
   }
  }
  const fighters=s?.fighters??[];
  for(const [i,f] of fighters.entries()){
   const x=f.x/2,y=FLOOR-f.y/2;
   if(!Number.isFinite(x+y))continue;
   const air=clamp((f.y??0)/100,0,1);
   oval(ctx,'#4a4a3d',x,FLOOR+2,11-air*5,2.5);oval(ctx,'#726448',x,FLOOR+2,7-air*3,1.3);
   // Thin side indicator is outside collision geometry and helps distinguish mirror matches.
   line(ctx,i===0?'#77d6d1':'#f6ad78',x-5,FLOOR+5,x+5,FLOOR+5,1);
  }
  for(const [i,f] of fighters.entries()){
   const x=f.x/2,y=FLOOR-f.y/2;
   if(!Number.isFinite(x+y))continue;
   const [pose,frame]=poseOf(f,(s.tick??0)/60);
   const face=f.facing===-1?-1:1,id=typeof f.character==='object'?f.character?.id:f.character;
   ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(face,1);
   const img=sprite(id,pose,frame);
   if(f.state==='hit'&&!reduced&&Math.floor(anim*26)%2===0){
     ctx.globalAlpha=.83;
   }
   ctx.drawImage(img,-32,-57);ctx.globalAlpha=1;ctx.restore();
   // Small translucent guard marks, not an opaque force field.
   if(f.guarding||f.state==='block')shell(ctx,x+face*10,y-(f.crouching?12:22),f.state==='block'?'#e8ffdf':'#77baba');
  }
  for(const p of s?.projectiles??[])drawShot(ctx,p);
  for(const e of fx){
   if(e.kind==='burst'){
    const progress=1-e.t/e.life,r=3+progress*12,ink=e.type==='hit'?'#ffe795':'#ccfff2';
    for(let i=0;i<8;i++){
     const a=i*Math.PI/4,rr=r*(i%2===0?1:.65);
     line(ctx,'#365763',e.x+Math.cos(a)*rr*.5,e.y+Math.sin(a)*rr*.5,e.x+Math.cos(a)*(rr+3),e.y+Math.sin(a)*(rr+3),2);
     line(ctx,ink,e.x+Math.cos(a)*rr*.5,e.y+Math.sin(a)*rr*.5,e.x+Math.cos(a)*rr,e.y+Math.sin(a)*rr,1);
    }
    sparkle(ctx,e.x,e.y,'#fffcef',Math.round(r*.4));
   }else{
    if(e.t>.06||Math.floor(e.x+e.y)%2===0)pset(ctx,e.c,e.x,e.y,e.size,e.size);
    e.x+=e.vx*dt;e.y+=e.vy*dt;e.vy+=90*dt;
   }
   e.t-=dt;
  }
  for(let i=fx.length-1;i>=0;i--)if(fx[i].t<=0)fx.splice(i,1);
 }
 return {draw,event,drawPortrait};
}
