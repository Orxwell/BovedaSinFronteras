import { formatMoney } from '../domain/money.ts';

export default function Page() {
  return (
    <main>
      <h1>Plata sin fronteras</h1>
      <p>{formatMoney({ currency: 'COP', minor: 800000 })}</p>
    </main>
  );
}
