import {useEffect, useRef, useState} from 'react';
import {Mic, RotateCw, Square} from 'lucide-react';
import {dictateAudio, getSpeechTranscriptionProvider, type DictationResult} from '../../services';
import {WORKFLOW_LANGUAGES, type WorkflowLanguageCode} from '../../services/workflowLanguage';
import {useWorkflowLanguage} from '../../hooks/useWorkflowLanguage';
import {cn} from '../../utils';
import {Button} from './Button';

const MAX_RECORDING_MS = 30_000;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
const VOICE_PARTICLE_COUNT = 14;
type VoiceMode = 'saaras' | 'dictate';
type PendingText = {mode: 'saaras'; transcript: string; languageCode: string} | {mode: 'dictate'; result: DictationResult};

function formatSeconds(milliseconds: number): string {
  return `${Math.floor(milliseconds / 1000)}s / 30s`;
}

function getRecordingSupportError(): string | null {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices) {
    return window.isSecureContext
      ? 'This page cannot access browser microphone capture. Check whether the site is embedded or restricted by browser policy.'
      : 'Microphone recording requires a secure HTTPS connection. You can type your note instead.';
  }
  if (typeof navigator.mediaDevices.getUserMedia !== 'function') {
    return 'This browser does not provide microphone access. Update Chrome or type your note instead.';
  }
  if (typeof MediaRecorder === 'undefined') {
    return 'This browser does not support audio recording. Update Chrome or type your note instead.';
  }
  return null;
}

function getMicrophoneErrorMessage(error: unknown): string {
  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Microphone permission was denied or blocked. Allow microphone access for this site in Chrome, then try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was found. Connect or enable a microphone, then try again.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The microphone could not be opened. It may be in use by another app; close that app and try again.';
  }
  if (name === 'OverconstrainedError') {
    return 'The microphone could not meet the recording settings. Check your audio device and try again.';
  }
  if (name === 'AbortError') {
    return 'Microphone startup was interrupted. Try recording again.';
  }
  return 'Could not access the microphone. Check that it is connected and available, then try again.';
}

export interface VoiceCaptureButtonProps {
  onTranscript: (transcript: string) => void;
  disabled?: boolean;
  label?: string;
}

export function VoiceCaptureButton({onTranscript, disabled = false, label = 'Record voice'}: VoiceCaptureButtonProps) {
  const [mode, setMode] = useState<VoiceMode>('saaras');
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [limitReached, setLimitReached] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingText, setPendingText] = useState<PendingText | null>(null);
  const [audioIntensity, setAudioIntensity] = useState(0);
  const [showVoiceOrbs, setShowVoiceOrbs] = useState(false);
  const [language, setLanguage] = useWorkflowLanguage();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const analysisFrameRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const startupRequestRef = useRef(0);
  const startupPendingRef = useRef(false);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef(0);
  const onTranscriptRef = useRef(onTranscript);
  const recordingLanguageRef = useRef<WorkflowLanguageCode>(language);
  const recordingModeRef = useRef<VoiceMode>(mode);
  const lastAudioRef = useRef<{blob: Blob; durationMs: number; mode: VoiceMode; languageCode: WorkflowLanguageCode} | null>(null);
  onTranscriptRef.current = onTranscript;

  const stopAudioAnalysis = (resetIntensity = true) => {
    if (analysisFrameRef.current !== null) {
      window.cancelAnimationFrame(analysisFrameRef.current);
      analysisFrameRef.current = null;
    }
    audioSourceRef.current?.disconnect();
    analyserRef.current?.disconnect();
    audioSourceRef.current = null;
    analyserRef.current = null;
    const audioContext = audioContextRef.current;
    audioContextRef.current = null;
    if (audioContext && audioContext.state !== 'closed') {
      void audioContext.close().catch(() => undefined);
    }
    if (resetIntensity) setAudioIntensity(0);
  };

  const startAudioAnalysis = (stream: MediaStream) => {
    type WindowWithWebkitAudioContext = Window & {webkitAudioContext?: typeof AudioContext};
    const AudioContextConstructor = window.AudioContext
      ?? (window as WindowWithWebkitAudioContext).webkitAudioContext;
    if (!AudioContextConstructor) return;

    try {
      const audioContext = new AudioContextConstructor();
      audioContextRef.current = audioContext;
      const source = audioContext.createMediaStreamSource(stream);
      audioSourceRef.current = source;
      const analyser = audioContext.createAnalyser();
      analyserRef.current = analyser;
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      let lastUpdate = 0;

      const sampleAudio = (timestamp: number) => {
        if (analyserRef.current !== analyser) return;
        analyser.getByteTimeDomainData(samples);
        if (!reduceMotion && timestamp - lastUpdate >= 40) {
          let squaredTotal = 0;
          for (const sample of samples) {
            const normalized = (sample - 128) / 128;
            squaredTotal += normalized * normalized;
          }
          const rms = Math.sqrt(squaredTotal / samples.length);
          setAudioIntensity(Math.min(1, rms / 0.24));
          lastUpdate = timestamp;
        }
        analysisFrameRef.current = window.requestAnimationFrame(sampleAudio);
      };

      analysisFrameRef.current = window.requestAnimationFrame(sampleAudio);
      if (audioContext.state === 'suspended') {
        void audioContext.resume().catch(() => undefined);
      }
    } catch {
      stopAudioAnalysis();
    }
  };

  useEffect(() => {
    if (!isRecording) return;
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAtRef.current;
      setElapsedMs(Math.min(elapsed, MAX_RECORDING_MS));
      if (elapsed >= MAX_RECORDING_MS && recorderRef.current?.state === 'recording') {
        setLimitReached(true);
        recorderRef.current.stop();
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [isRecording]);

  useEffect(() => {
    if (isRecording || !showVoiceOrbs) return;
    const timeout = window.setTimeout(() => setShowVoiceOrbs(false), 300);
    return () => window.clearTimeout(timeout);
  }, [isRecording, showVoiceOrbs]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      startupRequestRef.current += 1;
      startupPendingRef.current = false;
      stopAudioAnalysis(false);
      const recorder = recorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        recorder.onerror = null;
        recorder.ondataavailable = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // The recorder may have become inactive between the state check and stop.
          }
        }
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
    };
  }, []);

  const processRecording = async (
    blob: Blob,
    durationMs: number,
    selectedMode: VoiceMode,
    selectedLanguage: WorkflowLanguageCode
  ) => {
    setError(null);
    setPendingText(null);
    if (blob.size === 0) {
      setError('The recording was empty. Record a short voice note and try again.');
      return;
    }
    if (blob.size > MAX_AUDIO_BYTES) {
      setError('Audio exceeds the 8 MB limit. Record a shorter note.');
      return;
    }
    setIsTranscribing(true);
    try {
      if (selectedMode === 'dictate') {
        const result = await dictateAudio(blob, durationMs, selectedLanguage);
        setPendingText({mode: 'dictate', result});
      } else {
        const result = await getSpeechTranscriptionProvider().transcribeAudio(blob, durationMs, selectedLanguage);
        if (!result.transcript.trim()) {
          setError('No speech was detected. Try recording again.');
          return;
        }
        setPendingText({mode: 'saaras', transcript: result.transcript.trim(), languageCode: result.languageCode});
      }
    } catch (processingError) {
      setError(processingError instanceof Error ? processingError.message : 'Voice processing failed. Please try again.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRecording = async () => {
    if (startupPendingRef.current || recorderRef.current?.state === 'recording') return;
    setError(null);
    setPendingText(null);
    setLimitReached(false);
    if (mode === 'saaras' && !getSpeechTranscriptionProvider().isAvailable) {
      setError('Standard transcription is not available. Type your note instead.');
      return;
    }
    const supportError = getRecordingSupportError();
    if (supportError) {
      setError(supportError);
      return;
    }

    const requestId = ++startupRequestRef.current;
    startupPendingRef.current = true;
    const requestIsCurrent = () =>
      mountedRef.current && startupRequestRef.current === requestId;

    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({audio: true});
      } catch (microphoneError) {
        if (requestIsCurrent()) setError(getMicrophoneErrorMessage(microphoneError));
        return;
      }

      if (!requestIsCurrent()) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      try {
        recordingLanguageRef.current = language;
        recordingModeRef.current = mode;
        const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
        const mimeType = typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredTypes.find((type) => MediaRecorder.isTypeSupported(type))
          : undefined;
        const recorder = mimeType ? new MediaRecorder(stream, {mimeType}) : new MediaRecorder(stream);
        streamRef.current = stream;
        recorderRef.current = recorder;
        chunksRef.current = [];
        startedAtRef.current = Date.now();
        setElapsedMs(0);
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunksRef.current.push(event.data);
        };
        recorder.onerror = () => {
          setError('Recording failed. Please try again or type your note.');
          stopAudioAnalysis();
          stream.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
          recorderRef.current = null;
          setIsRecording(false);
        };
        recorder.onstop = async () => {
          stopAudioAnalysis();
          stream.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
          recorderRef.current = null;
          setIsRecording(false);
          const durationMs = Math.min(Date.now() - startedAtRef.current, MAX_RECORDING_MS);
          const blob = new Blob(chunksRef.current, {type: recorder.mimeType || 'audio/webm'});
          chunksRef.current = [];
          lastAudioRef.current = {blob, durationMs, mode: recordingModeRef.current, languageCode: recordingLanguageRef.current};
          await processRecording(blob, durationMs, recordingModeRef.current, recordingLanguageRef.current);
        };
        recorder.start(250);
        setShowVoiceOrbs(true);
        startAudioAnalysis(stream);
        setIsRecording(true);
      } catch {
        stopAudioAnalysis();
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        setIsRecording(false);
        setError('The microphone opened, but the browser could not initialize audio recording. Try again or type your note.');
      }
    } finally {
      if (startupRequestRef.current === requestId) startupPendingRef.current = false;
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const retry = () => {
    const lastAudio = lastAudioRef.current;
    if (lastAudio) void processRecording(lastAudio.blob, lastAudio.durationMs, lastAudio.mode, lastAudio.languageCode);
  };

  const acceptText = (text: string) => {
    if (!text.trim()) return;
    onTranscriptRef.current(text.trim());
    setPendingText(null);
    setError(null);
  };

  return (
    <div className="space-y-3.5">
      <fieldset disabled={isRecording || isTranscribing} className="min-w-0 space-y-2">
        <legend className="text-xs font-semibold text-navy-900">Voice input style</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className={cn(
            'flex min-h-[4.5rem] cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-[background-color,border-color,box-shadow] duration-150 focus-within:ring-2 focus-within:ring-violet-200 focus-within:ring-offset-1',
            mode === 'saaras'
              ? 'border-violet-200 bg-violet-50 shadow-xs'
              : 'border-border-subtle bg-surface hover:border-violet-200 hover:bg-violet-50/40'
          )}>
            <input type="radio" name="voice-mode" value="saaras" checked={mode === 'saaras'} onChange={() => setMode('saaras')} className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600" />
            <span className="min-w-0 leading-relaxed"><strong className="block font-semibold text-navy-900">Standard transcription (Saaras)</strong><span className="text-ink-secondary">Preserves what was spoken.</span></span>
          </label>
          <label className={cn(
            'flex min-h-[4.5rem] cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-xs transition-[background-color,border-color,box-shadow] duration-150 focus-within:ring-2 focus-within:ring-violet-200 focus-within:ring-offset-1',
            mode === 'dictate'
              ? 'border-violet-200 bg-violet-50 shadow-xs'
              : 'border-border-subtle bg-surface hover:border-violet-200 hover:bg-violet-50/40'
          )}>
            <input type="radio" name="voice-mode" value="dictate" checked={mode === 'dictate'} onChange={() => setMode('dictate')} className="mt-0.5 h-4 w-4 shrink-0 accent-violet-600" />
            <span className="min-w-0 leading-relaxed"><strong className="block font-semibold text-navy-900">Smart dictation (Dictate)</strong><span className="text-ink-secondary">Cleans speech into ready-to-use text.</span></span>
          </label>
        </div>
      </fieldset>
      <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <label className="min-w-0 text-xs font-semibold text-navy-900">Speech language
          <select disabled={isRecording || isTranscribing} value={language} onChange={(event) => setLanguage(event.target.value as WorkflowLanguageCode)} className="mt-1.5 block h-11 w-full rounded-xl border border-border-subtle bg-surface px-3 text-sm font-normal text-navy-900 shadow-xs transition-[border-color,box-shadow] duration-150 hover:border-violet-200 focus:border-violet-600 focus:outline-none focus:shadow-[var(--shadow-focus-violet)] disabled:opacity-50">
            {WORKFLOW_LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
          </select>
        </label>
        <div className="relative isolate flex w-full flex-col items-stretch sm:w-auto">
          {showVoiceOrbs && (
            <span
              aria-hidden="true"
              className={`pointer-events-none relative mx-auto block h-14 w-14 overflow-visible transition-opacity duration-200 motion-reduce:transition-none ${isRecording ? 'opacity-100' : 'opacity-0'}`}
            >
              {Array.from({length: VOICE_PARTICLE_COUNT}, (_, index) => {
                const angle = (index / VOICE_PARTICLE_COUNT) * 360;
                const radius = 14 + (index % 3) * 2 + audioIntensity * 9;
                const particleScale = 0.7 + audioIntensity * 0.75;
                const color = ['#8b80f8', '#a99bf8', '#c49ce9', '#9189f5'][index % 4];
                return (
                  <span
                    key={index}
                    className="voice-particle motion-safe:animate-voice-particle"
                    style={{
                      left: '50%',
                      top: '50%',
                      transform: `translate(-50%, -50%) rotate(${angle}deg) translateX(${radius}px) scale(${particleScale})`,
                      opacity: 0.45 + audioIntensity * 0.5,
                      backgroundColor: color,
                      boxShadow: `0 0 ${4 + audioIntensity * 10}px ${color}`,
                      animationDelay: `${-(index % 7) * 0.37}s`,
                    }}
                  />
                );
              })}
              <span
                className="voice-core absolute left-1/2 top-1/2 h-4 w-4 rounded-full bg-violet-600"
                style={{
                  transform: `translate(-50%, -50%) scale(${0.88 + audioIntensity * 0.4})`,
                  opacity: 0.76 + audioIntensity * 0.24,
                  boxShadow: `0 0 ${8 + audioIntensity * 20}px ${3 + audioIntensity * 7}px rgb(91 79 233 / ${0.22 + audioIntensity * 0.38})`,
                }}
              />
            </span>
          )}
          {isRecording ? (
            <Button type="button" variant="secondary" size="md" onClick={stopRecording} className="relative z-10 w-full sm:w-auto">
              <Square className="mr-1.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />Stop recording
            </Button>
          ) : (
            <Button type="button" variant="secondary" size="md" disabled={disabled || isTranscribing} loading={isTranscribing} onClick={startRecording} className="relative z-10 w-full sm:w-auto">
              <Mic className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />{isTranscribing ? (mode === 'dictate' ? 'Polishing text…' : 'Transcribing…') : label}
            </Button>
          )}
        </div>
        {isRecording && <span role="timer" className="justify-self-start rounded-lg bg-danger-bg px-2.5 py-2 font-mono text-xs font-medium tabular-nums text-danger-ink sm:justify-self-auto">{formatSeconds(elapsedMs)}</span>}
      </div>
      {limitReached && <p role="status" className="text-xs text-ink-secondary">The 30-second recording limit was reached; recording stopped.</p>}
      {error && <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-danger-ink"><span>{error}</span>{lastAudioRef.current && <Button type="button" variant="secondary" size="sm" disabled={isTranscribing} onClick={retry}><RotateCw className="mr-1 h-3 w-3" aria-hidden="true" />Retry</Button>}</div>}
      {pendingText?.mode === 'saaras' && (
        <div className="space-y-2 rounded-lg border border-border-subtle bg-surface-subtle p-3" aria-live="polite">
          <p className="text-xs font-semibold text-ink-primary">Raw transcript · Saaras {pendingText.languageCode !== 'unknown' ? `· ${pendingText.languageCode}` : ''}</p>
          <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm text-ink-primary">{pendingText.transcript}</p>
          <Button type="button" size="sm" onClick={() => acceptText(pendingText.transcript)}>Use transcript</Button>
        </div>
      )}
      {pendingText?.mode === 'dictate' && (
        <div className="space-y-2 rounded-lg border border-border-subtle bg-surface-subtle p-3" aria-live="polite">
          {pendingText.result.degraded ? <>
            <p className="text-xs font-semibold text-amber-800">Dictate polishing did not finish · raw fallback</p>
            <p className="text-xs text-amber-800">This is raw transcript text, not polished. Reason: {pendingText.result.degraded}</p>
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm text-ink-primary">{pendingText.result.text || pendingText.result.transcript}</p>
            <div className="flex flex-wrap gap-2"><Button type="button" size="sm" onClick={() => acceptText(pendingText.result.text || pendingText.result.transcript)}>Use raw text</Button><Button type="button" variant="secondary" size="sm" disabled={isTranscribing} onClick={retry}>Retry Dictate</Button></div>
          </> : <>
            <p className="text-xs font-semibold text-success-ink">Polished draft · review before using{pendingText.result.languageCode ? ` · ${pendingText.result.languageCode}` : ''}</p>
            <p className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm text-ink-primary">{pendingText.result.text}</p>
            <div className="flex flex-wrap gap-2"><Button type="button" size="sm" onClick={() => acceptText(pendingText.result.text)}>Use polished text</Button>{pendingText.result.transcript && <Button type="button" variant="secondary" size="sm" onClick={() => acceptText(pendingText.result.transcript)}>Use raw transcript</Button>}</div>
            {pendingText.result.transcript && <details className="text-xs"><summary className="cursor-pointer text-ink-secondary">Compare with raw transcript</summary><p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm text-ink-primary">{pendingText.result.transcript}</p></details>}
          </>}
          <p className="text-xs text-ink-secondary">Nothing is inserted until you choose a text option. Existing field content stays unchanged.</p>
        </div>
      )}
    </div>
  );
}
