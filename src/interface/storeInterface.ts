export type Material='soil'|'pebbles';
export type Seed='tomato'|'sunflower'|'bean';
export type LightSource='sun'|'electric';
export type Language='en'|'ar';
export type Phase='title'|'opening'|'menu'|'intro'|'material'|'seed'|'care'|'shutter'|'growing'|'result'|'summary'|'animalIntro'|'animalPreview';
export type Need='material'|'light'|'nutrients'|'air'|'water';
export type GrowthKind='healthy'|'dry'|'overwatered'|'struggling';
export interface GrowthResult {
 kind:GrowthKind;checks:Record<Need,boolean>;missing:Need[];health:number;
 clip:string;still:string;frames:number;durationMs:number;
}
export interface ActivityState {
 phase:Phase; material:Material|null; seed:Seed|null;
 pending:boolean; revision:number; water:number; light:LightSource|null; air:boolean; nutrients:boolean; muted:boolean; lang:Language; result:GrowthResult|null; summaryDismissed:boolean;
}
export interface Config {
 simId:string; title:string; isCreateJs:boolean;
 canvas:{width:number;height:number;fps:number};
 timings:{selectionHold:number};
 plants:Record<Seed,{waterMin:number;waterMax:number}>;
}
export interface RootState {
 activityName:string;activityState:ActivityState;config:Config|null;
}
export type Action=
 |{type:'LOAD_CONFIG';config:Config}|{type:'START'}|{type:'NEXT'}
 |{type:'SELECT_ANIMAL'}|{type:'SET_LIGHT';source:LightSource}|{type:'OPEN_WINDOW'}|{type:'ADD_NUTRIENTS'}|{type:'FINISH_CARE'}|{type:'GROWTH_ADVANCE';revision:number;from:'shutter'|'growing'|'result'}|{type:'SHOW_SUMMARY'}|{type:'DISMISS_SUMMARY'}|{type:'ADD_WATER';amount:number}|{type:'DRAIN'}|{type:'SELECT_PLANT'}|{type:'FILL';material:Material}
 |{type:'SELECT_SEED';seed:Seed}|{type:'ADVANCE';revision:number}
 |{type:'REPLAY'}|{type:'MENU'}|{type:'MUTE'}|{type:'LANG';lang:Language};
