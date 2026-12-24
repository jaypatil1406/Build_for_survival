import type {Language} from '../interface/storeInterface';
const path='./common/media/audio/plant/';
const voice:Record<string,string>={chooseMaterial:'mcPlantIntro_OST.mp3',chooseSeed:'Choose the type of seed..mp3',carePrompt:'mcOmarPlantFactorsUnlockAnim.mp3'};
const effects:Record<string,string>={soil:'mcSoilPoursAnim.mp3',pebbles:'mcPebblePoursAnim.mp3',tomato:'mcTomatoSeedDropAnim.mp3',sunflower:'mcSunflowerSeedDropAnim.mp3',bean:'mcBeansSeedDropAnim.mp3',sun:'mcBlind.mp3',window:'mcWindow.mp3',nutrients:'mcFertilizerPoursAnim.mp3'};
let player:HTMLAudioElement|undefined;
let sound:HTMLAudioElement|undefined;
let water:HTMLAudioElement|undefined;
export function stopNarration(){player?.pause();player=undefined;window.speechSynthesis?.cancel()}
export function stopEffects(){sound?.pause();sound=undefined}
export function stopAudio(){stopNarration();stopEffects();setWatering(false,true)}

export function playGrowthSound(clip:string,muted:boolean){
 stopEffects();if(muted)return;
 sound=new Audio(path+'plantSFX/'+encodeURIComponent(clip)+'.mp3');sound.volume=.65;sound.play().catch(()=>{});
}
export function playSuccessVoice(lang:Language,muted:boolean){
 stopNarration();if(muted||lang!=='en')return;
 player=new Audio(path+'mcAishaPlantCorrectAnim.mp3');player.play().catch(()=>{});
}
export function narrate(key:string,text:string,lang:Language,muted:boolean){
 stopNarration();if(muted)return;
 const speak=()=>{if(!window.speechSynthesis)return;const u=new SpeechSynthesisUtterance(text);u.lang=lang==='ar'?'ar-AE':'en-GB';window.speechSynthesis.speak(u)};
 if(lang==='en'&&voice[key]){player=new Audio(path+encodeURIComponent(voice[key]));const current=player;current.play().catch(()=>{if(player===current)speak()})}
 else speak();
}
export function playInteraction(id:string,muted:boolean){
 if(muted||!effects[id])return;
 sound?.pause();sound=new Audio(path+'plantSFX/'+effects[id]);sound.volume=.65;sound.play().catch(()=>{});
}


export function setWatering(active:boolean,muted:boolean){
 if(!active||muted){
  if(water){water.pause();water.currentTime=0}
  return;
 }
 if(!water){water=new Audio(path+'plantSFX/mcWaterCan.mp3');water.loop=true;water.volume=.6}
 if(water.paused)water.play().catch(()=>{});
}
