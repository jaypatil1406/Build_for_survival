import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {initialActivity} from '../src/service/reducers.ts';
import {evaluatePlant} from '../src/service/plantGrowth.ts';
import type {ActivityState} from '../src/interface/storeInterface.ts';



const code=readFileSync(new URL('../public/common/libs/buildForSurvival.js',import.meta.url),'utf8');
function harness(phase:ActivityState['phase'], originalGauge=true){
 let clock=0,scheduled:(t:number)=>void=()=>{};
 let bounds={left:40,top:80,width:1200,height:675};
 const events=new Map<string,(e:any)=>void>(),actions:{id:string;amount?:number}[]=[];
 const captured=new Set<number>();
 let stage:Stage;
 function makeGraphics(){
  const calls:{name:string;args:any[]}[]=[];
  const graphics:any=new Proxy({calls},{get:(target,key)=>key==='calls'?target.calls:(...args:any[])=>{calls.push({name:String(key),args});return graphics}});
  return graphics;
 }
 class Container{
  children:any[]=[];
  addChild(...children:any[]){this.children.push(...children)}
  get numChildren(){return this.children.length}
  getChildAt(i:number){return this.children[i]}
  removeAllChildren(){this.children=[]}
 }
 class Stage extends Container{constructor(){super();stage=this}enableDOMEvents(){} update(){}}
 class Shape{graphics=makeGraphics()}
 class Shadow{constructor(..._args:any[]){}}
 class Text{label:string;constructor(label:string,..._args:any[]){this.label=label}}
 class Gauge{totalFrames=1;gotoAndStop(){}getBounds(){return {x:-43.7,y:-171.1,width:87.4,height:342.3}}}
 const canvas={width:1920,height:1080,style:{cursor:''},getBoundingClientRect:()=>bounds,
  focus(){},setPointerCapture:(id:number)=>captured.add(id),hasPointerCapture:(id:number)=>captured.has(id),
  releasePointerCapture:(id:number)=>{captured.delete(id)},
  addEventListener:(name:string,fn:any)=>events.set(name,fn),removeEventListener:(name:string)=>events.delete(name)};
 const win:any={createjs:{Stage,Container,Shape,Text,Shadow},SurvivalPlantAssets:{libs:{plant:originalGauge?{Symbol35:Gauge}:{}},images:{},posters:{}},addEventListener(){},removeEventListener(){}};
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
 const drawnShapes=()=>stage.children[0].children.filter((child:any)=>child.graphics);
 const highlighted=()=>['material','light','nutrients','air','water'].filter((_,i)=>drawnShapes().some((child:any)=>child.graphics.calls.some((c:any)=>c.name==='beginStroke'&&c.args[0]==='#24c8ed')&&child.graphics.calls.some((c:any)=>c.name==='drawRoundRect'&&c.args[0]===47&&c.args[1]===97+i*84)));
 const hasGuideTick=()=>drawnShapes().some((child:any)=>child.graphics.calls.some((c:any)=>c.name==='beginFill'&&c.args[0]==='#65aa58')&&child.graphics.calls.some((c:any)=>c.name==='drawEllipse'&&c.args[0]===117));
 const meter=()=>stage.children[0].children.find((child:any)=>child instanceof Gauge);
 const gaugeFill=()=>drawnShapes().flatMap((child:any)=>{
  const calls=child.graphics.calls;
  const fill=calls.find((c:any)=>c.name==='beginFill'&&['#8dcc68','#ff6d6d','#4eaaff'].includes(c.args[0]));
  const rect=calls.find((c:any)=>c.name==='drawRect');
  return fill&&rect?[{color:fill.args[0],x:rect.args[0],y:rect.args[1],w:rect.args[2],h:rect.args[3]}]:[];
 });
 const nutrientPile=()=>drawnShapes().find((child:any)=>child.x===89&&child.y===292&&child.graphics.calls.filter((c:any)=>c.name==='drawEllipse').length>=500);
 const labels=()=>stage.children[0].children.filter((child:any)=>child instanceof Text).map((child:Text)=>child.label);
 return {actions,event,tick,resize,click,render,captured,highlighted,hasGuideTick,meter,gaugeFill,nutrientPile,labels,destroy:()=>engine.destroy()};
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

test('Every guide card highlights only during its interaction or animation',()=>{
 const h=harness('material');
 assert.deepEqual(h.highlighted(),[]);
 h.event('pointerdown',268,348);h.tick(40);
 assert.deepEqual(h.highlighted(),['material']);
 h.event('pointerup',600,340);h.render({material:'soil',pending:true,revision:1});
 assert.deepEqual(h.highlighted(),['material']);
 h.tick(1620);assert.deepEqual(h.highlighted(),[]);
 assert.equal(h.hasGuideTick(),false);
 h.render({phase:'care',material:'soil',seed:'tomato',revision:2});
 assert.deepEqual(h.highlighted(),[]);
 h.event('pointerdown',400,185);h.tick(40);
 assert.deepEqual(h.highlighted(),['light']);
 h.event('pointerup',400,185);h.render({phase:'care',material:'soil',seed:'tomato',light:'sun'});
 assert.deepEqual(h.highlighted(),['light']);
 h.tick(660);assert.deepEqual(h.highlighted(),[]);
 h.event('pointerdown',1040,222);h.tick(40);
 assert.deepEqual(h.highlighted(),['air']);
 h.event('pointerup',1040,222);h.render({phase:'care',material:'soil',seed:'tomato',light:'sun',air:true});
 assert.deepEqual(h.highlighted(),['air']);
 h.tick(1300);assert.deepEqual(h.highlighted(),[]);
 assert.equal(h.hasGuideTick(),false);
 h.destroy();
});
test('Water glow follows pickup, watering and release even after reaching the target level',()=>{
 const h=harness('care');h.render({water:60});
 assert.deepEqual(h.highlighted(),[]);
 h.event('pointerdown',340,350);h.tick(40);
 assert.deepEqual(h.highlighted(),['water']);
 h.event('pointermove',600,340);h.tick(300);
 assert.deepEqual(h.highlighted(),['water']);
 h.event('pointerup',600,340);h.render({water:69});
 assert.deepEqual(h.highlighted(),[]);
 assert.equal(h.hasGuideTick(),false);
 h.destroy();
});
test('Nutrient glow survives the entire pour but disappears after animation or cancelled drag',()=>{
 const h=harness('care');
 h.event('pointerdown',850,355);h.tick(40);
 assert.deepEqual(h.highlighted(),['nutrients']);
 h.event('pointercancel',850,355);h.tick(40);
 assert.deepEqual(h.highlighted(),[]);
 h.event('pointerdown',850,355);h.event('pointerup',600,340);
 h.render({nutrients:true});
 assert.deepEqual(h.highlighted(),['nutrients']);
 h.tick(3800);assert.deepEqual(h.highlighted(),['nutrients']);
 h.tick(240);assert.deepEqual(h.highlighted(),[]);
 assert.equal(h.hasGuideTick(),false);
 h.destroy();
});
test('Electric light and replay clear guide highlights after the interaction',()=>{
 const h=harness('care');
 h.click(615,250);h.render({light:'electric'});
 assert.deepEqual(h.highlighted(),['light']);
 h.tick(340);assert.deepEqual(h.highlighted(),[]);
 h.event('pointerdown',340,350);h.tick(40);
 assert.deepEqual(h.highlighted(),['water']);
 h.render({phase:'material',revision:1});
 assert.deepEqual(h.highlighted(),[]);
 h.destroy();
});

test('Original water gauge draws one proportional, color-coded fill with no separate percentage or drain button',()=>{
 const h=harness('care');
 assert.equal(h.meter(),undefined);
 h.render({water:10});
 assert.ok(h.meter());
 const [low]=h.gaugeFill();
 assert.equal(low.color,'#ff6d6d');assert.equal(h.gaugeFill().length,1);
 h.render({water:60});
 const [good]=h.gaugeFill();
 assert.equal(good.color,'#8dcc68');assert.equal(h.gaugeFill().length,1);
 assert.ok(Math.abs(good.h/low.h-6)<0.0001);
 assert.ok(Math.abs(good.y+good.h-low.y-low.h)<0.0001);
 assert.ok(!h.labels().includes('60%'));assert.ok(!h.labels().includes('drain'));
 h.render({water:100});
 const [full]=h.gaugeFill();
 assert.equal(full.color,'#4eaaff');assert.equal(h.gaugeFill().length,1);
 assert.ok(Math.abs(full.h/low.h-10)<0.0001);
 assert.equal(full.w,good.w);assert.equal(full.x,good.x);
 h.destroy();
});
test('Water gauge fill grows during watering and clears after reset, including fallback artwork',()=>{
 const h=harness('care',false);
 h.event('pointerdown',340,350);h.event('pointermove',600,340);h.tick(300);
 const [first]=h.gaugeFill();
 h.tick(1000);const [second]=h.gaugeFill();
 assert.ok(second.h>first.h);assert.equal(h.gaugeFill().length,1);
 h.event('pointerup',600,340);h.render({water:0});
 assert.deepEqual(h.gaugeFill(),[]);
 h.destroy();
});
test('Nutrients card uses a stable textured mound and still highlights during drag',()=>{
 const h=harness('care');const pile=h.nutrientPile();
 assert.ok(pile);assert.equal(pile.alpha,1);
 h.event('pointerdown',850,355);h.tick(40);
 assert.equal(h.nutrientPile(),pile);assert.deepEqual(h.highlighted(),['nutrients']);
 h.event('pointercancel',850,355);h.tick(40);
 assert.equal(h.nutrientPile(),pile);assert.deepEqual(h.highlighted(),[]);
 h.destroy();
});
