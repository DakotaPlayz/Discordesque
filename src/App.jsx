import {useSharedPins,SharedPins} from './components/SharedPins.jsx';
import {CloudPreferences} from './components/CloudPreferences.jsx';
import SettingsHub from './components/SettingsHub.jsx';
import {CommunityChannels,CommunityWelcome,useLocalCommunityPreferences} from './components/CommunityEnhancements.jsx';
import {Home,MessageSquare,Layers,Palette} from 'lucide-react';
import {useConversationDraft,useComposerEdit,EditPreview,useMessageBookmarks,Bookmarks,MessageBody,MessageActions,ReplyPreview,useHistorySearch,ConversationSearch} from './components/ConversationTools.jsx';
import MessageReactions,{useReactions} from './components/MessageReactions.jsx';
import AppearanceStudio,{useAppearance,appearanceStyle} from './components/AppearanceStudio.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, Check, Copy, Hash, LockKeyhole, LogOut, Menu, MessageCircle,
  Plus, Send, Settings2, ShieldCheck, Sparkles, UsersRound, X,
} from 'lucide-react';
import { configured, confirmationUrl, supabase } from './lib/supabase.js';
import { ChannelAttachments, ChannelUpload } from './components/ChannelAttachments.jsx';
import DirectMessages from './components/DirectMessages.jsx';
import {useCommunityVoice,CommunityVoicePanel} from './components/CommunityVoice.jsx';
import {Volume2} from 'lucide-react';
import { useVoiceCalls, VoiceCallPanel } from './components/VoiceCalls.jsx';
import AndroidUpdateNotice from './components/AndroidUpdateNotice.jsx';
import ContextMenu,{useLongPressMenu} from './components/ContextMenu.jsx';
import {Bell,BellOff,CheckCheck,FolderHeart,FolderInput,LogOut as LeaveIcon,Eye,EyeOff,Lock,Mail,UserRound,VolumeX,Trash2,AlertTriangle} from 'lucide-react';
import {IdentityStudio,PersonAvatar,MediaImage,ProfilePeek} from './components/IdentityStudio.jsx';

function initials(name) {
  return (name || '?').slice(0, 2).toUpperCase();
}

function timeOf(date) {
  return new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function formatDay(date) {
  return new Date(date).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function Brand({ compact = false }) {
  return (
    <div className="brand">
      <div className="brand-icon"><span className="brand-letter">m<span className="brand-dot">.</span></span></div>
      {!compact && <span>Mirlume</span>}
    </div>
  );
}

function SetupScreen() {
  return (
    <div className="splash">
      <div className="splash-card">
        <Brand />
        <div className="eyebrow">ONE-TIME OWNER SETUP</div>
        <h1>Your space is almost ready.</h1>
        <p>The app is built, but this copy doesn't have a chat backend connected yet. Create a free Supabase project, run the included SQL schema, and supply the public project URL and publishable key.</p>
        <div className="setup-steps">
          <div><span>1</span> Run <strong>supabase/schema.sql</strong> in Supabase SQL Editor.</div>
          <div><span>2</span> Set <strong>VITE_SUPABASE_URL</strong> and <strong>VITE_SUPABASE_ANON_KEY</strong>.</div>
          <div><span>3</span> Rebuild the app. Friends only need to sign up and enter your invite code.</div>
        </div>
        <a className="primary-button" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Open Supabase dashboard <ArrowRight size={17} /></a>
        <p className="small-note">For GitHub builds, set these once under repository Actions Variables. Never enter a service-role/secret key.</p>
      </div>
    </div>
  );
}

function AuthScreen() {
  const [register, setRegister] = useState(false);
  const [recover, setRecover] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setNotice('');
    try {
      if (recover) {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: confirmationUrl });
        if (error) throw error;
        setNotice('If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder.');
        return;
      }
      const result = register
        ? await supabase.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: confirmationUrl } })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (register && !result.data.session) {
        setNotice('Check your email and open the verification link. It leads to our free Mirlume website, then you can sign in here on any device.');
      } else if (register) {
        setNotice('Account created. Signing you in...');
      }
    } catch (error) {
      setNotice(error.message || 'Could not authenticate.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="splash auth-splash">
      <div className="auth-art">
        <div className="aurora" />
        <div className="hero-mark"><MessageCircle size={64} /></div>
        <h1>Good conversations.<br /><em>Your own space.</em></h1>
        <p>A private hangout for your favorite people, wherever they are.</p>
        <div className="art-tags"><span><ShieldCheck size={15} /> Invite-only spaces</span><span><Sparkles size={15} /> Built for friends</span></div>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <Brand />
        <h2>{recover ? 'Reset your password' : register ? 'Create your account' : 'Welcome back'}</h2>
        <p>{recover ? 'Enter your account email and we’ll send you a secure reset link.' : register ? 'One account works on your phone and PC.' : 'Sign in to pick up where you left off.'}</p>
        <label htmlFor="email">EMAIL</label>
        <input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        {!recover && <>
          <label htmlFor="password">PASSWORD</label>
          <input id="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={6} placeholder="At least 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {!register && <button type="button" className="link-button" disabled={pending} onClick={() => { setRecover(true); setPassword(''); setNotice(''); }}>Forgot your password?</button>}
        </>}
        {notice && <div className="inline-notice" role="status">{notice}</div>}
        <button className="primary-button wide" type="submit" disabled={pending}>{pending ? 'Working...' : recover ? 'Send reset link' : register ? 'Create account' : 'Sign in'} <ArrowRight size={18} /></button>
        {recover ? <div className="auth-toggle"><button type="button" className="link-button" disabled={pending} onClick={() => { setRecover(false); setNotice(''); }}>Back to sign in</button></div> : <div className="auth-toggle">{register ? 'Already have an account?' : 'New to Mirlume?'} <button type="button" className="link-button" disabled={pending} onClick={() => { setRegister(!register); setNotice(''); }}>{register ? 'Sign in' : 'Create an account'}</button></div>}
      </form>
    </div>
  );
}

function Dialog({ title, children, onClose }) {
  const dialogRef = useRef(null);
  // Keep the latest close callback, but only attach the handler once.
  // Previously focusing the dialog on every render stole focus after each keystroke.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const onKey = (event) => { if (event.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={dialogRef}>
        <header><h2>{title}</h2><button className="icon-button" aria-label="Close" onClick={onClose}><X size={20} /></button></header>
        {children}
      </section>
    </div>
  );
}

function Avatar({ name, own = false }) {
  return <div className={'avatar' + (own ? ' own' : '')} aria-hidden="true">{initials(name)}</div>;
}


function PasswordRecoveryScreen({ session, onFinish }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [complete, setComplete] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (pending || !session) return;
    if (password.length < 6 || password !== confirm) {
      setNotice('Enter matching passwords of at least 6 characters.');
      return;
    }
    setPending(true);
    setNotice('');
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword('');
      setConfirm('');
      setComplete(true);
    } catch (error) {
      setNotice(error.message || 'Could not reset your password.');
    } finally {
      setPending(false);
    }
  }

  async function finish() {
    setPending(true);
    setNotice('');
    try {
      if (session) {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
      }
      onFinish();
    } catch (error) {
      setNotice(error.message || 'Could not sign out. Please try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="splash">
      <form className="auth-card" onSubmit={submit}>
        <Brand />
        <h2>{complete ? 'Password updated!' : 'Choose a new password'}</h2>
        <p>{complete ? 'You can now sign in on your phone, computer or the web using your new password.' : session ? 'Enter and confirm your new Mirlume password.' : 'This recovery session is no longer valid. Return to sign in and request another reset link.'}</p>
        {!complete && session && <>
          <label htmlFor="recovery-password">NEW PASSWORD</label>
          <input id="recovery-password" type="password" autoComplete="new-password" minLength={6} value={password} onChange={e => setPassword(e.target.value)} required disabled={pending} />
          <label htmlFor="recovery-confirm">CONFIRM PASSWORD</label>
          <input id="recovery-confirm" type="password" autoComplete="new-password" minLength={6} value={confirm} onChange={e => setConfirm(e.target.value)} required disabled={pending} />
          <button className="primary-button wide" type="submit" disabled={pending}>{pending ? 'Updating...' : 'Update password'} <ArrowRight size={18}/></button>
        </>}
        {notice && <div className="inline-notice" role="status">{notice}</div>}
        <button type="button" className={complete || !session ? 'primary-button wide' : 'link-button'} disabled={pending} onClick={finish}>{complete || !session ? 'Back to sign in' : 'Cancel password reset'}</button>
      </form>
    </div>
  );
}

function ConfirmationScreen({ session, onContinue }) {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const linkError = fragment.get('error_description') || fragment.get('error_code');
  const success = Boolean(session);
  return (
    <div className="splash">
      <div className="splash-card confirm-card">
        <Brand />
        <div className={'confirmation-emblem' + (success ? '' : ' error-emblem')}>
          {success ? <Check size={41} strokeWidth={3} /> : <LockKeyhole size={37} />}
        </div>
        <div className="eyebrow">{success ? 'ACCOUNT VERIFIED' : 'CONFIRMATION LINK'}</div>
        <h1>{success ? 'Email confirmed!' : 'Could not confirm your email'}</h1>
        <p>{success
          ? 'You are all set. Your email is verified, and your Mirlume account can now sign in across Windows, Android, iOS and the web.'
          : linkError
            ? 'That email link may be invalid or expired. Return to Mirlume and request a new verification or password reset email.'
            : 'We could not find an authenticated session from that link. Please check the newest confirmation email and try again.'}</p>
        {success ? (
          <>
            <button className="primary-button wide" onClick={onContinue}>Continue to Mirlume <ArrowRight size={17}/></button>
            <p className="small-note">Using the app on your phone or computer? Return to that app and sign in with the email and password you registered.</p>
          </>
        ) : <button className="primary-button wide" onClick={onContinue}>Go to sign in <ArrowRight size={17}/></button>}
      </div>
    </div>
  );
}

function ChatApp({ session }) {
  const [prefs,setPrefs]=useAppearance(session.user.id);
  const [home,setHome]=useState(true);
  const [section,setSection]=useState('');
  const [search,setSearch]=useState('');
  useEffect(()=>{const handler=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearch('');setModal('command');}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[]);
  const voice = useVoiceCalls(session.user.id);
  const communityVoice=useCommunityVoice(session.user.id);
  const welcome=useLocalCommunityPreferences(session.user.id);
  useEffect(()=>{if(voice.call&&communityVoice.room)communityVoice.leave();},[voice.call?.id,communityVoice.room?.sid]);
  const [profile, setProfile] = useState(null);
  const [dmMode, setDmMode] = useState(false);
  const [memberProfiles,setMemberProfiles] = useState({});
  const [peek,setPeek] = useState(null);
  const [servers, setServers] = useState([]);
  const [serverPrefs,setServerPrefs] = useState({});
  const [serverContext,setServerContext] = useState(null);
  const [deleteTarget,setDeleteTarget] = useState(null);
  const [deletingServer,setDeletingServer] = useState(false);
  const [deleteError,setDeleteError] = useState('');
  const deletingServerRef = useRef(false);
  const [memberContext,setMemberContext] = useState(null);
  const memberGesture=useLongPressMenu();
  const [dmTarget,setDmTarget] = useState(null);
  const [channels, setChannels] = useState([]);
  const [activeServerId, setActiveServerId] = useState(null);
  const [activeChannelId, setActiveChannelId] = useState(null);
  const [messages, setMessages] = useState([]);
  const reactions=useReactions('channel',messages,session.user.id);
  const [draft, setDraft] = useConversationDraft(session.user.id,'channel',activeChannelId);
  const [messageQuery,setMessageQuery]=useState('');
  const history=useHistorySearch('messages','channel_id',activeChannelId,messageQuery,messages,'id, channel_id, author_id, body, created_at, reply_to, edited_at, profiles!messages_author_id_fkey(display_name, avatar_path, banner_path, bio, pronouns, status_text, accent_color)');
  const bookmarks=useMessageBookmarks(session.user.id,'channel',activeChannelId);
  const pins=useSharedPins('channel',activeChannelId,Boolean(servers.some(s=>s.owner_id===session.user.id&&s.id===activeServerId)));
  const [reply,setReply]=useState(null);
  useEffect(()=>setReply(null),[activeChannelId]);
  const composerEdit=useComposerEdit(activeChannelId,session.user.id,messages,'channel_id');
  async function changeMessage(message,remove=false){
    if(message.author_id!==session.user.id||message.channel_id!==activeChannelId||pending)return;
    if(!remove){composerEdit.start(message);return;}
    if(!window.confirm('Delete this message for everyone?'))return;
    const {data,error}=await supabase.from('messages').delete().eq('id',message.id).eq('channel_id',activeChannelId).eq('author_id',session.user.id).select('id');
    if(error||!data?.length){setError(error?.message||'Message could not be deleted.');return;}
    setMessages(prev=>prev.filter(m=>m.id!==message.id));
    if(composerEdit.edit?.id===message.id)composerEdit.cancel();
  }
  async function saveComposerEdit(){
    const edit=composerEdit.edit;
    if(!edit||pending||!edit.body.trim()||edit.body.trim().length>2000)return;
    setPending(true);setError('');
    try{
      const {data,error}=await supabase.from('messages').update({body:edit.body.trim(),edited_at:new Date().toISOString()}).eq('id',edit.id).eq('channel_id',edit.scope).eq('author_id',session.user.id).select('id,body,edited_at').single();
      if(error)throw error;
      setMessages(prev=>prev.map(m=>m.id===data.id?{...m,...data}:m));
      composerEdit.cancel();
      setMessageQuery('');
    }catch(e){setError(e.message||'Could not save your edit.');}
    finally{setPending(false);}
  }
  useEffect(()=>setMessageQuery(''),[activeChannelId]);
  const [modal, setModal] = useState('');
  const [modalValue, setModalValue] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [memberDrawer,setMemberDrawer]=useState(false);
  const [roster,setRoster]=useState([]);
  useEffect(()=>{setMemberDrawer(false);},[activeServerId,dmMode,home,section]);
  useEffect(()=>{if(!memberDrawer||!activeServerId)return;let live=true;setRoster([]);async function load(){const ids=Object.keys(memberProfiles);if(!ids.length)return;const {data}=await supabase.from('profiles').select('id,display_name,avatar_path,accent_color').in('id',ids);if(live)setRoster(data||[]);}void load();return()=>{live=false;};},[memberDrawer,activeServerId,memberProfiles]);
  const swipeStart=useRef(null);
  const swipeShell=useRef(null);
  function clearMobileSwipe(){
    swipeStart.current=null;
    swipeShell.current?.classList.remove('swipe-dragging');
    swipeShell.current?.style.removeProperty('--swipe-offset');
  }
  function beginMobileSwipe(e){
    clearMobileSwipe();
    if(window.innerWidth>700||home||section||modal||e.touches.length!==1)return;
    const target=e.target;
    if(!target.closest('.chat,.channel-sidebar,.mobile-member-drawer')||target.closest('input,textarea,select,[contenteditable],.dialog,.dialog-backdrop,.composer-area,.voice-call-panel,.mctx-panel'))return;
    const t=e.touches[0];
    swipeStart.current={x:t.clientX,y:t.clientY,id:t.identifier,at:Date.now(),width:swipeShell.current?.clientWidth||window.innerWidth,open:mobileSidebar,members:memberDrawer,server:!dmMode&&Boolean(activeServerId),axis:null,distance:0};
  }
  function moveMobileSwipe(e){
    const start=swipeStart.current;
    if(!start||e.touches.length!==1){clearMobileSwipe();return;}
    const t=e.touches[0];
    if(t.identifier!==start.id){clearMobileSwipe();return;}
    const dx=t.clientX-start.x,dy=t.clientY-start.y;
    if(!start.axis&&Math.max(Math.abs(dx),Math.abs(dy))>10){
      start.axis=Math.abs(dx)>Math.abs(dy)*1.25?'horizontal':'vertical';
    }
    if(start.axis!=='horizontal')return;
    const allowed=start.members?dx>0:start.open?dx<0:dx>0;
    if(!allowed){swipeShell.current?.classList.remove('swipe-dragging');swipeShell.current?.style.removeProperty('--swipe-offset');return;}
    if(start.members)return;
    start.distance=Math.min(start.width,Math.abs(dx));
    if(!prefs.motion)return;
    const shell=swipeShell.current;
    shell?.classList.add('swipe-dragging');
    shell?.style.setProperty('--swipe-offset',((start.open?start.width-start.distance:start.distance)/start.width*100)+'%');
  }
  function endMobileSwipe(e){
    const start=swipeStart.current;
    if(!start){clearMobileSwipe();return;}
    const t=Array.from(e.changedTouches).find(t=>t.identifier===start.id);
    if(!t||start.axis!=='horizontal'){clearMobileSwipe();return;}
    const dx=Math.abs(t.clientX-start.x),dy=Math.abs(t.clientY-start.y),elapsed=Math.max(1,Date.now()-start.at);
    const commit=dx>dy*1.25&&(dx>start.width*.30||(dx>=48&&dx/elapsed>.25));
    const signed=t.clientX-start.x;
    let changed=false;
    if(commit){if(start.members){if(signed>0){setMemberDrawer(false);changed=true;}}else if(start.open){if(signed<0){setMobileSidebar(false);changed=true;}}else if(signed>0){setMobileSidebar(true);changed=true;}else if(start.server){setMemberDrawer(true);changed=true;}}
    if(changed&&prefs.haptics)navigator.vibrate?.(12);
    clearMobileSwipe();
    if(changed||start.distance>=20){
      const suppress=event=>{event.preventDefault();event.stopPropagation();};
      document.addEventListener('click',suppress,{capture:true,once:true});
      setTimeout(()=>document.removeEventListener('click',suppress,true),250);
    }
  }

  const [copied, setCopied] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const messagesBottom = useRef(null);

  const currentName = profile?.display_name || 'Member';
  const closeServerContext=useCallback(()=>setServerContext(null),[]);

  const loadServerPreferences=useCallback(async()=>{
    const {data,error:e}=await supabase.from('mirlume_server_preferences')
      .select('*').eq('user_id',session.user.id);
    if(e){console.warn('Server preferences unavailable; run context-menus-v0.5.2.sql',e.message);return;}
    setServerPrefs(Object.fromEntries((data||[]).map(item=>[item.server_id,item])));
  },[session.user.id]);

  useEffect(()=>{loadServerPreferences();},[loadServerPreferences]);

  async function saveServerPreference(serverId,changes){
    const original=serverPrefs[serverId]||{};
    const updated={user_id:session.user.id,server_id:serverId,
      notification_level:'mentions',hide_muted_channels:false,
      show_all_channels:true,allow_dm_from_members:true,
      folder_name:'',favorite:false,...original,...changes,
      updated_at:new Date().toISOString()};
    setServerPrefs(old=>({...old,[serverId]:updated}));
    const {error:e}=await supabase.from('mirlume_server_preferences').upsert(updated,{onConflict:'user_id,server_id'});
    if(e){setServerPrefs(old=>({...old,[serverId]:original}));setError('Server preference not saved: '+e.message);}
  }

  async function leaveSpace(item){
    if(item.owner_id===session.user.id){setError('Server owners must use Delete Server.');return;}
    if(!window.confirm('Leave '+item.name+'? You will need a new invite to join again.'))return;
    const {error:e}=await supabase.rpc('mirlume_leave_server',{p_server:item.id});
    if(e){setError(e.message);return;}
    await refreshServers();await loadServerPreferences();
  }

  function requestDeleteServer(item) {
    if (item.owner_id !== session.user.id) {
      setError('Only the server owner can delete this server.');
      return;
    }
    // Native browser text-input dialogs are unreliable in Android WebViews and packaged Electron.
    // A normal React dialog also works with touch, mouse, and keyboard.
    setDeleteError('');
    setDeleteTarget({ id: item.id, name: item.name, owner_id: item.owner_id });
    setServerContext(null);
  }

  async function confirmDeleteServer() {
    const item = deleteTarget;
    if (!item || deletingServerRef.current) return;
    if (item.owner_id !== session.user.id) {
      setDeleteError('Only the server owner can delete this server.');
      return;
    }
    deletingServerRef.current = true;
    setDeletingServer(true);
    setDeleteError('');
    try {
      // The SECURITY DEFINER RPC independently checks auth.uid() is the owner;
      // showing a confirmation dialog does not weaken ownership permissions.
      const { data, error: rpcError } = await supabase.rpc('mirlume_delete_server', { p_server: item.id });
      if (rpcError) {
        const missing = /mirlume_delete_server|PGRST202|schema cache|does not exist/i.test(rpcError.message || '');
        setDeleteError(missing
          ? 'Server deletion needs Supabase setup. Run supabase/delete-server-v0.5.5.sql in SQL Editor. (' + rpcError.message + ')'
          : 'Could not delete server: ' + rpcError.message);
        return;
      }
      if (data !== true) {
        setDeleteError('Server deletion was not confirmed by the database. Nothing was removed.');
        return;
      }
      // Confirm deletion on the server before removing it from the interface.
      const { data: remaining, error: checkError } = await supabase.from('servers')
        .select('id').eq('id', item.id).maybeSingle();
      if (checkError) {
        setDeleteError('The server reported deletion, but verification failed: ' + checkError.message);
        return;
      }
      if (remaining) {
        setDeleteError('The server still exists in the database. Try again or contact the server owner.');
        return;
      }
      setServers(old => old.filter(server => server.id !== item.id));
      setServerPrefs(old => {
        const next = { ...old };
        delete next[item.id];
        return next;
      });
      setActiveServerId(old => old === item.id ? null : old);
      setDeleteTarget(null);
      setServerContext(null);
      setError('');
      // Sync the full server/channel list with every client after deletion.
      await refreshServers();
      await loadServerPreferences();
    } catch (err) {
      setDeleteError('Could not delete server: ' + (err?.message || String(err)));
    } finally {
      deletingServerRef.current = false;
      setDeletingServer(false);
    }
  }

  const sortedServers=useMemo(()=>[...servers].sort((a,b)=>{
    const pa=serverPrefs[a.id]||{},pb=serverPrefs[b.id]||{};
    if(Boolean(pa.favorite)!==Boolean(pb.favorite))return pa.favorite?-1:1;
    const folder=(pa.folder_name||'').localeCompare(pb.folder_name||'');
    return folder||0;
  }),[servers,serverPrefs]);

  function menuForServer(item){
    const pref=serverPrefs[item.id]||{};
    const muted=Boolean(pref.muted_until&&(new Date(pref.muted_until).getTime()>Date.now()));
    const muteFor=minutes=>saveServerPreference(item.id,{muted_until:minutes?new Date(Date.now()+minutes*60000).toISOString():null});
    return [
      {label:'Mark as Read',icon:CheckCheck,onClick:()=>saveServerPreference(item.id,{last_read_at:new Date().toISOString()})},
      {label:'Invite to Server',icon:Mail,onClick:()=>{setDmMode(false);setActiveServerId(item.id);openDialog('invite');}},
      {divider:true},
      {label:'Mute Server',icon:VolumeX,description:muted?'Muted':'Choose duration',submenu:[
        {label:'Unmute Server',onClick:()=>muteFor(null),disabled:!muted},
        {label:'For 1 Hour',onClick:()=>muteFor(60)},
        {label:'For 8 Hours',onClick:()=>muteFor(480)},
        {label:'For 24 Hours',onClick:()=>muteFor(1440)},
        {label:'For 7 Days',onClick:()=>muteFor(10080)}
      ]},
      {label:'Notification Settings',icon:Bell,description:'Saved preference; push alerts not yet supported',submenu:[
        ...[['all','All Messages'],['mentions','Only Mentions'],['none','Nothing']].map(([value,label])=>({
          label,checked:(pref.notification_level||'mentions')===value,
          onClick:()=>saveServerPreference(item.id,{notification_level:value})
        }))
      ]},
      {label:'Hide Muted Channels',icon:EyeOff,disabled:true,description:'Per-channel mute is not yet available'},
      {label:'Show All Channels',icon:Eye,disabled:true,description:'Channel visibility controls coming later'},
      {divider:true},
      {label:'Privacy Settings',icon:Lock,submenu:[
        {label:'Allow messages from members',checked:pref.allow_dm_from_members!==false,
          onClick:()=>saveServerPreference(item.id,{allow_dm_from_members:pref.allow_dm_from_members===false})}
      ]},
      {label:'Edit Per-server Profile',icon:UserRound,onClick:()=>{setActiveServerId(item.id);setDmMode(false);openDialog('identity');}},
      {divider:true},
      {label:'Move to…',icon:FolderInput,submenu:[
        ...['Favorites','Gaming','Friends','Other'].map(name=>({
          label:name,checked:pref.folder_name===name,onClick:()=>saveServerPreference(item.id,{folder_name:name,favorite:name==='Favorites'})
        })),
        {label:'Remove from folder',onClick:()=>saveServerPreference(item.id,{folder_name:'',favorite:false})}
      ]},
      {divider:true},
      item.owner_id===session.user.id
        ? {label:'Delete Server',icon:Trash2,danger:true,description:'Ask for confirmation before deleting',onClick:()=>requestDeleteServer(item)}
        : {label:'Leave Server',icon:LeaveIcon,danger:true,onClick:()=>leaveSpace(item)}
    ];
  }
  const server = useMemo(() => servers.find((s) => s.id === activeServerId), [servers, activeServerId]);
  const channel = useMemo(() => channels.find((c) => c.id === activeChannelId), [channels, activeChannelId]);
  const isOwner = server?.owner_id === session.user.id;

  const refreshServers = useCallback(async (preferredId) => {
    const { data, error: loadError } = await supabase
      .from('servers')
      .select('id, name, owner_id, invite_code, description, icon_path, banner_path')
      .order('created_at', { ascending: true });
    if (loadError) { setError(loadError.message); return; }
    const list = data || [];
    setServers(list);
    setActiveServerId((old) => {
      if (preferredId && list.some((item) => item.id === preferredId)) return preferredId;
      return list.some((item) => item.id === old) ? old : (list[0]?.id || null);
    });
  }, []);

  const refreshChannels = useCallback(async (serverId, preferredId) => {
    if (!serverId) { setChannels([]); setActiveChannelId(null); return; }
    const { data, error: loadError } = await supabase.from('channels')
      .select('id, name, server_id').eq('server_id', serverId)
      .order('created_at', { ascending: true });
    if (loadError) { setError(loadError.message); return; }
    const list = data || [];
    setChannels(list);
    setActiveChannelId((old) => {
      if (preferredId && list.some((item) => item.id === preferredId)) return preferredId;
      return list.some((item) => item.id === old) ? old : (list[0]?.id || null);
    });
  }, []);

  const refreshMessages = useCallback(async (channelId) => {
    if (!channelId) { setMessages([]); return; }
    const { data, error: loadError } = await supabase.from('messages')
      .select('id, channel_id, author_id, body, created_at, reply_to, edited_at, profiles!messages_author_id_fkey(display_name, avatar_path, banner_path, bio, pronouns, status_text, accent_color)')
      .eq('channel_id', channelId)
      .order('created_at', { ascending: false })
      .limit(100);
    if (loadError) { setError(loadError.message); return; }
    setMessages((data || []).reverse());
  }, []);

  useEffect(() => {
    let live = true;
    async function initialize() {
      const { data, error: profileError } = await supabase.from('profiles')
        .select('*').eq('id', session.user.id).single();
      if (live && data) setProfile(data);
      if (live && profileError) setError(profileError.message);
      if (live) refreshServers();
    }
    initialize();
    return () => { live = false; };
  }, [session.user.id, refreshServers]);

  const refreshMemberProfiles=useCallback(async()=>{
    if(!activeServerId){setMemberProfiles({});return;}
    const {data}=await supabase.from('server_members')
      .select('user_id,nickname,server_avatar_path,server_bio')
      .eq('server_id',activeServerId);
    setMemberProfiles(Object.fromEntries((data||[]).map(p=>[p.user_id,p])));
  },[activeServerId]);

  useEffect(()=>{refreshMemberProfiles();},[refreshMemberProfiles]);

  const openMemberMenu=(event,id,name)=>{
    event.preventDefault();
    setMemberContext({x:event.clientX,y:event.clientY,id,title:name});
  };
  const messageMember=(id)=>{setHome(false);setDmTarget({id,request:Date.now()});setDmMode(true);setMobileSidebar(false);};
  const menuForMember=({id})=>id===session.user.id
    ? [{label:'View Profile',icon:UserRound,onClick:()=>openPeek(id)}]
    : [
      {label:'Profile',icon:UserRound,onClick:()=>openPeek(id)},
      {label:'Message',icon:MessageCircle,onClick:()=>messageMember(id)},
      {divider:true},
      {label:'Add Friend',icon:UsersRound,onClick:async()=>{
        const {data,error:e}=await supabase.rpc('mirlume_friend_action',{p_peer:id,p_action:'request'});
        if(e)setError('Friend request failed: '+e.message);
        else if(data==='already_friends')setError('You are already friends.');
        else if(data==='already_requested')setError('Friend request already pending.');
        else if(data==='accepted')setError('Friend request accepted!');
        else setError('Friend request sent!');
      }}
    ];

  const openPeek=async(id)=>{
    const {data,error:e}=await supabase.from('profiles').select('*').eq('id',id).single();
    if(e){setError(e.message);return;}
    const override=memberProfiles[id];
    setPeek({...data,display_name:override?.nickname||data.display_name,
      avatar_path:override?.server_avatar_path||data.avatar_path,
      bio:override?.server_bio||data.bio});
  };

  useEffect(() => {
    setActiveChannelId(null);
    setChannels([]);
    if (activeServerId) refreshChannels(activeServerId);
  }, [activeServerId, refreshChannels]);

  // One app-wide listener keeps DM and server message sounds working even
  // when another conversation is selected. Realtime RLS limits visible rows.
  useEffect(() => {
    if (!session?.user?.id) return;
    const notificationChannel = supabase.channel('mirlume-incoming-sound-' + session.user.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'direct_messages' },
        ({ new: message }) => {
          if (message?.author_id !== session.user.id) playIncomingMessageSound();
        })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' },
        ({ new: message }) => {
          if (message?.author_id !== session.user.id) playIncomingMessageSound();
        })
      .subscribe();
    return () => { supabase.removeChannel(notificationChannel); };
  }, [session?.user?.id]);

  useEffect(() => {
    if (!activeChannelId) { setMessages([]); return; }
    let alive = true;
    setMessages([]);
    setLoadingMessages(true);
    refreshMessages(activeChannelId).finally(() => { if (alive) setLoadingMessages(false); });
    const liveChannel = supabase.channel('channel-' + activeChannelId)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'messages',
        filter: 'channel_id=eq.' + activeChannelId,
      }, () => { if (alive) refreshMessages(activeChannelId); })
      .subscribe((state) => {
        if (state === 'CHANNEL_ERROR' && alive) {
          setError('Live updates are unavailable. Messages still load when you switch channels.');
        }
      });
    return () => {
      alive = false;
      supabase.removeChannel(liveChannel);
    };
  }, [activeChannelId, refreshMessages]);

  useEffect(() => {
    messagesBottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  function openDialog(kind) {
    setError('');
    setModalValue(kind === 'profile' ? currentName : '');
    setCopied(false);
    setModal(kind);
  }

  async function submitDialog(event) {
    event.preventDefault();
    if (!modalValue.trim()) return;
    setPending(true);
    setError('');
    try {
      if (modal === 'create') {
        const { data, error: operationError } = await supabase.rpc('create_server', { p_name: modalValue.trim() });
        if (operationError) throw operationError;
        await refreshServers(data);
        setHome(false);setDmMode(false);setMobileSidebar(true);
      } else if (modal === 'join') {
        const { data, error: operationError } = await supabase.rpc('join_server', { p_code: modalValue.trim() });
        if (operationError) throw operationError;
        await refreshServers(data);
        setHome(false);setDmMode(false);setMobileSidebar(true);
      } else if (modal === 'channel') {
        const { data, error: operationError } = await supabase.rpc('create_channel', {
          p_server_id: activeServerId, p_name: modalValue.trim(),
        });
        if (operationError) throw operationError;
        await refreshChannels(activeServerId, data);
      } else if (modal === 'profile') {
        const name = modalValue.trim();
        if (name.length < 2 || name.length > 32) throw new Error('Use 2-32 characters for your display name.');
        const { error: operationError } = await supabase.from('profiles').update({ display_name: name }).eq('id', session.user.id);
        if (operationError) throw operationError;
        setProfile({ ...profile, display_name: name });
        if (activeChannelId) await refreshMessages(activeChannelId);
      }
      setModal('');
    } catch (operationError) {
      setError(operationError.message || 'Something went wrong.');
    } finally {
      setPending(false);
    }
  }

  async function sendMessage(event) {
    event?.preventDefault();
    if(composerEdit.edit)return saveComposerEdit();
    const text = draft.trim();
    if (!text || !activeChannelId || pending) return;
    setPending(true);
    setError('');
    try {
      const { error: sendError } = await supabase.from('messages').insert({
        channel_id: activeChannelId, author_id: session.user.id, body: text, reply_to:reply?.id??null,
      });
      if (sendError) throw sendError;
      setDraft('');setReply(null);
      await refreshMessages(activeChannelId);
    } catch (sendError) {
      setError(sendError.message || 'Could not send your message.');
    } finally {
      setPending(false);
    }
  }

  async function copyInvite() {
    if (!server) return;
    try {
      await navigator.clipboard.writeText(server.invite_code);
      setCopied(true);
    } catch {
      setError('Copy is unavailable here. Select the invite code and copy it manually.');
    }
  }

  function selectServer(id) {
    setSection('');
    setHome(false);
    setDmMode(false);
    setActiveServerId(id);
    setMobileSidebar(true);
    setError('');
  }

  function selectChannel(id) {
    setSection('');
    setActiveChannelId(id);
    setMobileSidebar(false);
    setError('');
  }

  const dialogTitle = {
    create: 'Create a private space',
    join: 'Join a space',
    channel: 'Create text channel',
    profile: 'Edit your display name',
    invite: 'Invite your friends',
  };

  return (
    <div ref={swipeShell} onTouchStartCapture={beginMobileSwipe} onTouchMoveCapture={moveMobileSwipe} onTouchEndCapture={endMobileSwipe} onTouchCancelCapture={clearMobileSwipe} style={appearanceStyle(prefs)} className={'app-shell next-shell'+(prefs.motion?'':' next-still')+(prefs.bubbles?' next-bubbles':'')+(prefs.strongFocus?' phase-strong-focus':'')+(!home&&!section?' swipe-conversation':'') + (mobileSidebar ? ' show-sidebar' : '')}>
      
      {serverContext&&<ContextMenu menu={serverContext} onClose={closeServerContext} items={menuForServer(serverContext.item)}/>}
      {memberContext&&<ContextMenu menu={memberContext} onClose={()=>setMemberContext(null)} items={menuForMember(memberContext)}/>}
      {section==='spaces' ? <main className="next-home next-section"><header className="next-section-header"><h1>Spaces</h1><button className="icon-button" aria-label="Search spaces" onClick={()=>{setSearch('');setModal('command');}}>⌕</button></header><div className="next-actions"><button className="primary-button" onClick={()=>openDialog('create')}><Plus size={18}/> Create space</button><button className="secondary-button" onClick={()=>openDialog('join')}><ArrowRight size={18}/> Join space</button></div><div className="next-space-list">{sortedServers.map(item=><div className="next-space-row" key={item.id}><button className="next-space-select" onClick={()=>selectServer(item.id)}><span className="next-space-icon"><MediaImage bucket="mirlume-server-media" path={item.icon_path} alt="" className="server-icon-image" fallback={initials(item.name)}/></span><span><strong>{item.name}</strong><small>{item.description||'Open community'}</small></span><ArrowRight size={18}/></button><button className="icon-button" aria-label={'Manage '+item.name} onClick={e=>{const rect=e.currentTarget.getBoundingClientRect();setServerContext({x:rect.left,y:rect.bottom,item,title:item.name});}}>⋯</button></div>)}</div>{!sortedServers.length&&<p>No spaces yet. Create one or join with an invite.</p>}</main>:section==='you'?<main className="next-home next-section"><h1>You</h1><div className="next-account-summary"><PersonAvatar name={currentName} path={profile?.avatar_path} color={profile?.accent_color} own/><strong>{currentName}</strong></div><div className="next-account-options"><button className="secondary-button" onClick={()=>setModal('cloud-preferences')}><Settings2 size={20}/> Synced preferences &amp; links</button><button className="secondary-button" onClick={()=>setModal('settings')}><Settings2 size={20}/> All settings</button><button className="secondary-button" onClick={()=>openDialog('identity')}><Settings2 size={20}/> Profile settings</button><button className="secondary-button" onClick={()=>setModal('appearance')}><Palette size={20}/> Appearance Studio</button><button className="secondary-button" onClick={()=>{setSearch('');setModal('command');}}>⌕ Search and commands</button><button className="secondary-button" onClick={()=>supabase.auth.signOut()}><LogOut size={20}/> Sign out</button></div></main>:home ? <main className="next-home"><button className="secondary-button" onClick={()=>{setSection('spaces');setHome(false);setMobileSidebar(false);}}>Browse spaces</button><h1>Welcome, {currentName}.</h1><p>Your people. Your spaces. Your Mirlume.</p><div className="next-home-grid"><section hidden={!prefs.homeCards.includes('Conversations')} style={{order:prefs.homeCards.indexOf('Conversations')}} className="next-card"><h2>Conversations</h2><button className="primary-button" onClick={()=>{setSection('');setHome(false);setDmMode(true);setMobileSidebar(true);}}>Open direct messages</button></section><section hidden={!prefs.homeCards.includes('Your communities')} style={{order:prefs.homeCards.indexOf('Your communities')}} className="next-card"><h2>Your communities</h2>{servers.map(item=><button key={item.id} className="secondary-button" onClick={()=>selectServer(item.id)}>{item.name}</button>)}<div><button className="secondary-button" onClick={()=>openDialog('create')}>Create</button><button className="secondary-button" onClick={()=>openDialog('join')}>Join</button></div></section><section hidden={!prefs.homeCards.includes('Make it yours')} style={{order:prefs.homeCards.indexOf('Make it yours')}} className="next-card"><h2>Make it yours</h2><button className="primary-button" onClick={()=>setModal('appearance')}>Appearance Studio</button><button className="secondary-button" onClick={()=>openDialog('identity')}>Edit profile</button></section></div></main> : dmMode ? <DirectMessages session={session} servers={servers} displayName={currentName}
        openProfile={() => openDialog('identity')} profile={profile} sidebarOpen={mobileSidebar}
        setSidebarOpen={setMobileSidebar} targetPeer={dmTarget} voice={voice}/> : <>
      <aside className="channel-sidebar">
        <div className="server-header"><div className="server-heading-text"><strong>{server?.name || 'Your spaces'}</strong>{server?.description&&<small>{server.description}</small>}</div><div className="server-header-actions">{isOwner && <button type="button" className="icon-button server-header-delete" title="Delete server" aria-label="Delete server" onClick={() => requestDeleteServer(server)}><Trash2 size={19}/></button>}<button className="icon-button" title="Server invitation" aria-label="Server invitation" onClick={() => openDialog(server ? 'invite' : 'join')}><UsersRound size={19} /></button></div></div>
        {server ? (
          <>
            <div className="community-sidebar-scroll"><div className="server-showcase">
              <div className="server-showcase-banner">
                <MediaImage bucket="mirlume-server-media" path={server.banner_path} alt="Server banner" className="server-banner-image"/>
              </div>
              <div className="server-showcase-bottom">
                <span className="server-showcase-icon"><MediaImage bucket="mirlume-server-media" path={server.icon_path} alt="Server icon" className="server-icon-image" fallback={initials(server.name)}/></span>
                <span><strong>{server.name}</strong><small>{server.description||'A space for your crew'}</small></span>
                <button className="icon-button" title="Server identity and appearance" onClick={()=>openDialog('identity')}><Settings2 size={17}/></button>
              </div>
            </div>
            <div className="section-heading"><span>TEXT CHANNELS</span>{isOwner && <button className="icon-button" title="Add channel" aria-label="Add channel" onClick={() => openDialog('channel')}><Plus size={17} /></button>}</div>
            {!welcome.seen.includes(server.id)&&<CommunityWelcome server={server} onDismiss={()=>welcome.dismiss(server.id)}/>}<CommunityChannels key={server.id} uid={session.user.id} server={server} channels={channels} activeId={activeChannelId} onSelect={selectChannel}/>
            <div className="section-heading"><span>VOICE CHANNELS</span></div><button type="button" className={'channel-item'+(communityVoice.room?.sid===server.id?' selected':'')} disabled={Boolean(voice.call)||Boolean(communityVoice.room&&communityVoice.room.sid!==server.id)} onClick={()=>communityVoice.room?.sid===server.id?communityVoice.leave():communityVoice.join(server.id,server.name)}><Volume2 size={20}/><span>General voice</span>{communityVoice.room?.sid===server.id&&<small>{communityVoice.members.length}</small>}</button>
            <div className="sidebar-spacer" />
            <button className="invite-card" onClick={() => openDialog('invite')}><UsersRound size={20} /><span>Invite friends<small>Share a private invite code</small></span><ArrowRight size={16} /></button></div>
          </>
        ) : (
          <div className="sidebar-empty"><Sparkles size={26} /><p>Make a space for your crew, or enter their invite code.</p><button className="mini-primary" onClick={() => openDialog('create')}>Create space</button><button className="subtle-link" onClick={() => openDialog('join')}>Join with a code</button></div>
        )}
        <div className="account-bar"><PersonAvatar name={currentName} path={profile?.avatar_path} color={profile?.accent_color} own /><div className="account-name"><strong>{currentName}</strong><span>Online</span></div><button className="icon-button" title="Profile settings" aria-label="Profile settings" onClick={() => openDialog('identity')}><Settings2 size={18} /></button><button className="icon-button" title="Sign out" aria-label="Sign out" onClick={() => supabase.auth.signOut()}><LogOut size={18} /></button></div>
      </aside>

      <main className="chat">
        <header className="chat-header"><button className="icon-button menu-button" title="Show spaces" aria-label="Show spaces" onClick={() => setMobileSidebar(true)}><Menu size={23} /></button>
          <Hash size={23} className="header-hash" /><strong>{channel?.name || 'Welcome'}</strong>
          <span className="header-divider" /><span className="header-description">{server ? server.name : 'Your private hangout'}</span>
          {server && <button title="Server members" aria-label="Server members" className="icon-button invite-header" onClick={() => setMemberDrawer(true)}><UsersRound size={20} /></button>}
        </header>
        {channel&&<><div className="next-conversation-tools"><ConversationSearch value={messageQuery} onChange={setMessageQuery}/><Bookmarks bookmarks={bookmarks}/><SharedPins pins={pins}/></div></>}
      <div className="message-scroll">
          {!channel ? (
            <div className="empty-chat"><div className="empty-chat-icon"><MessageCircle size={39} /></div><h1>Your conversations, your way.</h1><p>Create or join a private space to start chatting across phones and PCs.</p><div className="empty-actions"><button className="primary-button" onClick={() => openDialog('create')}>Create a space <Plus size={17} /></button><button className="secondary-button" onClick={() => openDialog('join')}>Join a space</button></div></div>
          ) : (
            <div className="message-inner">
              <div className="channel-intro"><div className="channel-intro-icon"><Hash size={30} /></div><h1>Welcome to #{channel.name}!</h1><p>This is the beginning of the <strong>#{channel.name}</strong> channel.</p></div>
              {loadingMessages && <p className="loading-text">Loading messages...</p>}
              {history.loading&&<p>Searching history…</p>}{history.error&&<p role="alert">{history.error}</p>}{messageQuery.trim()&&!history.loading&&!history.error&&!history.rows.length&&<p className="next-search-empty">No matching messages.</p>}
              {history.rows.map((message, index) => {
                const member = memberProfiles[message.author_id];
                const who = member?.nickname || message.profiles?.display_name || (message.author_id === session.user.id ? currentName : 'Member');
                const avatarPath = member?.server_avatar_path || message.profiles?.avatar_path;
                const prev = messageQuery.trim()?null:messages[index - 1];
                const dayChanged = !prev || new Date(prev.created_at).toDateString() !== new Date(message.created_at).toDateString();
                const compact = !dayChanged && prev?.author_id === message.author_id &&
                  (new Date(message.created_at) - new Date(prev.created_at)) < 5 * 60 * 1000;
                return (
                  <div key={message.id}>
                    {dayChanged && <div className="day-marker"><span>{formatDay(message.created_at)}</span></div>}
                    <article className={'message' + (message.author_id===session.user.id?' next-own':'') + (compact ? ' compact' : '')}>
                      {compact ? <span className="compact-time">{timeOf(message.created_at)}</span> :
                        <button type="button" className="message-profile-trigger" {...memberGesture(e=>openMemberMenu(e,message.author_id,who),()=>openPeek(message.author_id))}><PersonAvatar name={who} path={avatarPath} color={message.profiles?.accent_color} own={message.author_id===session.user.id}/></button>}
                      <div className="message-content">{!compact && <div className="message-meta"><button type="button" className="message-user-link" {...memberGesture(e=>openMemberMenu(e,message.author_id,who),()=>openPeek(message.author_id))}>{who}</button><time>{timeOf(message.created_at)}</time></div>}{message.reply_to&&<div className="next-quote">{messages.find(x=>String(x.id)===String(message.reply_to))?.body||'Earlier message'}</div>}<div className="message-body"><MessageBody body={message.body}/>{message.edited_at&&<small> (edited)</small>}</div><MessageActions onPin={pins.canManage?pins.toggle:undefined} pinned={pins.has(message)} pinBusy={pins.busy} onBookmark={bookmarks.toggle} bookmarked={bookmarks.has(message)} message={message} own={message.author_id===session.user.id} onReply={m=>{composerEdit.cancel();setReply(m);}} onEdit={x=>changeMessage(x)} onDelete={x=>changeMessage(x,true)}/><MessageReactions id={message.id} reactions={reactions}/></div>
                    </article>
                  </div>
                );
              })}
              <ChannelAttachments key={channel.id} server={server} channel={channel} />
              <div ref={messagesBottom} />
            </div>
          )}
        </div>
        {error && <div className="error-banner" role="alert">{error}<button aria-label="Dismiss error" onClick={() => setError('')}><X size={16} /></button></div>}
        {channel && <form className="composer-area" onSubmit={sendMessage}>{composerEdit.edit?<EditPreview onCancel={composerEdit.cancel} busy={pending}/>:<ReplyPreview reply={reply} onCancel={()=>setReply(null)}/>}<div className="composer"><ChannelUpload key={channel.id} session={session} server={server} channel={channel} /><textarea ref={composerEdit.input} value={composerEdit.edit?composerEdit.edit.body:draft} onChange={e=>composerEdit.edit?composerEdit.change(e.target.value):setDraft(e.target.value)} maxLength={2000} rows={1} placeholder={'Message #' + channel.name} aria-label="Message" onKeyDown={e=>composerEdit.keys(e,draft,pending,sendMessage)} /><button type="submit" className="send-button" aria-label={composerEdit.edit?"Save edit":"Send message"} disabled={!(composerEdit.edit?composerEdit.edit.body:draft).trim() || pending}>{composerEdit.edit?<Check size={19}/>:<Send size={19}/>}</button></div><p className="composer-tip">{composerEdit.edit?"Enter to save · Esc to cancel":"Enter to send · Shift+Enter for a new line · ↑ to edit last message"}</p></form>}
      </main>
      </>}

      <header className="next-floating-header"><div className="next-floating-brand"><Brand compact/><strong>Mirlume</strong></div><button className="next-mobile-profile" aria-label="Your profile" onClick={()=>{setSection('you');setHome(false);setMobileSidebar(false);}}><PersonAvatar name={currentName} path={profile?.avatar_path} color={profile?.accent_color} own/></button></header><nav className="next-mobile-nav" aria-label="Main navigation"><button onClick={()=>{setSection('');setHome(true);setMobileSidebar(false);}} aria-current={!section&&home?"page":undefined}><Home size={20}/><span>Home</span></button><button aria-current={!section&&!home&&dmMode?"page":undefined} onClick={()=>{setSection('');setHome(false);setDmMode(true);setMobileSidebar(true);}}><MessageSquare size={20}/><span>Messages</span></button><button aria-current={section==='spaces'||(!section&&!home&&!dmMode)?"page":undefined} onClick={()=>{setSection('spaces');setHome(false);setMobileSidebar(false);}}><Layers size={20}/><span>Spaces</span></button><button aria-current={section==='you'?"page":undefined} onClick={()=>{setSection('you');setHome(false);setMobileSidebar(false);}}><UserRound size={20}/><span>You</span><span className="next-nav-avatar"><PersonAvatar name={currentName} path={profile?.avatar_path} color={profile?.accent_color} own/></span></button></nav>
      {memberDrawer&&!dmMode&&server&&!home&&!section&&<><div className="mobile-member-backdrop" onClick={()=>setMemberDrawer(false)}/><aside className="mobile-member-drawer" aria-label="Server members"><header><strong>{server.name} · Members</strong><button className="icon-button" aria-label="Close members" onClick={()=>setMemberDrawer(false)}><X size={20}/></button></header><h4>In voice ({communityVoice.room?.sid===server.id?communityVoice.members.length:0})</h4>{communityVoice.room?.sid===server.id&&communityVoice.members.map(m=><div className="member-drawer-row" key={m.user_id}><Volume2 size={16}/>{m.display_name}</div>)}<h4>All members ({Object.keys(memberProfiles).length})</h4>{Object.entries(memberProfiles).map(([id,m])=>{const p=roster.find(x=>x.id===id);const name=m.nickname||p?.display_name||'Member';return <button key={id} type="button" className="member-drawer-row" {...memberGesture(e=>openMemberMenu(e,id,name),()=>{setMemberDrawer(false);openPeek(id);})}><PersonAvatar name={name} path={m.server_avatar_path||p?.avatar_path} color={p?.accent_color}/><span>{name}{id===session.user.id?' (you)':''}</span>{id===server.owner_id&&<small>Owner</small>}</button>;})}<small>Voice activity is shown when you are connected to this community. Online presence is not yet synchronized.</small></aside></>}<VoiceCallPanel voice={voice}/><CommunityVoicePanel voice={communityVoice}/>
      {peek && <ProfilePeek person={peek} onClose={()=>setPeek(null)}/>}
      {deleteTarget && <Dialog title="Delete server?" onClose={() => { if (!deletingServerRef.current) { setDeleteTarget(null); setDeleteError(''); } }}>
        <div className="modal-content delete-server-confirmation">
          <div className="delete-server-warning"><AlertTriangle size={22} aria-hidden="true"/><div>
            <strong>Are you sure you want to delete &quot;{deleteTarget.name}&quot;?</strong>
            <p>This permanently deletes the server and its channels, messages, and memberships for everyone. This cannot be undone.</p>
          </div></div>
          {deleteError && <div className="inline-notice" role="alert">{deleteError}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" disabled={deletingServer} onClick={() => { setDeleteTarget(null); setDeleteError(''); }}>Cancel</button>
            <button type="button" className="delete-server-confirm-button" disabled={deletingServer} onClick={confirmDeleteServer}>
              <Trash2 size={17} aria-hidden="true"/>{deletingServer ? 'Deleting…' : 'Yes, delete server'}
            </button>
          </div>
        </div>
      </Dialog>}
      {modal && <Dialog title={modal==='cloud-preferences'?'Synced preferences':modal==='settings'?'Settings':modal==='appearance'?'Appearance Studio':modal==='command'?'Find your way':modal==='identity'?'Personalize your Mirlume experience':dialogTitle[modal]} onClose={() => setModal('')}>
        {modal==='cloud-preferences'?<CloudPreferences uid={session.user.id}/>:modal==='settings'?<SettingsHub prefs={prefs} setPrefs={setPrefs} open={setModal} signOut={()=>supabase.auth.signOut()}/>:modal==='appearance'?<AppearanceStudio prefs={prefs} setPrefs={setPrefs}/>:modal==='command'?<div className="next-studio"><input autoFocus className="next-search" aria-label="Search spaces and actions" placeholder="Find a space or action" value={search} onChange={e=>setSearch(e.target.value)}/><div className="next-results">{[{name:'Home dashboard',run:()=>{setSection('');setHome(true);setMobileSidebar(false);}}, {name:'Direct messages',run:()=>{setSection('');setHome(false);setDmMode(true);setMobileSidebar(true);}}, {name:'Appearance Studio',run:()=>setModal('appearance')}, ...servers.map(item=>({name:item.name,run:()=>selectServer(item.id)}))].filter(item=>item.name.toLowerCase().includes(search.toLowerCase())).map(item=><button key={item.name} className="secondary-button" onClick={()=>{setModal('');item.run();}}>{item.name}</button>)}</div></div>:modal === 'identity' ? (
          <IdentityStudio session={session} profile={profile} server={server} isOwner={isOwner}
            onClose={()=>setModal('')}
            onSaved={async next=>{if(next)setProfile(next);await refreshServers();await refreshMemberProfiles();if(activeChannelId)await refreshMessages(activeChannelId);}}/>
        ) : modal === 'invite' ? (
          <div className="modal-content">
            <p>Share this code with your two friends. Anyone who has it can join <strong>{server?.name}</strong>.</p>
            <div className="invite-code"><code>{server?.invite_code}</code><button className="icon-button" title="Copy code" onClick={copyInvite}>{copied ? <Check size={21} /> : <Copy size={21} />}</button></div>
            <p className="small-note"><LockKeyhole size={14} /> Keep this code private.</p>
            <button className="primary-button wide" onClick={() => setModal('')}>Done</button>
          </div>
        ) : (
          <form className="modal-content" onSubmit={submitDialog}>
            <p>{modal === 'create' ? 'A cozy place for a small group. A #general channel is created automatically.' : modal === 'join' ? 'Enter an invitation code from a friend.' : modal === 'channel' ? 'Give your new text channel a short name.' : 'This is how your friends will see you in chat.'}</p>
            <label htmlFor="dialog-input">{modal === 'join' ? 'INVITE CODE' : modal === 'profile' ? 'DISPLAY NAME' : modal === 'channel' ? 'CHANNEL NAME' : 'SPACE NAME'}</label>
            <input autoFocus id="dialog-input" value={modalValue} onChange={(e) => setModalValue(e.target.value)} required maxLength={modal === 'join' ? 32 : modal === 'channel' || modal === 'profile' ? 32 : 48} placeholder={modal === 'join' ? 'Paste code here' : modal === 'channel' ? 'game-night' : modal === 'profile' ? 'Your nickname' : 'The Crew'} />
            {error && <div className="inline-notice">{error}</div>}
            <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModal('')}>Cancel</button><button className="primary-button" type="submit" disabled={pending || !modalValue.trim()}>{pending ? 'Working...' : modal === 'create' ? 'Create space' : modal === 'join' ? 'Join space' : modal === 'channel' ? 'Create channel' : 'Save changes'} <ArrowRight size={16} /></button></div>
          </form>
        )}
      </Dialog>}
    </div>
  );
}


// Play a short two-note chime for an incoming message, without downloading audio assets.
function playIncomingMessageSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    if (context.state === 'suspended') { context.resume().catch(() => {}); }
    const start = context.currentTime;
    [660, 880].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const time = start + index * 0.105;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.08, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.17);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(time);
      oscillator.stop(time + 0.18);
    });
    setTimeout(() => context.close().catch(() => {}), 650);
  } catch (error) { console.warn('Could not play notification sound:', error); }
}

export default function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [recoveryUser, setRecoveryUser] = useState(() => {
    try { return window.sessionStorage.getItem('mirlume-password-recovery'); } catch { return null; }
  });
  const [showConfirmation, setShowConfirmation] = useState(
    new URLSearchParams(window.location.search).has('confirmed')
  );

  useEffect(() => {
    if (!supabase) { setChecking(false); return; }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setSession(data.session); setChecking(false); }
    }).catch(() => { if (active) setChecking(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' && nextSession?.user?.id) {
        const id = nextSession.user.id;
        try { window.sessionStorage.setItem('mirlume-password-recovery', id); } catch {}
        setRecoveryUser(id);
      }
      setSession(nextSession);
      setChecking(false);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  if (!configured) return <SetupScreen />;
  if (checking) return <div className="loading-screen"><Brand /><p>Connecting to your space...</p></div>;
  if (recoveryUser) {
    return <PasswordRecoveryScreen session={session?.user?.id === recoveryUser ? session : null} onFinish={() => {
      try { window.sessionStorage.removeItem('mirlume-password-recovery'); } catch {}
      window.history.replaceState(null, '', window.location.pathname);
      setRecoveryUser(null);
      setShowConfirmation(false);
    }} />;
  }
  if (showConfirmation) {
    return <ConfirmationScreen session={session} onContinue={() => {
      window.history.replaceState(null, '', window.location.pathname);
      setShowConfirmation(false);
    }} />;
  }
  return <><AndroidUpdateNotice />{session ? <ChatApp key={session.user.id} session={session} /> : <AuthScreen />}</>;
}
