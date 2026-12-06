import {useState} from 'react';
import {Star,ChevronDown,ChevronRight,Hash,Settings2} from 'lucide-react';
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}}
export function CommunityChannels({uid,server,channels,activeId,onSelect}){
 const key='mirlume-channel-organizer:'+uid+':'+server.id;
 const [store,setStore]=useState({});
 const [organize,setOrganize]=useState(false);
 const prefs=store[key]||read(key,{favorites:[],groups:{},collapsed:{}});
 function update(next){setStore(old=>({...old,[key]:next}));try{localStorage.setItem(key,JSON.stringify(next));}catch{}}
 const groups=Object.groupBy?Object.groupBy(channels,c=>prefs.groups[c.id]||'Text channels'):channels.reduce((a,c)=>{const name=prefs.groups[c.id]||'Text channels';(a[name]||=[]).push(c);return a;},Object.create(null));
 const item=c=><div className="phase-channel-row" key={c.id}><button type="button" className={'channel-item'+(activeId===c.id?' selected':'')} onClick={()=>onSelect(c.id)}><Hash size={18}/><span>{c.name}</span></button><button type="button" className={'icon-button phase-star'+(prefs.favorites.includes(c.id)?' active':'')} aria-label={(prefs.favorites.includes(c.id)?'Unfavorite ':'Favorite ')+c.name} onClick={()=>update({...prefs,favorites:prefs.favorites.includes(c.id)?prefs.favorites.filter(x=>x!==c.id):[...prefs.favorites,c.id]})}><Star size={15}/></button>{organize&&<input aria-label={'Category for '+c.name} placeholder="Category" maxLength={32} value={prefs.groups[c.id]||''} onChange={e=>update({...prefs,groups:{...prefs.groups,[c.id]:e.target.value}})}/>}</div>;
 const section=(name,items)=><section key={name}><button type="button" className="phase-category" aria-expanded={!prefs.collapsed[name]} onClick={()=>update({...prefs,collapsed:{...prefs.collapsed,[name]:!prefs.collapsed[name]}})}>{prefs.collapsed[name]?<ChevronRight size={14}/>:<ChevronDown size={14}/>} {name}</button>{!prefs.collapsed[name]&&items.map(item)}</section>;
 return <div className="channel-list phase-channel-list"><button type="button" className="phase-category" onClick={()=>setOrganize(v=>!v)}><Settings2 size={14}/> {organize?'Done organizing':'Organize channels'}</button>{organize&&<small>Categories and favorites are private to this device.</small>}{prefs.favorites.some(id=>channels.some(c=>c.id===id))&&section('Favorites',channels.filter(c=>prefs.favorites.includes(c.id)))}{Object.entries(groups).map(([name,items])=>section(name,items))}</div>;
}
export function CommunityWelcome({server,onDismiss}){return <div className="phase-welcome"><strong>Welcome to {server.name}</strong><p>{server.description||'Find your people, start a conversation or join voice.'}</p><button type="button" className="secondary-button" onClick={onDismiss}>Explore channels</button></div>;}
export function useLocalCommunityPreferences(uid){const key='mirlume-community-welcome:'+uid;const [seen,setSeen]=useState(()=>read(key,[]));return {seen,dismiss:id=>{setSeen(old=>{const next=[...new Set([...old,id])];try{localStorage.setItem(key,JSON.stringify(next));}catch{}return next;});}};}
