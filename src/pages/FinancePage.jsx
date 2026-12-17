import { useEffect, useState } from 'react';
import CollapsibleSection from '../components/CollapsibleSection';
import { getFinanceLedger } from '../api';

const PAGE_SIZE = 50;

function formatCurrency(value, currency) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-KE', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
}

function FinancePage() {
  const [ledger, setLedger] = useState(null);
  const [filters, setFilters] = useState({ from: '', to: '', direction: '' });
  const [page, setPage] = useState(0);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    getFinanceLedger({ ...filters, page, size: PAGE_SIZE })
      .then((response) => {
        const result = response.data;
        if (
          !result ||
          !result.summary ||
          !Array.isArray(result.transactions) ||
          typeof result.summary.currency !== 'string' ||
          !result.summary.currency ||
          !Number.isFinite(result.summary.moneyIn) ||
          !Number.isFinite(result.summary.moneyOut) ||
          !Number.isFinite(result.summary.netCashFlow) ||
          !Number.isInteger(result.page) ||
          !Number.isInteger(result.size) ||
          result.size <= 0 ||
          !Number.isInteger(result.totalElements) ||
          result.totalElements < 0 ||
          result.transactions.some((transaction) =>
            !transaction ||
            (transaction.direction !== 'IN' && transaction.direction !== 'OUT') ||
            !Number.isFinite(transaction.amount) ||
            !transaction.currency ||
            !transaction.occurredAt
          )
        ) {
          throw new Error('The finance ledger response does not match the required API contract.');
        }
        if (active) setLedger(result);
      })
      .catch((err) => {
        if (!active) return;
        const message = err.response?.data?.message || err.message;
        setError(
          err.response?.status === 404
            ? 'The finance ledger API is not available yet. The backend must implement GET /api/finance/ledger.'
            : message || 'Could not load the finance ledger.'
        );
        setLedger(null);
      })
      .finally(() => active && setLoading(false));

    return () => { active = false; };
  }, [filters, page, refreshKey]);

  const summary = ledger?.summary;
  const totalPages = ledger
    ? Math.max(1, Math.ceil(ledger.totalElements / ledger.size))
    : 1;
  const firstItem = ledger?.totalElements
    ? page * ledger.size + 1
    : 0;
  const lastItem = ledger
    ? Math.min((page + 1) * ledger.size, ledger.totalElements)
    : 0;

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(0);
  };

  return (
    <div className="page-card">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Operations</p>
          <h2>Finance</h2>
        </div>
        <button type="button" onClick={() => setRefreshKey((current) => current + 1)} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>

      <CollapsibleSection
        title="Cash flow"
        subtitle="Confirmed money received and completed payments made"
      >
        <div className="toolbar" style={{ flexWrap: 'wrap', marginBottom: '1rem' }}>
          <label>
            From
            <input
              type="date"
              value={filters.from}
              onChange={(event) => updateFilter('from', event.target.value)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              value={filters.to}
              onChange={(event) => updateFilter('to', event.target.value)}
            />
          </label>
          <label>
            Flow
            <select
              value={filters.direction}
              onChange={(event) => updateFilter('direction', event.target.value)}
            >
              <option value="">All flows</option>
              <option value="IN">Money in</option>
              <option value="OUT">Money out</option>
            </select>
          </label>
        </div>

        {loading && <p role="status">Loading finance ledger…</p>}
        {!loading && error && (
          <div className="info-card" role="alert">
            <h3>Finance ledger unavailable</h3>
            <p>{error}</p>
            <button type="button" onClick={() => setRefreshKey((current) => current + 1)}>
              Try again
            </button>
          </div>
        )}

        {!loading && !error && summary && (
          <>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '1rem',
                marginBottom: '1.5rem',
              }}
            >
              <div className="info-card">
                <h3>Money in</h3>
                <p style={{ fontSize: '1.5rem', fontWeight: 700, color: '#1e7e34' }}>
                  {formatCurrency(summary.moneyIn, summary.currency)}
                </p>
              </div>
              <div className="info-card">
                <h3>Money out</h3>
                <p style={{ fontSize: '1.5rem', fontWeight: 700, color: '#b3261e' }}>
                  {formatCurrency(summary.moneyOut, summary.currency)}
                </p>
              </div>
              <div className="info-card">
                <h3>Net cash flow</h3>
                <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>
                  {formatCurrency(summary.netCashFlow, summary.currency)}
                </p>
              </div>
            </div>

            <div className="info-card">
              <div className="section-heading">
                <div>
                  <h3>Transactions</h3>
                  <p className="muted">
                    Showing {firstItem}–{lastItem} of {ledger.totalElements}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button
                    type="button"
                    className="secondary"
                    disabled={page === 0 || loading}
                    onClick={() => setPage((current) => Math.max(0, current - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    disabled={page + 1 >= totalPages || loading}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>

              {ledger.transactions.length === 0 ? (
                <p>No completed financial transactions match these filters.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ minWidth: 850 }}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Flow</th>
                        <th>Category</th>
                        <th>Description</th>
                        <th>Person / business</th>
                        <th>Method / reference</th>
                        <th style={{ textAlign: 'right' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ledger.transactions.map((transaction) => {
                        const incoming = transaction.direction === 'IN';
                        return (
                          <tr key={transaction.id}>
                            <td>{formatDate(transaction.occurredAt)}</td>
                            <td style={{ color: incoming ? '#1e7e34' : '#b3261e', fontWeight: 600 }}>
                              {incoming ? 'Money in' : 'Money out'}
                            </td>
                            <td>{transaction.category}</td>
                            <td>{transaction.description}</td>
                            <td>{transaction.counterparty || '—'}</td>
                            <td>
                              {transaction.method || '—'}
                              {transaction.reference && <div className="muted">{transaction.reference}</div>}
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap', fontWeight: 600 }}>
                              {incoming ? '+' : '−'}{formatCurrency(transaction.amount, transaction.currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </CollapsibleSection>
    </div>
  );
}

export default FinancePage;
