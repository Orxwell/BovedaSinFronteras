'use client';

import { useEffect, useRef, useState } from 'react';
import { voiceErrorKind } from './chat-logic.ts';

// TypeScript ships the event types of the Web Speech API but not the recognizer itself.
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}
declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

// Once the person says no to the microphone, the button stays away for the rest of the visit.
let permissionDenied = false;

const recognizer = () => window.SpeechRecognition ?? window.webkitSpeechRecognition;

/** Dictation only: what was heard goes to `onText` for the person to check and send. */
export function VoiceInput({ onText }: { onText: (text: string) => void }) {
  const [available, setAvailable] = useState(false);
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);
  const active = useRef<SpeechRecognitionLike | null>(null);

  // Detected after mounting: the server render cannot know what the browser supports.
  useEffect(() => {
    setAvailable(!permissionDenied && recognizer() !== undefined);
    return () => {
      const recognition = active.current;
      if (!recognition) return;
      recognition.onresult = recognition.onerror = recognition.onend = null;
      recognition.abort();
    };
  }, []);

  const toggle = () => {
    if (listening) return active.current?.stop();
    const Recognition = recognizer();
    if (!Recognition) return;
    const recognition = new Recognition();
    recognition.lang = 'es-CO';
    recognition.interimResults = false;
    recognition.onresult = (event) => onText(Array.from(event.results, (result) => result[0].transcript).join(' '));
    recognition.onerror = ({ error }) => {
      const kind = voiceErrorKind(error);
      if (kind === 'retry') setFailed(true);
      if (kind !== 'blocked') return;
      permissionDenied = true;
      setAvailable(false);
    };
    recognition.onend = () => setListening(false);
    active.current = recognition;
    setFailed(false);
    try {
      recognition.start();
      setListening(true);
    } catch {
      setFailed(true);
    }
  };

  if (!available) return null;
  return (
    // A fragment: the composer's grid places the button beside the box and the notes under it.
    <>
      <button type="button" className="mic" onClick={toggle} data-listening={listening || undefined}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.75"
          strokeLinecap="round" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
        <span className="mic-label">{listening ? 'Detener' : 'Hablar'}</span>
      </button>
      <p className="card-note" role="status">{failed ? 'No te escuché. Puedes escribir.' : ''}</p>
      <p className="card-note voice-note">Tu navegador procesa el audio y puede enviarlo a su fabricante.</p>
    </>
  );
}
