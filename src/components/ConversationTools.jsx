import {supabase} from '../lib/supabase.js';
import {useState,useEffect,useRef} from 'react';
import {MoreHorizontal,Reply,Pencil,Trash2,Search,X} from 'lucide-react';
// Local drafts remain usable if the network or new table is unavailable.
const draftWrites=new Map();
export function useConversationDraft(uid,kind,id){
 const key='mirlume-draft:'+uid+':'+kind+':'+id;
 const [drafts,setDrafts]=useState({});
 const changed=useRef({});
 function read(k){try{return localStorage.getItem(k)||'';}catch{return '';}}
 function store(k,v){try{if(v)localStorage.setItem(k,v);else localStorage.removeItem(k);}catch{}}
 const value=id?(drafts[key]??read(key)):'';
 useEffect(()=>{
  if(!id||!uid)return;let live=true;const rev=changed.current[key]||0;
  async function load(){
   const {data,error}=await supabase.from('mirlume_synced_drafts').select('body').eq('user_id',uid).eq('kind',kind).eq('conversation_id',id).maybeSingle();
   if(!live||error||!data||(changed.current[key]||0)!==rev||draftWrites.has(key)||read(key))return;
   setDrafts(p=>({...p,[key]:data.body}));store(key,data.body);
  }
  void load().catch(()=>{});return()=>{live=false;};
 },[key,uid,kind,id]);
 function setValue(v){
  if(!id)return;changed.current[key]=(changed.current[key]||0)+1;
  setDrafts(p=>({...p,[key]:v}));store(key,v);
  const previous=draftWrites.get(key);if(previous?.timer)clearTimeout(previous.timer);
  const job={chain:previous?.chain||Promise.resolve()};
  const write=()=>{job.timer=null;job.chain=job.chain.catch(()=>{}).then(async()=>{
   if(v){await supabase.from('mirlume_synced_drafts').upsert({user_id:uid,kind,conversation_id:id,body:v,updated_at:new Date().toISOString()});}
   else{await supabase.from('mirlume_synced_drafts').delete().eq('user_id',uid).eq('kind',kind).eq('conversation_id',id);}
  }).catch(()=>{}).finally(()=>{if(draftWrites.get(key)===job)draftWrites.delete(key);});};
  draftWrites.set(key,job);if(v)job.timer=setTimeout(write,500);else write();
 }
 return [value,setValue];
}
export function MessageActions({message,own,onReply,onEdit,onDelete}){
 const [open,setOpen]=useState(false);const root=useRef(null);
 useEffect(()=>{if(!open)return;const close=e=>{if(!root.current?.contains(e.target))setOpen(false);};const key=e=>{if(e.key==='Escape')setOpen(false);};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key);};},[open]);
 function act(fn){setOpen(false);fn(message);}
 return <div className="next-message-actions" ref={root}><button type="button" className="next-more-action" aria-label="Message actions" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><MoreHorizontal size={18}/></button><div className={'next-action-options'+(open?' is-open':'')}><button type="button" onClick={()=>act(onReply)}><Reply size={15}/> Reply</button>{own&&<><button type="button" onClick={()=>act(onEdit)}><Pencil size={15}/> Edit</button><button type="button" onClick={()=>act(onDelete)}><Trash2 size={15}/> Delete</button></>}</div></div>;
}
export function ConversationSearch({value,onChange}){
 const [open,setOpen]=useState(false);const input=useRef(null);
 useEffect(()=>{if(open)input.current?.focus();},[open]);
 return <div className={'next-message-search'+(open||value?' search-open':'')}><button type="button" className="next-search-toggle" aria-label={open?'Close search':'Search conversation'} aria-expanded={open||Boolean(value)} onClick={()=>{if(open||value){onChange('');setOpen(false);}else setOpen(true);}}>{open||value?<X size={18}/>:<Search size={18}/>}<span>{open||value?'Close':'Search'}</span></button><input ref={input} aria-label="Search conversation history" placeholder="Search conversation history…" value={value} onChange={e=>onChange(e.target.value)}/>{value&&<button type="button" className="secondary-button" onClick={()=>onChange('')}>Clear</button>}</div>;
}
export function ReplyPreview({reply,onCancel}){return reply&&<div className="next-reply-preview"><span>Replying to: {reply.body}</span><button type="button" onClick={onCancel} aria-label="Cancel reply">×</button></div>}

export function useHistorySearch(table,field,id,query,loaded,columns){
 const [state,setState]=useState({key:'',rows:[],error:'',loading:false});
 const term=query.trim(),key=JSON.stringify([id,term]);
 useEffect(()=>{if(!id||!term)return;let live=true;setState({key,rows:[],error:'',loading:true});const timer=setTimeout(async()=>{const pattern='%'+term.replace(/[\\%_]/g,c=>'\\'+c)+'%';const {data,error}=await supabase.from(table).select(columns).eq(field,id).ilike('body',pattern).order('created_at',{ascending:false}).limit(100);if(live)setState({key,rows:(data||[]).reverse(),error:error?.message||'',loading:false});},250);return()=>{live=false;clearTimeout(timer);};},[table,field,id,term,columns,key]);
 return term?{rows:state.key===key?state.rows:[],loading:state.key!==key||state.loading,error:state.key===key?state.error:''}:{rows:loaded,loading:false,error:''};
}

/** Edit separately from the saved draft, scoped to a single conversation. */
export function useComposerEdit(id,uid,messages,field){
 const [entry,setEntry]=useState(null);
 const input=useRef(null);
 const edit=entry?.scope===id?entry:null;
 useEffect(()=>{setEntry(null);},[id]);
 useEffect(()=>{if(edit){const el=input.current;el?.focus();el?.setSelectionRange(el.value.length,el.value.length);}},[edit?.id]);
 function start(message){
  if(!id||message?.author_id!==uid||message[field]!==id)return;
  setEntry({scope:id,id:message.id,body:message.body||''});
 }
 function cancel(){setEntry(null);input.current?.focus();}
 function change(body){setEntry(prev=>prev?.scope===id?{...prev,body}:prev);}
 function keys(e,draft,busy,submit){
  if(e.nativeEvent.isComposing||e.isComposing)return;
  if(e.key==='Escape'&&edit&&!busy){e.preventDefault();e.stopPropagation();cancel();return;}
  if(e.key==='ArrowUp'&&!edit&&!draft&&!busy&&!e.shiftKey&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
   const last=[...messages].reverse().find(m=>m.author_id===uid&&m[field]===id&&m.body?.trim());
   if(last){e.preventDefault();start(last);}return;
  }
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(!busy)submit();}
 }
 return {edit,input,start,cancel,change,keys};
}
export function EditPreview({onCancel,busy}){
 return <div className="next-edit-preview" role="status"><Pencil size={17}/><div><strong>Editing message</strong><small>Enter to save · Esc to cancel</small></div><button type="button" className="icon-button" disabled={busy} onClick={onCancel} aria-label="Cancel edit"><X size={18}/></button></div>;
}
