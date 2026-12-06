import {supabase} from '../lib/supabase.js';
import {useState,useEffect} from 'react';
export function useConversationDraft(uid,kind,id){
 const key='mirlume-draft:'+uid+':'+kind+':'+id;
 const [drafts,setDrafts]=useState({});
 const value=id?(drafts[key]??read(key)):'';
 function read(k){try{return localStorage.getItem(k)||'';}catch{return '';}}
 function setValue(v){if(!id)return;setDrafts(p=>({...p,[key]:v}));try{if(v)localStorage.setItem(key,v);else localStorage.removeItem(key);}catch{}}
 return [value,setValue];
}
export function MessageActions({message,own,onReply,onEdit,onDelete}){
 return <div className="next-message-actions"><button type="button" onClick={()=>onReply(message)}>Reply</button>{own&&<><button type="button" onClick={()=>onEdit(message)}>Edit</button><button type="button" onClick={()=>onDelete(message)}>Delete</button></>}</div>;
}
export function ReplyPreview({reply,onCancel}){return reply&&<div className="next-reply-preview"><span>Replying to: {reply.body}</span><button type="button" onClick={onCancel} aria-label="Cancel reply">×</button></div>}

export function useHistorySearch(table,field,id,query,loaded,columns){
 const [state,setState]=useState({key:'',rows:[],error:'',loading:false});
 const term=query.trim(),key=JSON.stringify([id,term]);
 useEffect(()=>{if(!id||!term)return;let live=true;setState({key,rows:[],error:'',loading:true});const timer=setTimeout(async()=>{const pattern='%'+term.replace(/[\\%_]/g,c=>'\\'+c)+'%';const {data,error}=await supabase.from(table).select(columns).eq(field,id).ilike('body',pattern).order('created_at',{ascending:false}).limit(100);if(live)setState({key,rows:(data||[]).reverse(),error:error?.message||'',loading:false});},250);return()=>{live=false;clearTimeout(timer);};},[table,field,id,term,columns,key]);
 return term?{rows:state.key===key?state.rows:[],loading:state.key!==key||state.loading,error:state.key===key?state.error:''}:{rows:loaded,loading:false,error:''};
}
