import {useLayoutEffect,useState,type RefObject} from 'react';

export function fitCanvas(width:number,height:number,designWidth=1920,designHeight=1080){
 const scale=Math.min(width/designWidth,height/designHeight);
 return {width:designWidth*scale,height:designHeight*scale,scale};
}
export default function useCanvasScale(viewport:RefObject<HTMLDivElement>,width:number,height:number){
 const [fit,setFit]=useState(()=>fitCanvas(window.innerWidth,window.innerHeight,width,height));
 useLayoutEffect(()=>{
  const element=viewport.current;
  if(!element)return;
  const resize=()=>{const r=element.getBoundingClientRect();setFit(fitCanvas(r.width,r.height,width,height))};
  resize();
  const observer=new ResizeObserver(resize);observer.observe(element);
  window.addEventListener('resize',resize);
  return()=>{observer.disconnect();window.removeEventListener('resize',resize)};
 },[viewport,width,height]);
 return fit;
}
