import {test} from 'node:test';
import assert from 'node:assert/strict';
import reducer from '../src/service/reducers.ts';
import {fitCanvas} from '../src/components/useCanvasScale.ts';
import type {Action,RootState} from '../src/interface/storeInterface.ts';
const apply=(state:RootState,...actions:Action[])=>actions.reduce(reducer,state);
const start=()=>reducer(undefined,{type:'START'});
const material=()=>apply(start(),{type:'NEXT'},{type:'SELECT_PLANT'},{type:'NEXT'});
test('Title, opening, menu, intro and material are actual sequential screens',()=>{
 assert.equal(start().activityState.phase,'opening');
 assert.equal(material().activityState.phase,'material');
});
test('Pot fill supports replacing a choice and stale hold timers cannot advance',()=>{
 const soil=reducer(material(),{type:'FILL',material:'soil'});
 const changed=reducer(soil,{type:'FILL',material:'pebbles'});
 assert.equal(changed.activityState.material,'pebbles');
 assert.equal(reducer(changed,{type:'ADVANCE',revision:soil.activityState.revision}),changed);
 assert.equal(reducer(changed,{type:'ADVANCE',revision:changed.activityState.revision}).activityState.phase,'seed');
});
test('Seed selection is locked until material phase is complete',()=>{
 const s=material();
 assert.equal(reducer(s,{type:'SELECT_SEED',seed:'bean'}),s);
});
test('Seed planting advances to care; replay empties pot',()=>{
 const s=reducer(material(),{type:'FILL',material:'soil'});
 const seed=reducer(s,{type:'ADVANCE',revision:s.activityState.revision});
 const planted=reducer(seed,{type:'SELECT_SEED',seed:'tomato'});
 const end=reducer(planted,{type:'ADVANCE',revision:planted.activityState.revision});
 assert.equal(end.activityState.phase,'care');
 assert.equal(end.activityState.seed,'tomato');
 const replay=reducer(end,{type:'REPLAY'});
 assert.equal(replay.activityState.phase,'material');assert.equal(replay.activityState.material,null);assert.equal(replay.activityState.seed,null);
});
test('Responsive scaling preserves the 16:9 design on different viewports',()=>{
 for(const [w,h] of [[1920,1080],[1440,900],[1024,768],[390,844]]){
  const f=fitCanvas(w,h);
  assert.ok(Math.abs(f.width/f.height-16/9)<1e-8);
  assert.ok(f.width<=w+1e-8&&f.height<=h+1e-8);
  assert.equal(f.scale,Math.min(w/1920,h/1080));
 }
});

test('Animal card opens its own introduction and preview, then returns to menu',()=>{
 const menu=reducer(start(),{type:'NEXT'});
 const intro=reducer(menu,{type:'SELECT_ANIMAL'});
 assert.equal(intro.activityState.phase,'animalIntro');
 const preview=reducer(intro,{type:'NEXT'});
 assert.equal(preview.activityState.phase,'animalPreview');
 assert.equal(reducer(preview,{type:'MENU'}).activityState.phase,'menu');
});

const care=()=>{
 const filled=reducer(material(),{type:'FILL',material:'soil'});
 const seed=reducer(filled,{type:'ADVANCE',revision:filled.activityState.revision});
 const planted=reducer(seed,{type:'SELECT_SEED',seed:'tomato'});
 return reducer(planted,{type:'ADVANCE',revision:planted.activityState.revision});
};
test('Care actions remain locked before the seed is planted',()=>{
 const s=material();
 for(const action of [{type:'ADD_WATER',amount:25},{type:'OPEN_WINDOW'},{type:'ADD_NUTRIENTS'},{type:'SET_LIGHT',source:'sun'},{type:'FINISH_CARE'}] as Action[])assert.equal(reducer(s,action),s);
});
test('Natural and electric light are mutually exclusive',()=>{
 const s=care();
 for(const source of ['sun','electric'] as const){
  const lit=reducer(s,{type:'SET_LIGHT',source});
  assert.equal(lit.activityState.light,source);
  assert.equal(reducer(lit,{type:'SET_LIGHT',source:source==='sun'?'electric':'sun'}),lit);
 }
});
test('Air and nutrients unlock together and can be supplied in any order',()=>{
 const s=apply(care(),{type:'ADD_NUTRIENTS'},{type:'OPEN_WINDOW'});
 assert.equal(s.activityState.nutrients,true);assert.equal(s.activityState.air,true);
 assert.equal(reducer(s,{type:'ADD_NUTRIENTS'}),s);assert.equal(reducer(s,{type:'OPEN_WINDOW'}),s);
});
test('Water amount is finite and clamped, drain resets it',()=>{
 const s=care();assert.equal(s.activityState.phase,'care');
 const wet=reducer(s,{type:'ADD_WATER',amount:60});
 assert.equal(wet.activityState.water,60);
 const full=reducer(wet,{type:'ADD_WATER',amount:300});
 assert.equal(full.activityState.water,100);
 assert.equal(reducer(full,{type:'ADD_WATER',amount:-30}).activityState.water,100);
 assert.equal(reducer(full,{type:'ADD_WATER',amount:NaN}),full);
 assert.equal(reducer(full,{type:'DRAIN'}).activityState.water,0);
});
test('Grow freezes choices, then advances through shutter, growth, result and summary',()=>{
 const s=apply(care(),{type:'SET_LIGHT',source:'sun'},{type:'OPEN_WINDOW'},{type:'ADD_NUTRIENTS'},{type:'ADD_WATER',amount:60});
 const end=reducer(s,{type:'FINISH_CARE'});
 assert.equal(end.activityState.phase,'shutter');
 assert.equal(end.activityState.result?.health,100);
 assert.equal(end.activityState.result?.kind,'healthy');
 assert.equal(reducer(end,{type:'ADD_WATER',amount:10}),end);
 assert.equal(reducer(end,{type:'GROWTH_ADVANCE',revision:s.activityState.revision,from:'shutter'}),end);
 const revision=end.activityState.revision;
 const growth=reducer(end,{type:'GROWTH_ADVANCE',revision,from:'shutter'});
 assert.equal(growth.activityState.phase,'growing');
 assert.equal(reducer(growth,{type:'GROWTH_ADVANCE',revision,from:'shutter'}),growth);
 const result=reducer(growth,{type:'GROWTH_ADVANCE',revision,from:'growing'});
 assert.equal(result.activityState.phase,'result');
 const summary=reducer(result,{type:'GROWTH_ADVANCE',revision,from:'result'});
 assert.equal(summary.activityState.phase,'summary');
 assert.deepEqual(summary.activityState.result,end.activityState.result);
 const close=reducer(summary,{type:'DISMISS_SUMMARY'});
 assert.equal(close.activityState.phase,'result');
 assert.equal(reducer(close,{type:'GROWTH_ADVANCE',revision,from:'result'}),close);
 assert.equal(reducer(close,{type:'SHOW_SUMMARY'}).activityState.phase,'summary');
 const replay=reducer(summary,{type:'REPLAY'});
 assert.equal(replay.activityState.result,null);
 assert.equal(reducer(replay,{type:'GROWTH_ADVANCE',revision,from:'result'}),replay);
 assert.equal(reducer(care(),{type:'FINISH_CARE'}).activityState.result?.kind,'dry');
});
test('Replay and menu reset all care choices, keeping mute and language',()=>{
 const s=apply(care(),{type:'SET_LIGHT',source:'electric'},{type:'OPEN_WINDOW'},{type:'ADD_NUTRIENTS'},{type:'ADD_WATER',amount:90},{type:'MUTE'},{type:'LANG',lang:'ar'});
 for(const a of [{type:'REPLAY'},{type:'MENU'}] as const){
  const reset=reducer(s,a).activityState;
  assert.equal(reset.material,null);assert.equal(reset.seed,null);assert.equal(reset.light,null);
  assert.equal(reset.nutrients,false);assert.equal(reset.air,false);assert.equal(reset.water,0);
  assert.equal(reset.muted,true);assert.equal(reset.lang,'ar');
 }
});
