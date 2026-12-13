import { useEffect, useState } from 'react';

const KEY = 'mirlume.voice.processing.v1';
const OPTIONS = [
  ['echoCancellation', 'Echo cancellation'],
  ['noiseSuppression', 'Background noise suppression'],
  ['autoGainControl', 'Automatic microphone gain']
];
const DEFAULTS = Object.freeze({echoCancellation:true, noiseSuppression:true, autoGainControl:true});
export function readVoiceProcessing() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
  return Object.fromEntries(OPTIONS.map(([key]) => [key, typeof saved?.[key] === 'boolean' ? saved[key] : DEFAULTS[key]]));
}
export function voiceConstraints(prefs = readVoiceProcessing(), deviceId) {
  const supported = navigator.mediaDevices?.getSupportedConstraints?.();
  const result = {};
  for (const [key] of OPTIONS) if (!supported || supported[key]) result[key] = {ideal: prefs[key]};
  if (!supported || supported.channelCount) result.channelCount = {ideal:1};
  if (!supported || supported.sampleRate) result.sampleRate = {ideal:48000};
  if (deviceId) result.deviceId = {exact:deviceId};
  return result;
}
export async function captureVoice(deviceId) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access requires a supported device and secure HTTPS connection.');
  const stream = await navigator.mediaDevices.getUserMedia({audio:voiceConstraints(readVoiceProcessing(), deviceId),video:false});
  const track = stream.getAudioTracks()[0];
  if (!track) { stream.getTracks().forEach(t => t.stop()); throw new Error('No microphone audio track was returned.'); }
  return stream;
}
export function VoiceProcessingControls({track}) {
  const [prefs,setPrefs] = useState(readVoiceProcessing);
  const [actual,setActual] = useState({});
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const supported = navigator.mediaDevices?.getSupportedConstraints?.() || {};
  useEffect(() => {
    setActual(track?.getSettings?.() || {});
    setPrefs(readVoiceProcessing());
    setNotice('');
  }, [track]);
  async function apply(next) {
    if (busy) return;
    setBusy(true); setNotice('');
    try {
      if (track?.readyState === 'live') {
        await track.applyConstraints(voiceConstraints(next, track.getSettings?.().deviceId));
        setActual(track.getSettings?.() || {});
      }
      setPrefs(next);
      try { localStorage.setItem(KEY,JSON.stringify(next)); } catch {}
    } catch (err) { setNotice('Could not apply microphone settings: '+(err.message || String(err))); }
    finally { setBusy(false); }
  }
  return <details className="voice-processing-controls" style={{width:'100%',padding:'6px 0'}}>
    <summary>Voice processing</summary>
    <div style={{display:'grid',gap:8,paddingTop:8}}>
      {OPTIONS.map(([key,label]) => {
        const value=actual[key], available=Boolean(supported[key]) || value !== undefined;
        return <label key={key} style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
          <input type="checkbox" checked={prefs[key]} disabled={busy || !available} onChange={e=>void apply({...prefs,[key]:e.target.checked})}/>
          <span>{label}</span>
          <small>{!available?'Unavailable':value===undefined?'Requested':value===false?'Off on device':'On on device'}</small>
        </label>;
      })}
      {(actual.sampleRate || actual.channelCount) && <small>{actual.sampleRate ? Math.round(actual.sampleRate/1000)+' kHz' : ''}{actual.channelCount ? ' · '+(actual.channelCount===1?'Mono':actual.channelCount+' channels') : ''}</small>}
      <button type="button" className="secondary-button" disabled={busy} onClick={()=>void apply({...DEFAULTS})}>Restore voice defaults</button>
      {notice && <small role="alert">{notice}</small>}
      <small>Changes are saved on this device. Headphones help prevent speaker feedback.</small>
    </div>
  </details>;
}
