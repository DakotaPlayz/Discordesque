import { useCallback, useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Mic, MicOff, Volume2, MonitorUp, MonitorOff, Maximize2 } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import { CallRingtone } from './CallRingtone.jsx';
import { Capacitor } from '@capacitor/core';
import { captureVoice, VoiceProcessingControls } from './VoiceProcessing.jsx';

const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
const RING_TIMEOUT_MS = 60000;
const RECONNECT_TIMEOUT_MS = 25000;

function describeMicrophoneError(err) {
  if (Capacitor.getPlatform() === 'android' &&
      (err?.name === 'NotAllowedError' || /permission denied/i.test(err?.message || ''))) {
    return 'Android denied WebRTC microphone access. This may happen in older Mirlume APKs that lack MODIFY_AUDIO_SETTINGS. Install the newest Android build and try again. If it persists, check Microphone in Android app permissions.';
  }
  if (err?.name === 'NotAllowedError') return 'Microphone access was denied. Allow microphone access in your browser site settings, then try again.';
  if (err?.name === 'NotFoundError') return 'No microphone was found. Connect or select a microphone and try again.';
  if (err?.name === 'NotReadableError') return 'The microphone is unavailable. Check your system microphone permissions or close other apps using it.';
  return err?.message || 'Could not access the microphone.';
}

// Signaling only: audio goes directly between peers over WebRTC, not through Supabase.
// Public STUN works on many home networks; restrictive NATs still require a TURN relay.
export function useVoiceCalls(uid) {
  const [call, setCall] = useState(null);
  const [muted, setMuted] = useState(false);
  const [localAudioTrack, setLocalAudioTrack] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [remoteScreenStream, setRemoteScreenStream] = useState(null);
  const [sharingScreen, setSharingScreen] = useState(false);
  const [screenBusy, setScreenBusy] = useState(false);
  const [screenInfo, setScreenInfo] = useState(null);
  const [error, setError] = useState('');
  const currentRef = useRef(null);
  const timeoutRef = useRef(null);

  const signal = useCallback(async (current, type, payload = {}) => {
    const { error: dbError } = await supabase.from('mirlume_call_signals').insert({
      call_id: current.id, conversation_id: current.conversationId,
      sender_id: uid, recipient_id: current.peerId,
      signal_type: type, payload
    });
    if (dbError) throw new Error(dbError.message + ' (run supabase/voice-calls-v0.5.6.sql if not installed)');
  }, [uid]);

  const finish = useCallback((message = '') => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = null;
    const current = currentRef.current;
    currentRef.current = null;
    if (current?.screenStream) {
      current.screenStream.getTracks().forEach(track => { track.onended = null; track.stop(); });
      current.screenStream = null;
    }
    if (current?.localStream) current.localStream.getTracks().forEach(track => track.stop());
    if (current?.pc) {
      current.pc.onicecandidate = null;
      current.pc.ontrack = null;
      current.pc.onconnectionstatechange = null;
      current.pc.close();
    }
    setCall(null);
    setMuted(false);
    setLocalAudioTrack(null);
    setRemoteStream(null);
    setRemoteScreenStream(null);
    setSharingScreen(false);
    setScreenBusy(false);
    setScreenInfo(null);
    if (message) setError(message);
  }, []);

  const endCall = useCallback(async (reason = 'hangup') => {
    const current = currentRef.current;
    finish();
    if (current) {
      try { await signal(current, reason); }
      catch (e) { console.warn('Could not signal ended call:', e); }
    }
  }, [finish, signal]);

  const scheduleTimeout = useCallback((current) => {
    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(() => {
      if (currentRef.current?.id === current.id &&
          !['connected', 'reconnecting'].includes(currentRef.current.phase)) {
        void endCall('hangup');
        setError('Call unanswered or timed out.');
      }
    }, RING_TIMEOUT_MS);
  }, [endCall]);

  const attachPeer = useCallback(async (current) => {
    if (!Capacitor.isNativePlatform() && !window.isSecureContext) {
      throw new Error('Voice calling requires HTTPS. Open the secure Mirlume website and try again.');
    }
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      throw new Error('Voice calling requires microphone access and WebRTC on this device.');
    }
    const stream = await captureVoice();
    if (currentRef.current !== current) {
      stream.getTracks().forEach(track => track.stop());
      return null;
    }
    current.localStream = stream;
    setLocalAudioTrack(stream.getAudioTracks()[0]);
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    current.pc = pc;
    stream.getTracks().forEach(track => pc.addTrack(track, stream));
    // Keep ordinary calls audio-only for backward compatibility with older
    // Mirlume apps. A video transceiver is added on the FIRST screen share.
    pc.ontrack = (event) => {
      if (currentRef.current !== current) return;
      if (event.track.kind === 'video') {
        const track = event.track;
        const show = () => {
          if (currentRef.current === current && track.readyState === 'live' && !track.muted) {
            setRemoteScreenStream(new MediaStream([track]));
          }
        };
        const hide = () => {
          if (currentRef.current === current) setRemoteScreenStream(null);
        };
        track.onunmute = show;
        track.onmute = hide;
        track.onended = hide;
        show();
      } else if (event.track.kind === 'audio') {
        const track = event.track;
        // Keep one stable stream so delayed track unmute does not restart browser playback.
        const stream = event.streams?.[0] || new MediaStream([track]);
        setRemoteStream(stream);
      }
    };
    pc.onicecandidate = (event) => {
      if (event.candidate && currentRef.current === current) {
        const candidate = event.candidate.toJSON();
        // Never publish ICE candidates before the offer; the recipient might
        // receive and discard them before it knows the call ID.
        if (current.phase === 'calling' && !current.offerSent) {
          current.pendingOutgoingCandidates.push(candidate);
        } else {
          void signal(current, 'candidate', { candidate })
            .catch(e => console.warn('Could not send ICE candidate:', e));
        }
      }
    };
    pc.onconnectionstatechange = () => {
      if (currentRef.current !== current) return;
      if (pc.connectionState === 'connected') {
        clearTimeout(timeoutRef.current);
        current.phase = 'connected';
        setCall(old => old?.id === current.id ? { ...old, phase: 'connected' } : old);
      } else if (pc.connectionState === 'disconnected') {
        current.phase = 'reconnecting';
        setCall(old => old?.id === current.id ? { ...old, phase: 'reconnecting' } : old);
        clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
          if (currentRef.current === current && pc.connectionState !== 'connected') {
            void endCall('hangup');
            setError('Voice connection could not recover. Try calling again; a TURN relay may be required on this network.');
          }
        }, RECONNECT_TIMEOUT_MS);
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        void endCall('hangup');
        setError('Voice connection ended. A TURN server may be needed on this network.');
      }
    };
    return pc;
  }, [signal, endCall]);

  const flushCandidates = useCallback(async (current) => {
    if (!current.pc || !current.remoteDescriptionSet) return;
    const candidates = current.pendingCandidates.splice(0);
    for (const candidate of candidates) {
      try { await current.pc.addIceCandidate(new RTCIceCandidate(candidate)); }
      catch (e) { console.warn('ICE candidate rejected:', e); }
    }
  }, []);

  const startCall = useCallback(async (conversationId, peerId, peerName) => {
    if (!conversationId || !peerId || currentRef.current) return;
    setError('');
    const current = {
      id: crypto.randomUUID(), conversationId, peerId, peerName,
      phase: 'calling', pc: null, localStream: null, pendingCandidates: [], pendingOutgoingCandidates: [], offerSent: false,
      remoteDescriptionSet: false
    };
    currentRef.current = current;
    setCall({ id: current.id, phase: 'calling', direction: 'outgoing', peerName });
    try {
      const pc = await attachPeer(current);
      if (!pc) return;
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (currentRef.current !== current) return;
      await signal(current, 'offer', { description: pc.localDescription.toJSON() });
      current.offerSent = true;
      for (const candidate of current.pendingOutgoingCandidates.splice(0)) {
        void signal(current, 'candidate', { candidate }).catch(e => console.warn('Could not send ICE candidate:', e));
      }
      scheduleTimeout(current);
    } catch (e) {
      if (currentRef.current === current) finish(describeMicrophoneError(e));
    }
  }, [attachPeer, finish, scheduleTimeout, signal]);

  const acceptCall = useCallback(async () => {
    const current = currentRef.current;
    if (!current || current.phase !== 'incoming') return;
    setError('');
    current.phase = 'connecting';
    setCall(old => old?.id === current.id ? { ...old, phase: 'connecting' } : old);
    try {
      const pc = await attachPeer(current);
      if (!pc) return;
      await pc.setRemoteDescription(new RTCSessionDescription(current.offer));
      current.remoteDescriptionSet = true;
      await flushCandidates(current);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      if (currentRef.current !== current) return;
      await signal(current, 'answer', { description: pc.localDescription.toJSON() });
    } catch (e) {
      if (currentRef.current === current) {
        await endCall('decline');
        setError(describeMicrophoneError(e));
      }
    }
  }, [attachPeer, endCall, flushCandidates, signal]);

  const stopScreenShare = useCallback(async () => {
    const current = currentRef.current;
    const display = current?.screenStream;
    if (!display) return;
    current.screenStream = null;
    display.getTracks().forEach(track => { track.onended = null; });
    try {
      // Track removal needs no renegotiation; the receiving track mutes.
      if (current.screenTransceiver?.sender && current.pc?.signalingState !== 'closed') {
        await current.screenTransceiver.sender.replaceTrack(null);
      }
    } catch (err) {
      console.warn('Could not detach screen sharing track:', err);
    } finally {
      display.getTracks().forEach(track => track.stop());
      setSharingScreen(false);
      setScreenInfo(null);
    }
  }, []);

  const startScreenShare = useCallback(async () => {
    const current = currentRef.current;
    if (!current || current.phase !== 'connected' || current.screenStream || current.screenStarting) return;
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      setError('Android screen broadcasting needs a native MediaProjection module. You can still watch a friend’s screen in Mirlume.');
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setError('Screen capture is unavailable on this device. Try Mirlume for Windows or a supported desktop browser.');
      return;
    }
    if (current.pc?.signalingState !== 'stable') {
      setError('Please try sharing again after the call finishes connecting.');
      return;
    }
    current.screenStarting = true;
    setScreenBusy(true);
    setError('');
    let display;
    try {
      // Do not force a lower width/height: let the display picker capture
      // the monitor's native dimensions. 60 FPS is best effort.
      display = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 60, max: 60 } },
        audio: false
      });
      const track = display.getVideoTracks()[0];
      if (!track) throw new Error('No video track was returned from the selected screen.');
      if (currentRef.current !== current || current.pc?.connectionState === 'closed') {
        display.getTracks().forEach(t => t.stop());
        return;
      }
      track.contentHint = 'detail'; // Sharper text, code, and desktop images.
      track.onended = () => { void stopScreenShare(); };
      const transceiver = current.screenTransceiver ||
        (current.screenTransceiver = current.pc.addTransceiver('video', { direction: 'sendrecv' }));
      transceiver.direction = 'sendrecv';
      await transceiver.sender.replaceTrack(track);
      if (currentRef.current !== current) {
        display.getTracks().forEach(t => t.stop());
        return;
      }
      current.screenStream = display;
      // A new video m-line must be offered once, AFTER the person explicitly
      // clicks Share screen. The same existing (owner-checked) Supabase
      // offer/answer signal types are reused for the mid-call renegotiation.
      if (!['sendrecv', 'sendonly'].includes(transceiver.currentDirection)) {
        const offer = await current.pc.createOffer();
        await current.pc.setLocalDescription(offer);
        await signal(current, 'offer', {
          description: current.pc.localDescription.toJSON(), renegotiate: true
        });
        const expires = Date.now() + 12000;
        while (currentRef.current === current && current.pc.signalingState !== 'stable' &&
               Date.now() < expires) {
          await new Promise(resolve => setTimeout(resolve, 120));
        }
        if (currentRef.current !== current) return;
        if (current.pc.signalingState !== 'stable' ||
            !['sendrecv', 'sendonly'].includes(transceiver.currentDirection)) {
          throw new Error('Screen sharing was not accepted. Your friend may need Mirlume v0.5.12 or newer.');
        }
      }
      const parameters = transceiver.sender.getParameters();
      if (parameters.encodings?.length) {
        // This is a ceiling, not guaranteed bandwidth; WebRTC reduces bitrate
        // or framerate on slow links. Do not send screen pixels via Supabase/R2.
        parameters.encodings[0].maxFramerate = 60;
        parameters.encodings[0].maxBitrate = 25000000;
        parameters.encodings[0].scaleResolutionDownBy = 1;
        parameters.degradationPreference = 'maintain-resolution';
        try { await transceiver.sender.setParameters(parameters); }
        catch (err) { console.warn('Video encoding tuning unavailable; using WebRTC defaults:', err); }
      }
      const settings = track.getSettings();
      setScreenInfo({ width: settings.width, height: settings.height, fps: settings.frameRate });
      setSharingScreen(true);
    } catch (err) {
      if (currentRef.current === current) {
        if (current.pc?.signalingState === 'have-local-offer') {
          try { await current.pc.setLocalDescription({ type: 'rollback' }); }
          catch (rollbackError) { console.warn('Could not rollback screen offer:', rollbackError); }
        }
        try { await current.screenTransceiver?.sender.replaceTrack(null); }
        catch (detachError) { console.warn('Could not detach failed screen:', detachError); }
        if (current.screenTransceiver) current.screenTransceiver.direction = 'inactive';
        current.screenStream = null;
      }
      if (display) display.getTracks().forEach(track => { track.onended = null; track.stop(); });
      if (currentRef.current === current && err?.name !== 'NotAllowedError' && err?.name !== 'AbortError') {
        setError('Could not share your screen: ' + (err?.message || String(err)));
      }
    } finally {
      current.screenStarting = false;
      setScreenBusy(false);
    }
  }, [stopScreenShare, signal]);

  const toggleMute = useCallback(() => {
    const stream = currentRef.current?.localStream;
    if (!stream) return;
    const next = !muted;
    stream.getAudioTracks().forEach(track => { track.enabled = !next; });
    setMuted(next);
  }, [muted]);

  const handleSignal = useCallback(async (row) => {
    if (!row || row.recipient_id !== uid || row.sender_id === uid) return;
    let current = currentRef.current;
    if (row.signal_type === 'offer') {
      if (Date.now() - Date.parse(row.created_at) > RING_TIMEOUT_MS) return;
      if (!current && row.payload?.renegotiate === true) return;
      if (current) {
        if (current.id === row.call_id && row.payload?.renegotiate === true &&
            current.peerId === row.sender_id && current.pc?.signalingState === 'stable') {
          try {
            const offer = row.payload.description;
            if (!offer?.sdp || offer.type !== 'offer') return;
            await current.pc.setRemoteDescription(new RTCSessionDescription(offer));
            const video = current.pc.getTransceivers()
              .find(transceiver => transceiver.receiver.track.kind === 'video');
            if (video) {
              current.screenTransceiver = video;
              video.direction = 'sendrecv';
            }
            const answer = await current.pc.createAnswer();
            await current.pc.setLocalDescription(answer);
            await signal(current, 'answer', {
              description: current.pc.localDescription.toJSON(), renegotiate: true
            });
          } catch (err) {
            console.warn('Could not negotiate incoming screen:', err);
            setError('Unable to receive a shared screen: ' + err.message);
          }
        } else if (current.id !== row.call_id) {
          const busy = { id: row.call_id, conversationId: row.conversation_id, peerId: row.sender_id };
          void signal(busy, 'decline', { reason: 'busy' }).catch(console.warn);
        }
        return;
      }
      current = {
        id: row.call_id, conversationId: row.conversation_id, peerId: row.sender_id,
        peerName: 'Incoming call', phase: 'incoming', offer: row.payload?.description,
        pc: null, localStream: null, pendingCandidates: [], remoteDescriptionSet: false
      };
      if (!current.offer?.sdp || current.offer.type !== 'offer') return;
      currentRef.current = current;
      setError('');
      setCall({ id: current.id, phase: 'incoming', direction: 'incoming', peerName: current.peerName });
      scheduleTimeout(current);
      const { data } = await supabase.from('profiles').select('display_name').eq('id', current.peerId).maybeSingle();
      if (currentRef.current === current && data?.display_name) {
        current.peerName = data.display_name;
        setCall(old => old?.id === current.id ? { ...old, peerName: data.display_name } : old);
      }
      return;
    }
    if (!current || current.id !== row.call_id || current.peerId !== row.sender_id) return;
    if (row.signal_type === 'candidate') {
      const candidate = row.payload?.candidate;
      if (!candidate?.candidate) return;
      if (!current.pc || !current.remoteDescriptionSet) current.pendingCandidates.push(candidate);
      else {
        try { await current.pc.addIceCandidate(new RTCIceCandidate(candidate)); }
        catch (e) { console.warn('Failed to add ICE candidate:', e); }
      }
    } else if (row.signal_type === 'answer' && row.payload?.renegotiate === true &&
               current.pc?.signalingState === 'have-local-offer') {
      try {
        const answer = row.payload.description;
        if (!answer?.sdp || answer.type !== 'answer') return;
        await current.pc.setRemoteDescription(new RTCSessionDescription(answer));
      } catch (err) {
        console.warn('Screen sharing answer was rejected:', err);
        setError('Unable to establish screen sharing: ' + err.message);
      }
    } else if (row.signal_type === 'answer' && current.phase === 'calling' && current.pc) {
      try {
        const description = row.payload?.description;
        if (!description || description.type !== 'answer') return;
        await current.pc.setRemoteDescription(new RTCSessionDescription(description));
        current.remoteDescriptionSet = true;
        if (currentRef.current !== current) return;
        if (current.pc.connectionState !== 'connected') {
          current.phase = 'connecting';
          setCall(old => old?.id === current.id ? { ...old, phase: 'connecting' } : old);
        }
        await flushCandidates(current);
      } catch (e) {
        await endCall('hangup');
        setError('Could not establish voice connection: ' + e.message);
      }
    } else if (row.signal_type === 'hangup' || row.signal_type === 'decline') {
      finish(row.signal_type === 'decline' ? 'Call declined or recipient is busy.' : 'Call ended.');
    }
  }, [uid, signal, scheduleTimeout, endCall, finish, flushCandidates]);

  useEffect(() => {
    if (!uid) return;
    let active = true;
    let polling = false;
    let timer;
    let queue = Promise.resolve();
    const seen = new Map();
    function enqueue(row, recovered = false) {
      queue = queue.then(async () => {
        if (!active || !row || seen.has(row.id)) return;
        const current = currentRef.current;
        // Do not mark an early ICE candidate as consumed until its offer is known.
        if (row.signal_type !== 'offer' && current?.id !== row.call_id) return;
        if (recovered && row.signal_type === 'offer' && !current) {
          if (row.payload?.renegotiate === true) return;
          const { data, error } = await supabase.from('mirlume_call_signals')
            .select('id').eq('call_id', row.call_id)
            .in('signal_type', ['hangup', 'decline']).limit(1);
          if (error) throw error;
          if (!active) return;
          if (data?.length) { seen.set(row.id, Date.now()); return; }
        }
        await handleSignal(row);
        seen.set(row.id, Date.now());
      }).catch(err => console.warn('Voice signaling recovery:', err));
      return queue;
    }
    async function recover() {
      if (!active || polling) return;
      polling = true;
      try {
        const now = Date.now();
        for (const [id, at] of seen) if (now - at > RING_TIMEOUT_MS * 2) seen.delete(id);
        const since = new Date(now - RING_TIMEOUT_MS).toISOString();
        const current = currentRef.current;
        // Recover all recent signals for a live call, not just the original offer.
        let query = supabase.from('mirlume_call_signals').select('*')
          .eq('recipient_id', uid).gte('created_at', since).order('id', { ascending: true }).limit(300);
        if (current) query = query.eq('call_id', current.id);
        else query = query.eq('signal_type', 'offer');
        const { data, error } = await query;
        if (error) throw error;
        for (const row of data || []) {
          if (!active) return;
          await enqueue(row, true);
        }
      } catch (err) { console.warn('Could not recover voice signals:', err); }
      finally { polling = false; }
    }
    const channel = supabase.channel('voice-signals-' + uid)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'mirlume_call_signals',
        filter: 'recipient_id=eq.' + uid
      }, ({ new: row }) => { if (active) void enqueue(row); })
      .subscribe(status => {
        if (status === 'SUBSCRIBED' && active) void recover();
      });
    // Browser tabs and mobile clients may briefly miss realtime delivery.
    // Poll recent rows as a fallback, deduplicated against live events.
    async function tick() {
      await recover();
      if (active) timer = setTimeout(tick, currentRef.current ? 1500 : 5000);
    }
    void tick();
    return () => {
      active = false;
      clearTimeout(timer);
      supabase.removeChannel(channel);
      clearTimeout(timeoutRef.current);
      const c = currentRef.current;
      currentRef.current = null;
      c?.screenStream?.getTracks().forEach(track => { track.onended = null; track.stop(); });
      c?.localStream?.getTracks().forEach(track => track.stop());
      c?.pc?.close();
    };
  }, [uid, handleSignal]);

  return { call, muted, localAudioTrack, remoteStream, error, dismissError: () => setError(''),
    remoteScreenStream, sharingScreen, screenBusy, screenInfo, startScreenShare, stopScreenShare,
    startCall, acceptCall, endCall, toggleMute };
}

export function VoiceCallPanel({ voice }) {
  const audioRef = useRef(null);
  const videoRef = useRef(null);
  const [needsAudio, setNeedsAudio] = useState(false);
  const [outputVolume, setOutputVolume] = useState(1);
  useEffect(() => { if (audioRef.current) audioRef.current.volume = outputVolume; }, [outputVolume]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let active = true;
    audio.srcObject = voice.remoteStream;
    setNeedsAudio(false);
    const play = () => {
      if (!voice.remoteStream || !active) return;
      audio.play().then(() => { if (active) setNeedsAudio(false); })
        .catch(() => { if (active) setNeedsAudio(true); });
    };
    play();
    const tracks = voice.remoteStream?.getAudioTracks() || [];
    tracks.forEach(track => track.addEventListener('unmute', play));
    return () => {
      active = false;
      tracks.forEach(track => track.removeEventListener('unmute', play));
    };
  }, [voice.remoteStream]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = voice.remoteScreenStream;
    if (voice.remoteScreenStream) video.play().catch(error => console.warn('Screen preview could not autoplay:', error));
  }, [voice.remoteScreenStream, voice.call?.id]);
  const canSendScreen = !(Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android');
  return <>
    <audio ref={audioRef} autoPlay playsInline />
    <CallRingtone call={voice.call} />
    {voice.error && <div className="voice-call-notice" role="alert">
      <span>{voice.error}</span>
      <button type="button" aria-label="Dismiss voice call message" onClick={voice.dismissError}>×</button>
    </div>}
    {voice.call && <section className={'voice-call-panel' + (voice.remoteScreenStream ? ' with-screen' : '')} role="dialog" aria-label="Voice call" aria-live="polite">
      <div className="voice-call-info">
        <Phone size={19} />
        <span><strong>{voice.call.peerName}</strong>
          <small>{{
            incoming: 'Incoming voice call',
            calling: 'Ringing…',
            connecting: 'Connecting…',
            connected: 'Voice call connected',
            reconnecting: 'Reconnecting…'
          }[voice.call.phase] || 'Voice call'}</small>
        </span>
      </div>
      {voice.remoteScreenStream && <div className="voice-screen-viewer">
        <div className="voice-screen-heading"><span>{voice.call.peerName} is sharing their screen</span>
          <button type="button" className="icon-button" title="Full screen" aria-label="View shared screen full screen"
            onClick={() => videoRef.current?.requestFullscreen?.()}><Maximize2 size={18}/></button>
        </div>
        <video ref={videoRef} autoPlay playsInline className="voice-screen-video" aria-label="Shared screen video"/>
      </div>}
      {voice.sharingScreen && <div className="voice-screen-status" role="status">
        <MonitorUp size={16}/> Sharing your screen{voice.screenInfo?.width && voice.screenInfo?.height
          ? ' · ' + voice.screenInfo.width + '×' + voice.screenInfo.height + (voice.screenInfo.fps ? ' · capture ' + Math.round(voice.screenInfo.fps) + ' FPS' : '')
          : ' · up to 60 FPS'}
      </div>}
      {voice.localAudioTrack && <VoiceProcessingControls track={voice.localAudioTrack} />}
      {voice.remoteStream && <label style={{display:'flex',gap:8,alignItems:'center'}}>Call volume <input aria-label="Call volume" type="range" min="0" max="1" step="0.05" value={outputVolume} onChange={e=>setOutputVolume(Number(e.target.value))}/></label>}
      <div className="voice-call-actions">
        {voice.call.phase === 'incoming'
          ? <button type="button" className="voice-call-accept" onClick={voice.acceptCall}><Phone size={17}/> Answer</button>
          : <button type="button" className="icon-button" onClick={voice.toggleMute}
              disabled={voice.call.phase === 'calling'}
              title={voice.muted ? 'Unmute microphone' : 'Mute microphone'}>
              {voice.muted ? <MicOff size={20}/> : <Mic size={20}/>}
            </button>}
        {voice.call.phase === 'connected' && canSendScreen && <button type="button"
          className={'voice-screen-button' + (voice.sharingScreen ? ' sharing' : '')}
          disabled={voice.screenBusy}
          onClick={voice.sharingScreen ? voice.stopScreenShare : voice.startScreenShare}>
          {voice.sharingScreen ? <MonitorOff size={17}/> : <MonitorUp size={17}/>}
          {voice.screenBusy ? 'Starting…' : voice.sharingScreen ? 'Stop sharing' : 'Share screen'}
        </button>}
        {needsAudio && <button type="button" className="voice-screen-button"
          title="Enable incoming audio" onClick={() => audioRef.current?.play().then(() => setNeedsAudio(false)).catch(() => setNeedsAudio(true))}>
          <Volume2 size={20}/> Enable audio
        </button>}
        <button type="button" className="voice-call-end" onClick={() => voice.endCall(voice.call.phase === 'incoming' ? 'decline' : 'hangup')}>
          <PhoneOff size={17}/> {voice.call.phase === 'incoming' ? 'Decline' : 'End'}
        </button>
      </div>
    </section>}
  </>;
}
