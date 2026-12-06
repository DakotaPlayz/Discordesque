import {supabase} from '../lib/supabase.js';
import {useState,useEffect,useRef} from 'react';
import {MoreHorizontal,Reply,Pencil,Trash2,Search,X} from 'lucide-react';
export function useConversationDraft(uid,kind,id){
 const key='mirlume-draft:'+uid+':'+kind+':'+id;
 const [drafts,setDrafts]=useState({});
 const value=id?(drafts[key]??read(key)):'';
 function read(k){try{return localStorage.getItem(k)||'';}catch{return '';}}
 function setValue(v){if(!id)return;setDrafts(p=>({...p,[key]:v}));try{if(v)localStorage.setItem(key,v);else localStorage.removeItem(key);}catch{}}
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
