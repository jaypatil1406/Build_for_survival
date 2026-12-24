import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {initialActivity} from '../src/service/reducers.ts';
import {evaluatePlant} from '../src/service/plantGrowth.ts';
import type {ActivityState} from '../src/interface/storeInterface.ts';



const code=readFileSync(new URL('../public/common/libs/buildForSurvival.js',import.meta.url),'utf8');
function harness(phase:ActivityState['phase']){
 let clock=0,scheduled:(t:number)=>void=()=>{};
 let bounds={left:40,top:80,width:1200,height:675};
 const events=new Map<string,(e:any)=>void>(),actions:{id:string;amount?:number}[]=[];
 const captured=new Set<number>();
 const graphics:any=new Proxy({}, {get:()=>()=>graphics});
 class Container{
  children:any[]=[];
  addChild(...children:any[]){this.children.push(...children)}
  get numChildren(){return this.children.length}
  getChildAt(i:number){return this.children[i]}
  removeAllChildren(){this.children=[]}
 }
 class Stage extends Container{enableDOMEvents(){} update(){}}
 class Shape{graphics=graphics}
 class Text{constructor(..._args:any[]){}}
 const canvas={width:1920,height:1080,style:{cursor:''},getBoundingClientRect:()=>bounds,
  focus(){},setPointerCapture:(id:number)=>captured.add(id),hasPointerCapture:(id:number)=>captured.has(id),
  releasePointerCapture:(id:number)=>{captured.delete(id)},
  addEventListener:(name:string,fn:any)=>events.set(name,fn),removeEventListener:(name:string)=>events.delete(name)};
 const win:any={createjs:{Stage,Container,Shape,Text},SurvivalPlantAssets:{libs:{plant:{}},images:{},posters:{}},addEventListener(){},removeEventListener(){}};
 runInNewContext(code,{window:win,performance:{now:()=>clock},requestAnimationFrame:(fn:any)=>{scheduled=fn;return 1},cancelAnimationFrame(){},setTimeout,clearTimeout});
 const engine=win.BuildForSurvival.create(canvas,(id:string,amount?:number)=>actions.push({id,amount}));
 const render=(patch:Partial<ActivityState>={})=>engine.render({state:{...initialActivity(),phase,...(phase==='care'?{material:'soil',seed:'tomato'}:{}),...patch},ready:true,error:false,fps:30,shutterMs:3000,waterRange:{waterMin:55,waterMax:72},t:(key:string)=>key});
 render();
 const event=(name:string,x:number,y:number,id=1,type='mouse')=>{
  events.get(name)?.({clientX:bounds.left+x*bounds.width/1200,clientY:bounds.top+y*bounds.height/675,button:0,pointerId:id,pointerType:type,isPrimary:id===1,preventDefault(){}});
 };
 const tick=(ms:number)=>{for(let i=0;i<ms;i+=20){clock+=Math.min(20,ms-i);scheduled(clock)}};
 const resize=(width:number,height:number)=>{const fit=Math.min(width/1200,height/675);bounds={left:(width-1200*fit)/2,top:(height-675*fit)/2,width:1200*fit,height:675*fit};tick(20)};
 const click=(x:number,y:number)=>{event('pointerdown',x,y);event('pointerup',x,y)};
 return {actions,event,tick,resize,click,render,captured,destroy:()=>engine.destroy()};
}
test('Material drop uses live canvas bounds after a desktop-to-mobile resize',()=>{
 const h=harness('material');
 h.event('pointerdown',268,348);
 assert.ok(h.captured.has(1));
 h.event('pointermove',420,280);
 h.resize(844,390);
 h.event('pointermove',600,340);
 h.event('pointerup',600,340);
 assert.deepEqual(h.actions,[{id:'soil',amount:undefined}]);
 assert.equal(h.captured.size,0);
 h.destroy();
});
test('Touch drag works in portrait and rejects a drop outside the pot',()=>{
 const h=harness('material');h.resize(390,844);
 h.event('pointerdown',397,349,1,'touch');
 h.event('pointermove',1000,490,1,'touch');
 h.event('pointerup',1000,490,1,'touch');
 assert.equal(h.actions.length,0);
 h.event('pointerdown',397,349,1,'touch');
 h.event('pointermove',600,340,1,'touch');
 h.event('pointerup',600,340,1,'touch');
 assert.equal(h.actions[0]?.id,'pebbles');
 h.destroy();
});
test('Care controls unlock only relevant hit areas and language box is removed',()=>{
 const h=harness('care');
 h.click(1060,31);assert.equal(h.actions.length,0);
 h.click(1147,31);h.click(400,185);h.click(615,250);h.click(1040,222);
 assert.deepEqual(h.actions.map(e=>e.id),['mute','sun','electric','window']);
 h.render({light:'sun',air:true});
 h.click(615,250);h.click(1040,222);
 assert.equal(h.actions.length,4);
 h.destroy();
});
test('Nutrient drag survives resized touch coordinates and prevents repeated application',()=>{
 const h=harness('care');
 h.event('pointerdown',850,355,1,'touch');h.resize(390,844);
 h.event('pointermove',600,340,1,'touch');h.event('pointerup',600,340,1,'touch');
 assert.equal(h.actions[0]?.id,'nutrients');
 h.render({nutrients:true});
 h.event('pointerdown',850,355,1,'touch');h.event('pointerup',600,340,1,'touch');
 assert.equal(h.actions.length,1);h.destroy();
});
test('Water starts and stops only over pot, before and after a resize',()=>{
 const h=harness('care');
 h.event('pointerdown',340,350);h.event('pointermove',400,460);h.tick(1000);
 assert.equal(h.actions.length,0);
 h.event('pointermove',600,340);h.tick(1000);
 h.event('pointermove',400,460);h.tick(1000);
 h.resize(844,390);h.event('pointermove',600,340);h.tick(1000);
 h.event('pointerup',600,340);
 assert.deepEqual(h.actions.map(e=>e.id),['water-start','water-stop','water-start','water-stop','water-add']);
 assert.ok(Math.abs((h.actions.at(-1)?.amount??0)-60)<=1);
 h.destroy();
});
test('Pointer cancellation stops water and unrelated fingers cannot cancel a drag',()=>{
 const h=harness('care');h.resize(844,390);
 h.event('pointerdown',340,350,1,'touch');h.event('pointermove',600,340,1,'touch');h.tick(500);
 h.event('pointercancel',600,340,2,'touch');
 assert.deepEqual(h.actions.map(e=>e.id),['water-start']);
 h.event('pointercancel',600,340,1,'touch');
 assert.deepEqual(h.actions.map(e=>e.id),['water-start','water-stop','water-add']);
 h.destroy();
});

test('Grow and final summary controls remain responsive and non-interactive artwork is not a drop zone',()=>{
 const h=harness('care');
 h.resize(390,844);h.click(600,615);
 assert.equal(h.actions.at(-1)?.id,'grow');
 const planted={...initialActivity(),phase:'care' as const,material:'soil' as const,seed:'tomato' as const,air:true,light:'sun' as const,water:60,nutrients:true};
 const result=evaluatePlant(planted);
 h.render({...planted,phase:'growing',result});
 h.click(600,615);assert.equal(h.actions.length,1);
 h.render({...planted,phase:'result',result});
 h.click(1025,630);assert.equal(h.actions.at(-1)?.id,'showSummary');
 h.render({...planted,phase:'summary',result});
 h.click(878,84);h.click(444,565);h.click(736,565);
 assert.deepEqual(h.actions.slice(-3).map(a=>a.id),['dismissSummary','replay','menu']);
 h.destroy();
});
