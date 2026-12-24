import type {ActivityState,Config,GrowthResult,Need,Seed,GrowthKind} from '../interface/storeInterface.ts';


export const defaultPlants:Config['plants']={
 bean:{waterMin:35,waterMax:75},
 sunflower:{waterMin:35,waterMax:65},
 tomato:{waterMin:55,waterMax:72}
};
export const SHUTTER_MS=3000;
export const RESULT_HOLD_MS=9300;
export const FAILURE_HOLD_MS=4800;

const frames:Record<Seed,{healthy:number;dry:number;overwatered:number;pebble:number;soil:number}>={
 tomato:{healthy:248,dry:96,overwatered:120,pebble:162,soil:240},
 sunflower:{healthy:288,dry:96,overwatered:120,pebble:177,soil:216},
 bean:{healthy:336,dry:96,overwatered:120,pebble:181,soil:216}
};
const seedNames:Record<Seed,string>={tomato:'Tomato',sunflower:'Sunflower',bean:'Beans'};
export function evaluatePlant(s:ActivityState,plants=defaultPlants):GrowthResult{
 const seed=s.seed??'bean',zone=plants[seed],pebble=s.material==='pebbles';
 const checks:Record<Need,boolean>={
  material:s.material==='soil',
  light:s.light==='sun',
  nutrients:s.nutrients,
  air:s.air,
  water:s.water>=zone.waterMin&&s.water<=zone.waterMax
 };
 const missing=(Object.keys(checks) as Need[]).filter(key=>!checks[key]);
 const kind:GrowthKind=s.water<zone.waterMin?'dry':s.water>zone.waterMax?'overwatered':missing.length?'struggling':'healthy';
 const prefix='mc'+seedNames[seed];
 const suffix=kind==='healthy'?'HealthyPlantAnim':
   kind==='dry'?'CaseOne'+(pebble?'Pebble':'Soil')+'PlantNotGrowAnim':
   kind==='overwatered'?'CaseTwo'+(pebble?'Pebble':'Soil')+'PlantNotGrowAnim':
   pebble?'CaseThreePebbleStrugglingPlant':'CaseFourSoilStrugglingPlant';
 const clip=prefix+suffix;
 const count=frames[seed][kind==='struggling'?(pebble?'pebble':'soil'):kind];
 
 const score=20*(5-missing.length)+(pebble?5:0);
 const health=kind==='healthy'?100:kind==='dry'||kind==='overwatered'?0:Math.min(75,score);
 
 const still=clip==='mcTomatoCaseThreePebbleStrugglingPlant'?'mcTomatoCaseThreeStrugglingPlant':clip;
 return {kind,checks,missing,health,clip,still,frames:count,durationMs:Math.round(count/24*1000)};
}
