import type {Action,RootState,ActivityState} from '../interface/storeInterface.ts';
import {evaluatePlant} from './plantGrowth.ts';
export const initialActivity=():ActivityState=>({phase:'title',material:null,seed:null,pending:false,water:0,light:null,air:false,nutrients:false,revision:0,muted:false,lang:'en',result:null,summaryDismissed:false});
const initial:RootState={activityName:'SIMULATION',activityState:initialActivity(),config:null};
export default function rootReducer(state=initial,action:Action):RootState{
 const s=state.activityState;
 const update=(patch:Partial<ActivityState>):RootState=>({...state,activityState:{...s,...patch}});
 switch(action.type){
  case 'LOAD_CONFIG':return {...state,config:action.config};
  case 'START':return s.phase==='title'?update({phase:'opening'}):state;
  case 'NEXT':return s.phase==='opening'?update({phase:'menu'}):s.phase==='intro'?update({phase:'material'}):s.phase==='animalIntro'?update({phase:'animalPreview'}):state;
  case 'SELECT_ANIMAL':return s.phase==='menu'?update({...initialActivity(),phase:'animalIntro',lang:s.lang,muted:s.muted,revision:s.revision+1}):state;
  case 'SET_LIGHT':return s.phase==='care'&&!s.light?update({light:action.source}):state;
  case 'OPEN_WINDOW':return s.phase==='care'&&!s.air?update({air:true}):state;
  case 'ADD_NUTRIENTS':return s.phase==='care'&&!s.nutrients?update({nutrients:true}):state;
  case 'FINISH_CARE':return s.phase==='care'&&s.seed&&s.material?update({phase:'shutter',result:evaluatePlant(s,state.config?.plants),revision:s.revision+1,summaryDismissed:false}):state;
  case 'GROWTH_ADVANCE':
   if(s.phase!==action.from||s.revision!==action.revision||!s.result)return state;
   if(s.phase==='shutter')return update({phase:'growing'});
   if(s.phase==='growing')return update({phase:'result'});
   return s.phase==='result'&&!s.summaryDismissed?update({phase:'summary'}):state;
  case 'SHOW_SUMMARY':return s.phase==='result'?update({phase:'summary'}):state;
  case 'DISMISS_SUMMARY':return s.phase==='summary'?update({phase:'result',summaryDismissed:true}):state;
  case 'ADD_WATER':return s.phase==='care'&&Number.isFinite(action.amount)?update({water:Math.max(0,Math.min(100,s.water+Math.max(0,action.amount)))}):state;
  case 'DRAIN':return s.phase==='care'?update({water:0}):state;
  case 'SELECT_PLANT':return s.phase==='menu'?update({...initialActivity(),phase:'intro',lang:s.lang,muted:s.muted,revision:s.revision+1}):state;
  case 'FILL':return s.phase==='material'?update({material:action.material,pending:true,revision:s.revision+1}):state;
  case 'SELECT_SEED':return s.phase==='seed'?update({seed:action.seed,pending:true,revision:s.revision+1}):state;
  case 'ADVANCE':
   if(!s.pending||s.revision!==action.revision)return state;
   return s.phase==='material'&&s.material?update({phase:'seed',pending:false}):s.phase==='seed'&&s.seed?update({phase:'care',pending:false}):state;
  case 'MENU':return update({...initialActivity(),phase:'menu',lang:s.lang,muted:s.muted,revision:s.revision+1});
  case 'REPLAY':return update({...initialActivity(),phase:'material',lang:s.lang,muted:s.muted,revision:s.revision+1});
  case 'LANG':return update({lang:action.lang});
  case 'MUTE':return update({muted:!s.muted});
  default:return state;
 }
}
