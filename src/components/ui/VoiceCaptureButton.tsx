import {useEffect, useRef, useState} from 'react';
import {Mic, RotateCw, Square} from 'lucide-react';
import {dictateAudio, getSpeechTranscriptionProvider, type DictationResult} from '../../services';
import {WORKFLOW_LANGUAGES, type WorkflowLanguageCode} from '../../services/workflowLanguage';
import {useWorkflowLanguage} from '../../hooks/useWorkflowLanguage';
import {cn} from '../../utils';
import {Button} from './Button';

const MAX_RECORDING_MS = 30_000;
const MAX_AUDIO_BYTES = 8 * 1024 * 1024;
type VoiceMode = 'saaras' | 'dictate';
type PendingText = {mode: 'saaras'; transcript: string; languageCode: string} | {mode: 'dictate'; result: DictationResult};

function formatSeconds(milliseconds: number): string {
  return `${Math.floor(milliseconds / 1000)}s / 30s`;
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
  const [language, setLanguage] = useWorkflowLanguage();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const startedAtRef = useRef(0);
  const onTranscriptRef = useRef(onTranscript);
  const recordingLanguageRef = useRef<WorkflowLanguageCode>(language);
  const recordingModeRef = useRef<VoiceMode>(mode);
  const lastAudioRef = useRef<{blob: Blob; durationMs: number; mode: VoiceMode; languageCode: WorkflowLanguageCode} | null>(null);
  onTranscriptRef.current = onTranscript;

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

  useEffect(() => () => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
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
    setError(null);
    setPendingText(null);
    setLimitReached(false);
    if (mode === 'saaras' && !getSpeechTranscriptionProvider().isAvailable) {
      setError('Standard transcription is not available. Type your note instead.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Audio recording is not supported by this browser. You can type your note instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      recordingLanguageRef.current = language;
      recordingModeRef.current = mode;
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type));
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
        stream.getTracks().forEach((track) => track.stop());
        setIsRecording(false);
      };
      recorder.onstop = async () => {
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
      setIsRecording(true);
    } catch (recordingError) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setError(
        recordingError instanceof Error && recordingError.name === 'NotAllowedError'
          ? 'Microphone access was denied. Allow microphone access or type your note.'
          : 'Could not start the microphone. Type your note or try again.'
      );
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
        {isRecording ? (
          <Button type="button" variant="secondary" size="md" onClick={stopRecording} className="w-full sm:w-auto">
            <Square className="mr-1.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />Stop recording
          </Button>
        ) : (
          <Button type="button" variant="secondary" size="md" disabled={disabled || isTranscribing} loading={isTranscribing} onClick={startRecording} className="w-full sm:w-auto">
            <Mic className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />{isTranscribing ? (mode === 'dictate' ? 'Polishing text…' : 'Transcribing…') : label}
          </Button>
        )}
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
