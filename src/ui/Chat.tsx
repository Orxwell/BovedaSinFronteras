'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { JEV_LABEL } from '../domain/copy.ts';
import type { ActionBody, ChatMessage } from '../domain/types.ts';
import { openTextPrompt, textAction } from './chat-logic.ts';

type Send = (body: ActionBody, messageId?: string) => Promise<boolean>;

function Message({ message, busy, onAction }: { message: ChatMessage; busy: boolean; onAction: Send }) {
  // A yes or no safety question must not push either answer.
  const evenWeight = message.buttons.some(({ action }) => action.type === 'pause-answer');
  return (
    <li className="message" data-from={message.from}>
      <p className="bubble">{message.text}</p>
      {message.jevLabel && <p className="jev-label">{JEV_LABEL}</p>}
      {!message.answered && message.buttons.length > 0 && (
        <div className="actions" data-even={evenWeight || undefined}>
          {message.buttons.map((button) => (
            <button key={button.label} type="button" disabled={busy}
              onClick={() => void onAction(button.action, message.id)}>
              {button.label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

/** Keeps what was typed until it is sent; a new question starts an empty one. */
function TextReply({ prompt, busy, onAction }: { prompt: ChatMessage; busy: boolean; onAction: Send }) {
  const [draft, setDraft] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const action = prompt.expectsText && textAction(prompt.expectsText, draft);
    if (action && await onAction(action, prompt.id)) setDraft('');
  };
  const code = prompt.expectsText?.type === 'verify-claim';
  return (
    <form className="composer" onSubmit={submit}>
      <input value={draft} onChange={(event) => setDraft(event.target.value)}
        aria-label={code ? 'Código' : 'Tu respuesta'} placeholder={code ? 'Escribe el código…' : 'Escribe aquí…'}
        inputMode={code ? 'numeric' : 'text'} autoComplete="off" maxLength={500} />
      <button type="submit" disabled={busy || draft.trim() === ''}>Enviar</button>
    </form>
  );
}

export function Chat({ messages, busy, onAction }: {
  messages: ChatMessage[]; busy: boolean; onAction: Send;
}) {
  const log = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;
  // The log is laid out bottom up, so zero is the newest message, even while the phone is hidden.
  useEffect(() => {
    if (log.current) log.current.scrollTop = 0;
  }, [lastId]);
  const prompt = openTextPrompt(messages);
  return (
    <>
      <div className="log" ref={log} role="log" tabIndex={0} aria-label="Conversación con Belo">
        {messages.length === 0 ? <p className="log-empty">Sin mensajes todavía.</p> : (
          <ol>
            {messages.map((message) => (
              <Message key={message.id} message={message} busy={busy} onAction={onAction} />
            ))}
          </ol>
        )}
      </div>
      {prompt && <TextReply key={prompt.id} prompt={prompt} busy={busy} onAction={onAction} />}
    </>
  );
}
