import { formatMoney, FX_USD_COP } from '../domain/money.ts';
import type { Card, User, UserId } from '../domain/types.ts';
import { balanceSummary } from './chat-logic.ts';

function BalanceCard({ user }: { user: User }) {
  const { rows, totalCop } = balanceSummary(user);
  return (
    <div className="card">
      <p className="card-note">Tu plata</p>
      <dl>
        {rows.map(({ label, amount, equivalent }) => (
          <div className="card-row" key={label}>
            <dt>{label}</dt>
            <dd>
              <b>{formatMoney(amount)}</b>
              {equivalent && <span className="card-note">Equivale a {formatMoney(equivalent)}</span>}
            </dd>
          </div>
        ))}
        <div className="card-row">
          <dt>En total, en pesos</dt>
          <dd><b>{formatMoney(totalCop)}</b></dd>
        </div>
      </dl>
      {/* The peso sign is dropped because the sentence already says pesos. */}
      <p className="card-note">Tasa ficticia: {formatMoney({ currency: 'COP', minor: FX_USD_COP }).slice(1)} pesos por dólar.</p>
    </div>
  );
}

/** WhatsApp and SMS do not exist here, and the card says so. */
export function CardView({ card, users }: { card: Card; users: Record<UserId, User> }) {
  if (card.kind === 'jars') return <BalanceCard user={users[card.userId]} />;
  if (card.kind === 'whatsapp-link') {
    return (
      <div className="card">
        <span className="simulated">Simulado</span>
        <p className="card-note">Link para recibir</p>
        {/* Text on purpose: the message's button is what opens the claim. */}
        <p><b>belo.demo/recibir</b></p>
      </div>
    );
  }
  if (card.kind === 'sms-code') {
    return (
      <div className="card">
        <span className="simulated">Simulado</span>
        <p className="card-note">SMS · código</p>
        <p className="code">{card.code}</p>
      </div>
    );
  }
  // The report and savings cards arrive with the pull requests that add those flows.
  return null;
}
