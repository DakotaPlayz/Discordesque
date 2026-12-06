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
