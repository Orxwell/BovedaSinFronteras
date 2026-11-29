'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { JEV_LABEL } from '../domain/copy.ts';
import type { ActionBody, ChatMessage, User, UserId } from '../domain/types.ts';
import { CardView } from './Cards.tsx';
import { currentFrom, needsEvenWeight, openTextPrompt, textAction } from './chat-logic.ts';
import { VoiceInput } from './VoiceInput.tsx';

type Send = (body: ActionBody, messageId?: string) => Promise<boolean>;
const MAX_CHARS = 500;

function Message({ message, current, past, users, busy, onAction }: {
  message: ChatMessage; current: boolean; past: boolean; users: Record<UserId, User>; busy: boolean; onAction: Send;
}) {
  return (
    <li className="message" data-from={message.from} data-current={current || undefined} data-past={past || undefined}>
      <p className="bubble">{message.text}</p>
      {message.card && <CardView card={message.card} users={users} />}
      {message.jevLabel && <p className="jev-label">{JEV_LABEL}</p>}
      {!message.answered && message.buttons.length > 0 && (
        <div className="actions" data-even={needsEvenWeight(message.buttons) || undefined}>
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
      {/* Not for the code: spoken digits fail more, and codes should not be read aloud. */}
      {prompt.expectsText?.type === 'pause-text' && <VoiceInput onText={(text) => setDraft(text.slice(0, MAX_CHARS))} />}
      <div className="composer-row">
        <input value={draft} onChange={(event) => setDraft(event.target.value)}
          aria-label={code ? 'Código' : 'Tu respuesta'} placeholder={code ? 'Escribe el código…' : 'Escribe aquí…'}
          inputMode={code ? 'numeric' : 'text'} autoComplete="off" maxLength={MAX_CHARS} />
        <button type="submit" disabled={busy || draft.trim() === ''}>Enviar</button>
      </div>
    </form>
  );
}

/** `focusFrom`: messages before it belong to earlier moments and are shown faded. */
export function Chat({ messages, users, busy, onAction, focusFrom = 0 }: {
  messages: ChatMessage[]; users: Record<UserId, User>; busy: boolean; onAction: Send; focusFrom?: number;
}) {
  const log = useRef<HTMLDivElement>(null);
  const lastId = messages.at(-1)?.id;
  // The log is laid out bottom up, so zero is the newest message, even while the phone is hidden.
  useEffect(() => {
    if (log.current) log.current.scrollTop = 0;
  }, [lastId]);
  const prompt = openTextPrompt(messages);
  const current = currentFrom(messages);
  return (
    <>
      <div className="log" ref={log} role="log" tabIndex={0} aria-label="Conversación con Belo">
        {messages.length === 0 ? <p className="log-empty">Sin mensajes todavía.</p> : (
          <ol>
            {messages.map((message, index) => (
              <Message key={message.id} message={message} current={index >= current} past={index < focusFrom} users={users}
                busy={busy} onAction={onAction} />
            ))}
          </ol>
        )}
      </div>
      {prompt && <TextReply key={prompt.id} prompt={prompt} busy={busy} onAction={onAction} />}
    </>
  );
}
