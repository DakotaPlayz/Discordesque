import {useEffect,useState,useCallback} from 'react';
import {supabase} from '../lib/supabase.js';
const emojis=['👍','❤️','😂','🔥','🎉','😮','😢','👀','💯','🙌','🤔','👎','😍','😎','😭','🤣','🥳','💀','✅','❌','🚀','💜','🤝','🙏','😡','😴','🫡','✨','💪','👏','🤯','🎮'];
export function useReactions(kind,messages,uid){
 const ids=JSON.stringify(messages.map(m=>String(m.id)));
 const [rows,setRows]=useState([]),[error,setError]=useState('');
 const refresh=useCallback(async()=>{const list=JSON.parse(ids);if(!list.length){setRows([]);return;}const {data,error}=await supabase.from('mirlume_reactions').select('message_id,user_id,emoji').eq('kind',kind).in('message_id',list);if(error){setError('Reactions unavailable: '+error.message);return;}setRows(data||[]);setError('');},[kind,ids]);
 useEffect(()=>{refresh();const channel=supabase.channel('reaction-events-'+kind).on('postgres_changes',{event:'*',schema:'public',table:'mirlume_reactions'},()=>refresh()).subscribe();const timer=setInterval(refresh,15000);return()=>{clearInterval(timer);supabase.removeChannel(channel);};},[refresh,kind]);
 async function toggle(id,emoji){id=String(id);const own=rows.some(r=>r.message_id===id&&r.emoji===emoji&&r.user_id===uid);const q=supabase.from('mirlume_reactions');const {error}=await (own?q.delete().eq('kind',kind).eq('message_id',id).eq('user_id',uid).eq('emoji',emoji):q.insert({kind,message_id:id,user_id:uid,emoji}));if(error){setError(error.message);return;}await refresh();}
 return {rows,uid,toggle,error};
}
export default function MessageReactions({id,reactions}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const rows=reactions.rows.filter(r=>r.message_id===String(id));
 async function choose(e){if(busy)return;setBusy(true);try{await reactions.toggle(id,e);}finally{setBusy(false);setOpen(false);}}
 return <div className="next-reactions">{emojis.filter(e=>rows.some(r=>r.emoji===e)).map(e=><button type="button" key={e} disabled={busy} aria-pressed={rows.some(r=>r.emoji===e&&r.user_id===reactions.uid)} onClick={()=>choose(e)}>{e} {rows.filter(r=>r.emoji===e).length}</button>)}<button type="button" className="next-add-reaction" aria-label="Add reaction" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>☺ +</button>{open&&<div className="next-reaction-picker" role="group" aria-label="Choose reaction">{emojis.map(e=><button type="button" key={e} disabled={busy} onClick={()=>choose(e)} aria-label={'React '+e}>{e}</button>)}{reactions.error&&<small role="alert">{reactions.error}</small>}</div>}</div>;
}
