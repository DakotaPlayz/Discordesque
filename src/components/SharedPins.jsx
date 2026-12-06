import {useState,useEffect,useCallback,useRef} from 'react';
import {Pin,X} from 'lucide-react';
import {supabase} from '../lib/supabase.js';
export function useSharedPins(kind,id,canManage){
 const table=kind==='dm'?'mirlume_dm_pins':'mirlume_channel_pins',source=kind==='dm'?'direct_messages':'messages',field=kind==='dm'?'conversation_id':'channel_id';
 const [state,setState]=useState({key:'',rows:[],error:''}),[busy,setBusy]=useState(false);
 const key=kind+':'+id, generation=useRef(0);
 const refresh=useCallback(async()=>{
  if(!id)return;const seq=++generation.current;
  const {data,error}=await supabase.from(table).select('message_id,created_at,message:'+source+'!inner(id,body,created_at,'+field+')').eq('message.'+field,id).order('created_at',{ascending:false}).limit(100);
  if(seq!==generation.current)return;
  setState({key,rows:data||[],error:error?.message||''});
 },[table,source,field,id,key]);
 useEffect(()=>{void refresh().catch(()=>{});const t=setInterval(()=>{if(document.visibilityState==='visible')void refresh().catch(()=>{});},12000);return()=>{clearInterval(t);generation.current++;};},[refresh]);
 const rows=state.key===key?state.rows:[];
 const has=m=>rows.some(x=>String(x.message_id)===String(m.id));
 async function toggle(m){
  if(!id||!canManage||busy)return;setBusy(true);
  try{const q=supabase.from(table);const {error}=await (has(m)?q.delete().eq('message_id',m.id):q.insert({message_id:m.id}));if(error)throw error;await refresh();}
  catch(e){setState(old=>({...old,key,error:e.message||'Could not update pin.'}));}finally{setBusy(false);}
 }
 return {rows,has,toggle,busy,canManage,error:state.key===key?state.error:''};
}
export function SharedPins({pins}){
 const [open,setOpen]=useState(false);
 return <div className="next-bookmarks"><button type="button" className="secondary-button" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Pin size={16}/> Pins ({pins.rows.length})</button>{open&&<div className="next-bookmark-list"><small>Shared with this conversation</small>{!pins.rows.length&&<p>No pinned messages.</p>}{pins.rows.map(r=><div key={r.message_id}><span>{r.message?.body||'Message'}</span>{pins.canManage&&<button type="button" disabled={pins.busy} className="icon-button" aria-label="Unpin message" onClick={()=>pins.toggle({id:r.message_id})}><X size={16}/></button>}</div>)}</div>}{pins.error&&<small role="alert">{pins.error}</small>}</div>;
}
