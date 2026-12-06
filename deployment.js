const root=new URL('./',import.meta.url);
async function readConfig(signal){
  const response=await fetch(new URL(`config.json?t=${Date.now()}`,root),{cache:'no-store',signal});
  if(!response.ok)throw new Error('Deployment configuration unavailable.');
  return response.json();
}
export const deployment=await readConfig(AbortSignal.timeout(5000)).catch(()=>({apiBase:null,version:null,reloadMs:30000}));
export const siteUrl=()=>new URL('./',root);
export const assetUrl=path=>path?.startsWith('/')?new URL(path.slice(1),root).href:path;
export function apiUrl(path){
  if(deployment.apiBase===null)throw new Error('Game server not connected.');
  return new URL(path, deployment.apiBase||root.origin).href;
}
// One bounded request at a time. Hidden pages retain no timer or live request.
export function startUpdateChecks({canReload=()=>true,reload=()=>location.reload()}={}){
  let stopped=false,timer,controller,epoch=0;
  const interval=Math.max(1000,Math.min(60000,deployment.reloadMs||30000));
  function pause(){epoch++;clearTimeout(timer);controller?.abort();controller=null;}
  async function check(){
    if(stopped||document.hidden)return;
    const current=epoch;controller=new AbortController();const requestController=controller;const deadline=setTimeout(()=>requestController.abort(),5000);
    try{
      const next=await readConfig(controller.signal);
      if(current!==epoch||stopped)return;
      if(next.version&&next.version!==deployment.version&&canReload()){stop();reload();return;}
    }catch{}finally{clearTimeout(deadline);if(!stopped&&current===epoch&&!document.hidden)timer=setTimeout(check,interval);}
  }
  function resume(){pause();if(!stopped&&!document.hidden)timer=setTimeout(check,interval);}
  function stop(){stopped=true;pause();document.removeEventListener('visibilitychange',resume);window.removeEventListener('pagehide',pause);window.removeEventListener('pageshow',resume);}
  document.addEventListener('visibilitychange',resume);window.addEventListener('pagehide',pause);window.addEventListener('pageshow',resume);resume();return stop;
}
