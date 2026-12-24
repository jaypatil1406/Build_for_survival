import {useCallback} from 'react';
function post(event:unknown){window.postMessage(event,location.origin);if(window.parent!==window)window.parent.postMessage(event,'*')}
export function useEventSender(){return useCallback((name:string,data:unknown={})=>post({originId:'SIMULATION',name,data,occurredOn:Date.now()}),[])}
export function useProgressEventSender(){return useCallback((status:string,currentState:unknown)=>post({originId:'SIMULATION',name:'simulation-progress-event',status,currentState}),[])}
