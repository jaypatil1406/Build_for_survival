export async function readJSONFile<T>(path:string):Promise<T>{
  const res=await fetch(path);
  if(!res.ok)throw new Error('Unable to load '+path);
  return res.json();
}
export function loadCJSLib(path:string):Promise<void>{
  return new Promise((resolve,reject)=>{
    if((window as any).BuildForSurvival)return resolve();
    const el=document.createElement('script');el.src=path;el.onload=()=>resolve();
    el.onerror=()=>reject(new Error('Unable to load animation library '+path));document.head.appendChild(el);
  });
}
