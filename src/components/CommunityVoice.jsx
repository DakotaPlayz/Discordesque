import {useEffect,useRef,useState} from 'react';
import {Mic,MicOff,PhoneOff,Volume2} from 'lucide-react';
import {supabase} from '../lib/supabase.js';
async function rpc(name,args){const {data,error}=await supabase.rpc('community_voice_'+name,args);if(error)throw Error(error.message);return data;}
export function useCommunityVoice(uid){
 const ref=useRef(null),[room,setRoom]=useState(null),[members,setMembers]=useState([]),[muted,setMuted]=useState(false),[error,setError]=useState(''),[streams,setStreams]=useState({});
 function leave(){const c=ref.current;ref.current=null;if(c){clearTimeout(c.timer);c.stream?.getTracks().forEach(t=>t.stop());for(const p of c.peers.values())p.pc.close();void rpc('leave',{session_token:c.token}).catch(()=>{});}setRoom(null);setMembers([]);setMuted(false);setStreams({});}
 useEffect(()=>()=>{const c=ref.current;ref.current=null;if(c){clearTimeout(c.timer);c.stream?.getTracks().forEach(t=>t.stop());for(const p of c.peers.values())p.pc.close();void rpc('leave',{session_token:c.token}).catch(()=>{});}},[uid]);
 async function join(sid,name){
  if(ref.current)return;
  const c={sid,token:crypto.randomUUID(),peers:new Map(),cursor:0,failures:0};ref.current=c;setRoom({sid,name,connecting:true});setError('');
  const alive=()=>ref.current===c;
  const send=(p,kind,payload)=>rpc('signal',{sid,session_token:c.token,peer:p.user_id,peer_token:p.session_id,signal_kind:kind,signal_payload:payload});
  async function flush(p){for(const candidate of p.pending.splice(0))await p.pc.addIceCandidate(candidate);}
  function drop(id){const p=c.peers.get(id);if(p){p.pc.close();c.peers.delete(id);}setStreams(old=>{const next={...old};delete next[id];return next;});}
  function make(member){const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});const p={...member,pc,pending:[],outgoing:[],ready:false};c.peers.set(member.user_id,p);c.stream.getTracks().forEach(t=>pc.addTrack(t,c.stream));pc.ontrack=e=>{if(alive()&&c.peers.get(member.user_id)===p)setStreams(old=>({...old,[member.user_id]:new MediaStream([e.track])}));};pc.onicecandidate=e=>{if(!alive()||!e.candidate)return;const candidate=e.candidate.toJSON();if(!p.ready)p.outgoing.push(candidate);else void send(p,'candidate',{candidate}).catch(()=>{});};return p;}
  async function description(p,kind){const d=kind==='offer'?await p.pc.createOffer():await p.pc.createAnswer();await p.pc.setLocalDescription(d);await send(p,kind,{description:p.pc.localDescription.toJSON()});p.ready=true;for(const candidate of p.outgoing.splice(0))await send(p,'candidate',{candidate});}
  async function poll(){
   if(!alive())return;
   try{const data=await rpc('poll',{sid,session_token:c.token,after_id:c.cursor});if(!alive())return;
    const roster=data.members||[];setMembers(roster);const peers=roster.filter(m=>m.user_id!==uid);
    for(const [id,p] of c.peers)if(!peers.some(m=>m.user_id===id&&m.session_id===p.session_id))drop(id);
    for(const m of peers){if(!c.peers.has(m.user_id)){const p=make(m);if(uid<m.user_id)await description(p,'offer');}}
    for(const row of data.signals||[]){if(!alive())return;const p=c.peers.get(row.sender_id);if(p&&p.session_id===row.sender_session){try{if(row.kind==='offer'&&p.pc.signalingState==='stable'){await p.pc.setRemoteDescription(row.payload.description);await flush(p);await description(p,'answer');}else if(row.kind==='answer'&&p.pc.signalingState==='have-local-offer'){await p.pc.setRemoteDescription(row.payload.description);await flush(p);}else if(row.kind==='candidate'){if(p.pc.remoteDescription)await p.pc.addIceCandidate(row.payload.candidate);else p.pending.push(row.payload.candidate);}}catch(e){console.warn('Community voice negotiation:',e);}}c.cursor=row.id;}
    c.failures=0;
   }catch(e){if(!alive())return;if(++c.failures>=3){leave();setError(e.message);return;}}
   if(alive())c.timer=setTimeout(poll,1500);
  }
  try{c.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});if(!alive()){c.stream.getTracks().forEach(t=>t.stop());return;}await rpc('join',{sid,session_token:c.token});if(!alive()){await rpc('leave',{session_token:c.token});return;}setRoom({sid,name,connecting:false});void poll();}
  catch(e){if(alive()){leave();setError(e.message||'Could not join voice.');}}
 }
 function toggleMute(){const c=ref.current;if(!c?.stream)return;const next=!muted;c.stream.getAudioTracks().forEach(t=>t.enabled=!next);setMuted(next);}
 return {room,members,muted,error,streams,join,leave,toggleMute,dismiss:()=>setError('')};
}
function RemoteAudio({stream}){const ref=useRef(null);const [blocked,setBlocked]=useState(false);useEffect(()=>{const el=ref.current;el.srcObject=stream;el.play().catch(()=>setBlocked(true));return()=>{el.srcObject=null;};},[stream]);return <><audio autoPlay playsInline ref={ref}/>{blocked&&<button type="button" onClick={()=>ref.current.play().then(()=>setBlocked(false)).catch(()=>{})}>Enable audio</button>}</>;}
export function CommunityVoicePanel({voice}){return <>{Object.entries(voice.streams).map(([id,stream])=><RemoteAudio key={id} stream={stream}/>)}{voice.error&&<div className="voice-call-notice" role="alert">{voice.error}<button onClick={voice.dismiss}>×</button></div>}{voice.room&&<section className="voice-call-panel" aria-label="Community voice"><div className="voice-call-info"><Volume2 size={20}/><span><strong>{voice.room.name} · General voice</strong><small>{voice.room.connecting?'Connecting…':voice.members.length+' participant(s)'}</small></span></div><div>{voice.members.map(m=><div key={m.user_id}>{m.display_name}</div>)}</div><div className="voice-call-actions"><button type="button" className="icon-button" aria-label={voice.muted?'Unmute':'Mute'} onClick={voice.toggleMute}>{voice.muted?<MicOff size={20}/>:<Mic size={20}/>}</button><button type="button" className="voice-call-end" onClick={voice.leave}><PhoneOff size={18}/> Leave</button></div></section>}</>;}
