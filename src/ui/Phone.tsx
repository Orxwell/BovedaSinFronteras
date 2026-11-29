import type { ReactNode } from 'react';
import { formatMoney } from '../domain/money.ts';
import type { Currency } from '../domain/money.ts';
import type { User } from '../domain/types.ts';

function Balance({ user }: { user: User }) {
  if (!user.registered) return <p className="balance-empty">Aún sin cuenta</p>;
  const home = user.homeCurrency;
  const other: Currency = home === 'COP' ? 'USD' : 'COP';
  const money = (currency: Currency) => formatMoney({ currency, minor: user.balances[currency] });
  return (
    <div className="balance">
      <span className="label">Tu saldo</span>
      <p className="amount">{money(home)} <small>{home}</small></p>
      {user.balances[other] > 0 && <p className="amount-other">{money(other)} <small>{other}</small></p>}
    </div>
  );
}

/** One person's phone: who they are, what they have and their conversation. */
export function Phone({ user, children }: { user: User; children: ReactNode }) {
  // Until the person chooses, the simple level is the safe default.
  const level = user.level ?? 'simple';
  return (
    <section className="phone" data-level={level} aria-label={`Teléfono de ${user.name}`}>
      <header className="phone-head">
        <h2>{user.name}</h2>
        <Balance user={user} />
      </header>
      {children}
    </section>
  );
}
