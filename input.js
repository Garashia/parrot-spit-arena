// A circular touch joystick maps a pointer to eight digital directions.
// Coordinates are relative to the stick center. Values below the deadzone
// are neutral; diagonals are detected using equally wide 45° sectors.
export function stickInput(dx,dy,radius,deadzone=.21){
  if(!Number.isFinite(dx+dy+radius)||radius<=0)return {keys:[],x:0,y:0};
  const length=Math.hypot(dx,dy);
  if(length<radius*deadzone)return {keys:[],x:0,y:0};
  const sector=((Math.round(Math.atan2(dy,dx)/(Math.PI/4))%8)+8)%8;
  const dirs=[['right'],['right','down'],['down'],['left','down'],['left'],['left','up'],['up'],['right','up']];
  const travel=radius*.60,magnitude=Math.min(length,travel);
  return {keys:dirs[sector],x:dx/length*magnitude,y:dy/length*magnitude};
}
export const specialKind=input=>input.up&&!input.down?'rain':input.down&&!input.up?'fan':'burst';
