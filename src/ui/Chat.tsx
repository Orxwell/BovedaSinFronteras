'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { JEV_LABEL } from '../domain/copy.ts';
import type { ActionBody, ChatMessage, User, UserId } from '../domain/types.ts';
import { CardView } from './Cards.tsx';
import { currentFrom, needsEvenWeight, openTextPrompt, textAction } from './chat-logic.ts';
import { VoiceInput } from './VoiceInput.tsx';

type Send = (body: ActionBody, messageId?: string) => Promise<boolean>;
/** What the guide points at in this chat: a button label, the text box, and an example to offer. */
export type ChatGuide = { label: string | null; input: boolean; example: string | null };
const NO_GUIDE: ChatGuide = { label: null, input: false, example: null };
const MAX_CHARS = 500;

function Message({ message, current, past, highlight, users, busy, onAction }: {
  message: ChatMessage; current: boolean; past: boolean; highlight: string | null;
  users: Record<UserId, User>; busy: boolean; onAction: Send;
}) {
  return (
    <li className="message" data-from={message.from} data-current={current || undefined} data-past={past || undefined}>
      <p className="bubble">{message.text}</p>
      {message.card && <CardView card={message.card} users={users} />}
      {message.jevLabel && <p className="jev-label">{JEV_LABEL}</p>}
      {!message.answered && message.buttons.length > 0 && (
        <div className="actions" data-even={needsEvenWeight(message.buttons) || undefined}>
          {message.buttons.map((button) => (
            <button key={button.label} type="button" disabled={busy} data-guide={button.label === highlight || undefined}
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
function TextReply({ prompt, busy, onAction, guide }: {
  prompt: ChatMessage; busy: boolean; onAction: Send; guide: ChatGuide;
}) {
  const [draft, setDraft] = useState('');
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const action = prompt.expectsText && textAction(prompt.expectsText, draft);
    if (action && await onAction(action, prompt.id)) setDraft('');
  };
  const code = prompt.expectsText?.type === 'verify-claim';
  return (
    <form className="composer" onSubmit={submit} data-guide={guide.input || undefined}>
      {guide.input && guide.example && draft === '' && (
        <button type="button" className="example" onClick={() => setDraft(guide.example ?? '')}>
          <b>Usar ejemplo</b><span>«{guide.example}»</span>
        </button>
      )}
      {/* Box, microphone and send share one grid; the voice notes span the row under them. */}
      <div className="composer-row">
        <input value={draft} onChange={(event) => setDraft(event.target.value)}
          aria-label={code ? 'Código' : 'Tu respuesta'} placeholder={code ? '4 dígitos' : 'Escribe aquí…'}
          inputMode={code ? 'numeric' : 'text'} autoComplete="off" maxLength={MAX_CHARS} />
        {/* Not for the code: spoken digits fail more, and codes should not be read aloud. */}
        {prompt.expectsText?.type === 'pause-text' && <VoiceInput onText={(text) => setDraft(text.slice(0, MAX_CHARS))} />}
        <button type="submit" className="send" disabled={busy || draft.trim() === ''}>Enviar</button>
      </div>
    </form>
  );
}

/** `focusFrom`: messages before it belong to earlier moments and are shown faded. */
export function Chat({ messages, users, busy, onAction, focusFrom = 0, guide = NO_GUIDE }: {
  messages: ChatMessage[]; users: Record<UserId, User>; busy: boolean; onAction: Send; focusFrom?: number;
  guide?: ChatGuide;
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
              <Message key={message.id} message={message} current={index >= current} past={index < focusFrom}
                highlight={guide.label} users={users}
                busy={busy} onAction={onAction} />
            ))}
          </ol>
        )}
      </div>
      {prompt && <TextReply key={prompt.id} prompt={prompt} busy={busy} onAction={onAction} guide={guide} />}
    </>
  );
}
