import type { ReactNode } from 'react';
import { formatMoney } from '../domain/money.ts';
import type { Currency } from '../domain/money.ts';
import type { ActionBody, UiLevel, User } from '../domain/types.ts';

const LEVELS: { id: UiLevel; label: string }[] = [
  { id: 'simple', label: 'Sencillo' },
  { id: 'compact', label: 'Compacto' },
];

function Balance({ user }: { user: User }) {
  const home = user.homeCurrency;
  const other: Currency = home === 'COP' ? 'USDC' : 'COP';
  // The unit goes in <small>, so the USDC suffix is dropped here.
  const money = (currency: Currency) => formatMoney({ currency, minor: user.balances[currency] }).replace(' USDC', '');
  return (
    <div className="balance">
      <span className="label">Tu saldo</span>
      <p className="amount">{money(home)}<small>{home}</small></p>
      {user.balances[other] > 0 && <p className="amount-other">{money(other)}<small>{other}</small></p>}
    </div>
  );
}

/**
 * One person's phone: who they are, what they have and their conversation. While they decide about
 * a payment the balance takes one line, so the question has room.
 */
export function Phone({ user, busy, deciding, onAction, children }: {
  user: User; busy: boolean; deciding: boolean; onAction: (body: ActionBody) => void; children: ReactNode;
}) {
  // Until the person chooses, the simple level is the safe default.
  const level = user.level ?? 'simple';
  return (
    <section className="phone" data-level={level} aria-label={`Teléfono de ${user.name}`}>
      <header className="phone-head">
        <div className="who">
          <h2><span className="avatar" aria-hidden="true">{user.name.slice(0, 2).toUpperCase()}</span>{user.name}</h2>
          {/* Only with an account: before that, choosing a level answers the sign-up question. */}
          {user.registered && (
            <div className="levels" role="group" aria-label={`Nivel de ${user.name}`}>
              {LEVELS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={level === id} disabled={busy}
                  onClick={() => { if (level !== id) onAction({ type: 'set-level', userId: user.id, level: id }); }}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        {!user.registered ? <p className="balance-empty">Aún sin cuenta</p> : (
          <div className="balance-card" data-mini={deciding || undefined}>
            <Balance user={user} />
            {!deciding && (
              <button type="button" className="wallet" disabled={busy}
                onClick={() => onAction({ type: 'show-jars', userId: user.id })}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2"
                  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M17 7V5a1 1 0 0 0-1-1H6a2 2 0 0 0-2 2v1" />
                  <rect x="4" y="7" width="16" height="13" rx="2" />
                  <path d="M16 13.5h.01" />
                </svg>
                Mi plata
              </button>
            )}
          </div>
        )}
      </header>
      {children}
    </section>
  );
}
