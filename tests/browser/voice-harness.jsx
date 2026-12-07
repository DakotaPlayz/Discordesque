import React,{useState,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {CommunityVoicePanel} from '../../src/components/CommunityVoice.jsx';
import {VoiceCallPanel} from '../../src/components/VoiceCalls.jsx';
function Harness(){
 const [room,setRoom]=useState(null),[call,setCall]=useState(null),[muted,setMuted]=useState(false),[deafened,setDeafened]=useState(false),[volumes,setVolumes]=useState({}),[sharing,setSharing]=useState(false),[mic,setMic]=useState(''),[stream,setStream]=useState(null);
 useEffect(()=>{const s=new MediaStream();setStream(s);return()=>s.getTracks().forEach(t=>t.stop());},[]);
 const community={room,streams:stream?{peer:stream}:{},members:[{user_id:'peer',display_name:'Fixture Peer'}],volumes,quality:{peer:'connected'},network:'',muted,deafened,setVolume:(id,v)=>setVolumes(old=>({...old,[id]:v})),toggleMute:()=>setMuted(v=>!v),toggleDeafen:()=>setDeafened(v=>!v),chooseMicrophone:setMic,leave:()=>setRoom(null)};
 const voice={call,muted,sharingScreen:sharing,remoteStream:null,remoteScreenStream:null,screenBusy:false,acceptCall:()=>setCall(old=>({...old,phase:'connected'})),toggleMute:()=>setMuted(v=>!v),endCall:()=>setCall(null),startScreenShare:()=>setSharing(true),stopScreenShare:()=>setSharing(false)};
 return <><button onClick={()=>setRoom({sid:'fixture',name:'Fixture',connecting:false})}>Join fixture room</button><button onClick={()=>setCall({id:'fixture',peerName:'Fixture Peer',phase:'incoming'})}>Simulate incoming call</button><output data-testid="mic">{mic}</output><output data-testid="volume">{volumes.peer??1}</output><CommunityVoicePanel voice={community}/><VoiceCallPanel voice={voice}/></>;
}
createRoot(document.getElementById('root')).render(<Harness/>);