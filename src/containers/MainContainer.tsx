import {useEffect,useRef,useState} from 'react';
import {useDispatch,useSelector} from 'react-redux';
import type {Config,RootState,Action,Language} from '../interface/storeInterface';
import CreateJSCompClass,{type CanvasEngine} from '../components/CreateJSCompClass';
import useCanvasScale from '../components/useCanvasScale';
import {readJSONFile} from '../utility/Helper';
import {useEventSender,useProgressEventSender} from '../utility/useEventSender';
import {narrate,playInteraction,stopAudio,stopNarration,setWatering,playGrowthSound,playSuccessVoice,stopEffects} from '../utility/audioHelper';
import {SHUTTER_MS,RESULT_HOLD_MS,FAILURE_HOLD_MS} from '../service/plantGrowth';
type Texts=Record<Language,Record<string,string>>;
const WIDTH=1920,HEIGHT=1080;
let load:Promise<[Config,Texts]>|undefined;
function initialize(){
 return load??=Promise.all([readJSONFile<Config>('./data/simConfig.json'),readJSONFile<Texts>('./data/text.json'),window.SurvivalPlantAssets.ready,document.fonts.load('700 24px Signika')]).then(([config,texts])=>[config,texts]);
}
export default function MainContainer(){
 const viewport=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 const engine=useRef<CanvasEngine|null>(null),handler=useRef<(id:string,amount?:number)=>void>(()=>{});
 const {activityState:s,config}=useSelector((state:RootState)=>state);
 const dispatch=useDispatch(),send=useEventSender(),progress=useProgressEventSender();
 const [texts,setTexts]=useState<Texts|null>(null),[error,setError]=useState(false);
 const fit=useCanvasScale(viewport,WIDTH,HEIGHT);
 const t=(key:string)=>texts?.[s.lang]?.[key]??texts?.en?.[key]??({loading:'Loading Science Corner…',error:'Unable to load the activity. Reload to try again.'}[key]||key);
 const ready=!!config&&!!texts;
 const prompt=s.phase==='material'?'chooseMaterial':s.phase==='seed'?'chooseSeed':s.phase==='care'?'carePrompt':s.phase==='animalPreview'?'animalPreview':null;
 handler.current=(id,amount)=>{
  if(id==='reload'){location.reload();return}
  if(!ready)return;
  if(id==='water-start'||id==='water-stop'){if(id==='water-start')stopNarration();setWatering(id==='water-start',s.muted);return}
  let action:Action|undefined;
  if(id==='start')action={type:'START'};
  else if(id==='next')action={type:'NEXT'};
  else if(id==='plant')action={type:'SELECT_PLANT'};
  else if(id==='animal')action={type:'SELECT_ANIMAL'};
  else if(id==='sun'||id==='electric')action={type:'SET_LIGHT',source:id};
  else if(id==='window')action={type:'OPEN_WINDOW'};
  else if(id==='nutrients')action={type:'ADD_NUTRIENTS'};
  else if(id==='grow')action={type:'FINISH_CARE'};
  else if(id==='showSummary')action={type:'SHOW_SUMMARY'};
  else if(id==='dismissSummary')action={type:'DISMISS_SUMMARY'};
  else if(id==='resultAudio'&&s.result){if(s.result.kind==='healthy')playSuccessVoice(s.lang,s.muted);else playGrowthSound(s.result.clip,s.muted);return}
  else if(id==='water-add')action={type:'ADD_WATER',amount:amount??0};
  else if(id==='drain')action={type:'DRAIN'};
  else if(id==='replay')action={type:'REPLAY'};
  else if(id==='menu')action={type:'MENU'};
  else if(id==='mute')action={type:'MUTE'};
  else if(id==='narrate'&&prompt){narrate(prompt,t(prompt),s.lang,s.muted);return}
  else if((id==='soil'||id==='pebbles')&&s.phase==='material')action={type:'FILL',material:id};
  else if((id==='tomato'||id==='bean'||id==='sunflower')&&s.phase==='seed')action={type:'SELECT_SEED',seed:id};
  if(action){if(id==='menu'||id==='replay'||id==='grow')stopAudio();dispatch(action);if(id!=='water-add')playInteraction(id,s.muted);send('interaction',{mode:id==='animal'||s.phase==='animalIntro'||s.phase==='animalPreview'?'animal':'plant',id,amount})}
 };
 useEffect(()=>{
  if(!canvas.current)return;
  engine.current=CreateJSCompClass.create(canvas.current,(id,amount)=>handler.current(id,amount));
  return()=>{engine.current?.destroy();engine.current=null;stopAudio()};
 },[]);
 useEffect(()=>{
  let alive=true;
  initialize().then(([c,d])=>{if(!alive)return;setTexts(d);dispatch({type:'LOAD_CONFIG',config:c});if(new URLSearchParams(location.search).get('isRTL')==='true')dispatch({type:'LANG',lang:'ar'});send('simulation-loaded')}).catch(()=>{if(alive)setError(true)});
  return()=>{alive=false};
 },[dispatch,send]);
 useEffect(()=>{engine.current?.render({state:s,ready,error,fps:config?.canvas.fps??30,shutterMs:SHUTTER_MS,waterRange:config?.plants[s.seed??'bean']??{waterMin:35,waterMax:75},t})},[s,ready,error,texts,config]);
 useEffect(()=>{
  if(!s.pending||!config)return;
  const timer=setTimeout(()=>dispatch({type:'ADVANCE',revision:s.revision}),config.timings.selectionHold);
  return()=>clearTimeout(timer);
 },[s.pending,s.revision,config,dispatch]);
 useEffect(()=>{
  if(!ready||!s.result)return;
  const duration=s.phase==='shutter'?SHUTTER_MS:s.phase==='growing'?s.result.durationMs:
    s.phase==='result'&&!s.summaryDismissed?(s.result.kind==='healthy'?RESULT_HOLD_MS:FAILURE_HOLD_MS):null;
  if(duration===null)return;
  const from=s.phase as 'shutter'|'growing'|'result';
  const timer=setTimeout(()=>dispatch({type:'GROWTH_ADVANCE',from,revision:s.revision}),duration);
  return()=>clearTimeout(timer);
 },[ready,s.phase,s.result,s.revision,s.summaryDismissed,dispatch]);
 useEffect(()=>{
  if(!ready||!s.result)return;
  if(s.phase==='shutter'||s.phase==='growing'){stopNarration();playGrowthSound(s.phase==='shutter'?'mcShutter':s.result.clip,s.muted);}
  else if(s.phase==='result'&&!s.summaryDismissed){stopEffects();if(s.result.kind==='healthy')playSuccessVoice(s.lang,s.muted);send('plant-result',{seed:s.seed,health:s.result.health,kind:s.result.kind,missing:s.result.missing});}
  else if(s.phase==='summary'){stopEffects();}
 },[ready,s.phase,s.result,s.revision,s.summaryDismissed]);
 useEffect(()=>{
  if(ready&&prompt)narrate(prompt,t(prompt),s.lang,s.muted);else if(s.phase!=='result'&&s.phase!=='summary')stopNarration();
  if(s.muted)stopAudio();
  if(s.phase!=='care')setWatering(false,s.muted);
 },[ready,prompt,s.lang,s.muted]);
 useEffect(()=>{
  if(ready)progress(s.phase==='title'?'NOT_STARTED':'IN_PROGRESS',{screenId:s.phase,plant:s,plantResult:s.result,plantCompleted:s.result?.kind==='healthy'&&(s.phase==='result'||s.phase==='summary'),__v:2});
 },[s,ready,progress]);
 return <div className="game-viewport" ref={viewport}><canvas ref={canvas} className="game-canvas" width={WIDTH} height={HEIGHT} style={{width:fit.width,height:fit.height}} tabIndex={0} role="application" aria-label={t('title')+'. '+(prompt?t(prompt)+'. ':'')+t('keyboard')}/></div>;
}
