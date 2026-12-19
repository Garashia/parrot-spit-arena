import test from 'node:test';
import assert from 'node:assert/strict';
import {stickInput,specialKind} from './input.js';
test('touch stick has a neutral dead zone and always clamps thumb travel',()=>{
  assert.deepEqual(stickInput(1,2,64),{keys:[],x:0,y:0});
  const p=stickInput(200,-300,64);
  assert.ok(Math.hypot(p.x,p.y)<=64*.60+1e-10);
  assert.deepEqual(stickInput(0,0,0),{keys:[],x:0,y:0});
});
test('touch stick detects all eight directions and diagonals',()=>{
  const directions=[['right'],['right','down'],['down'],['left','down'],['left'],['left','up'],['up'],['right','up']];
  directions.forEach((d,i)=>{
    const a=i*Math.PI/4;
    assert.deepEqual(stickInput(Math.cos(a)*48,Math.sin(a)*48,60).keys,d);
  });
});
test('special preview corresponds to held vertical direction',()=>{
  assert.equal(specialKind({up:true,right:true}),'rain');
  assert.equal(specialKind({down:true}),'fan');
  assert.equal(specialKind({left:true}),'burst');
  assert.equal(specialKind({up:true,down:true}),'burst');
});
