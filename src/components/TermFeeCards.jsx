import { useMemo } from 'react';

const money = (value) =>
  new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    maximumFractionDigits: 0,
  }).format(Number(value ?? 0));

const LABEL = { paid: 'Paid', part: 'Partly paid', unpaid: 'Unpaid', over: 'Overpaid' };

const percentPaid = (paid, due) =>
  due > 0 ? Math.max(0, Math.min(100, Math.round((paid / due) * 100))) : 0;

export default function TermFeeCards({ funds = [], onPay }) {
  const terms = useMemo(() => {
    const grouped = new Map();

    funds.forEach((fund) => {
      const name = fund.termName ?? 'No term';
      const year = fund.termYear;
      const key = `${year ?? ''}|${name}`;

      if (!grouped.has(key)) grouped.set(key, { key, name, year, items: [] });
      grouped.get(key).items.push(fund);
    });

    return [...grouped.values()]
      .map((term) => {
        const due = term.items.reduce((sum, fund) => sum + Number(fund.amountDue ?? 0), 0);
        const paid = term.items.reduce((sum, fund) => sum + Number(fund.amountPaid ?? 0), 0);
        const balance = due - paid;
        const status =
          paid > due ? 'over' : due > 0 && balance <= 0 ? 'paid' : paid > 0 ? 'part' : 'unpaid';

        return { ...term, due, paid, balance, status };
      })
      .sort(
        (a, b) =>
          String(a.year ?? '').localeCompare(String(b.year ?? '')) || a.name.localeCompare(b.name)
      );
  }, [funds]);

  if (terms.length === 0) {
    return (
      <div className="info-card">
        <p>No fee records yet for this student.</p>
      </div>
    );
  }

  return (
    <div className="term-fee-cards">
      {terms.map((term) => (
        <article key={term.key} className="term-card">
          <div className="term-head">
            <h4>{term.name}{term.year != null ? ` ${term.year}` : ''}</h4>
            <span className={`term-badge ${term.status}`}>{LABEL[term.status]}</span>
          </div>

          <p className="term-dates">
            {money(term.paid)} paid of {money(term.due)}
            {term.balance > 0 && <> · <strong>{money(term.balance)} to pay</strong></>}
            {term.balance < 0 && <> · {money(-term.balance)} overpaid</>}
          </p>
          <div
            className="term-bar"
            role="progressbar"
            aria-label={`${term.name} fees paid`}
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={percentPaid(term.paid, term.due)}
          >
            <div
              className={`term-fill ${term.status}`}
              style={{ width: `${percentPaid(term.paid, term.due)}%` }}
            />
          </div>

          <div className="fee-lines">
            {term.items.map((fund, index) => (
              <div key={fund.fundsId ?? `${fund.fundsType}-${index}`} className="fee-line">
                <span>{fund.fundsType}</span>
                <span>{money(fund.amountPaid)} / {money(fund.amountDue)}</span>
              </div>
            ))}
          </div>

          {onPay && term.balance > 0 && (
            <div className="term-foot">
              <button type="button" onClick={() => onPay(term.items, term.balance)}>
                Pay {money(term.balance)}
              </button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
