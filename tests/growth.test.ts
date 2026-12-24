import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {evaluatePlant,defaultPlants} from '../src/service/plantGrowth.ts';
import {initialActivity} from '../src/service/reducers.ts';
import type {ActivityState,Seed,Material} from '../src/interface/storeInterface.ts';
const seeds:Seed[]=['tomato','sunflower','bean'];
const complete=(seed:Seed):ActivityState=>({...initialActivity(),phase:'care',material:'soil',seed,light:'sun',air:true,nutrients:true,water:60});
test('All three seed types produce 100% health when every plant need is met',()=>{
 for(const seed of seeds){
  const r=evaluatePlant(complete(seed));
  assert.equal(r.kind,'healthy');assert.equal(r.health,100);assert.deepEqual(r.missing,[]);
  assert.ok(Object.values(r.checks).every(Boolean));
 }
});
test('Seed-specific green water ranges include both endpoints and reject low and high',()=>{
 for(const seed of seeds){
  const {waterMin,waterMax}=defaultPlants[seed];
  for(const water of [waterMin,waterMax])assert.equal(evaluatePlant({...complete(seed),water}).kind,'healthy');
  for(const water of [0,waterMin-1]){
   const result=evaluatePlant({...complete(seed),water});
   assert.equal(result.kind,'dry');assert.equal(result.health,0);assert.equal(result.checks.water,false);
  }
  const result=evaluatePlant({...complete(seed),water:waterMax+1});
  assert.equal(result.kind,'overwatered');assert.equal(result.health,0);
 }
});
test('Correct feedback for pebbles, insufficient lamp light, missing air and missing nutrients',()=>{
 const s=complete('tomato');
 for(const [patch,missing] of [
  [{material:'pebbles'},'material'],[{light:'electric'},'light'],[{light:null},'light'],[{air:false},'air'],[{nutrients:false},'nutrients']
 ] as const){
  const result=evaluatePlant({...s,...patch});
  assert.equal(result.kind,'struggling');assert.ok(result.health<100&&result.health>0);assert.deepEqual(result.missing,[missing]);
 }
});
test('All 21 outcome routes have their exact original MovieClip, still image and sound file',()=>{
 const dir=new URL('../public/',import.meta.url);
 const source=readFileSync(new URL('common/libs/animate/MOE_SC3_LO_007_SIM_Plant_Anim.js',dir),'utf8');
 const clips=new Set<string>();
 for(const seed of seeds){
  for(const material of ['soil','pebbles'] as Material[]){
   for(const change of [{water:0},{water:100},{nutrients:false},{}]){
    const r=evaluatePlant({...complete(seed),material,...change});
    clips.add(r.clip);
    assert.match(source,new RegExp('lib\\.'+r.clip+' = function'));
    assert.ok(existsSync(new URL('common/plantPng/'+r.still+'.png',dir)),r.still);
    assert.ok(existsSync(new URL('common/media/audio/plant/plantSFX/'+r.clip+'.mp3',dir)),r.clip);
    assert.equal(r.durationMs,Math.round(r.frames/24*1000));
   }
  }
 }
 assert.equal(clips.size,21);
});
test('Both original composition image manifests and every supplied outcome still are packaged',()=>{
 const dir=new URL('../public/',import.meta.url);
 for(const file of ['MOE_SC3_LO_007_SIM_Plant.js','MOE_SC3_LO_007_SIM_Plant_Anim.js']){
  const script=readFileSync(new URL('common/libs/animate/'+file,dir),'utf8');
  const matches=[...script.matchAll(/src:"([^"]+)\?\d+",\s*id:"[^"]+"/g)];
  assert.ok(matches.length>0);
  for(const [,asset] of matches)assert.ok(existsSync(new URL(asset,dir)),asset);
 }
});
