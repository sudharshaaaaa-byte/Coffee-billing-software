import { useMemo, useRef, useState } from 'react';
import { Banknote, Smartphone, CreditCard, AlertCircle } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import { Field, Input } from '../ui/Field.jsx';
import { formatINR } from '../../lib/format.js';

const METHODS = [
  { id: 'Cash', icon: Banknote, hint: 'Collect cash at the counter' },
  { id: 'UPI', icon: Smartphone, hint: 'Customer pays by UPI' },
  { id: 'Card', icon: CreditCard, hint: 'Card machine payment' },
];

// Suggest exact amount plus the next round notes above the total.
function quickAmounts(total) {
  const set = new Set([total]);
  for (const step of [50, 100, 500, 2000]) {
    const up = Math.ceil(total / step) * step;
    if (up > total) set.add(up);
  }
  return [...set].slice(0, 4);
}

export default function CheckoutModal({ open, bill, onClose, onConfirm }) {
  const [method, setMethod] = useState('Cash');
  const [received, setReceived] = useState('');
  const [reference, setReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const inFlight = useRef(false); // synchronous lock: state updates are too late for same-tick double submits
  const [error, setError] = useState(null);
  // One key per checkout attempt: resubmitting (double click, retry) can't create a second order.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const cash = Number(received);
  const change = method === 'Cash' && received !== '' && cash >= bill.total ? Math.round((cash - bill.total) * 100) / 100 : null;
  const cashShort = method === 'Cash' && (received === '' || !Number.isFinite(cash) || cash < bill.total);
  const quick = useMemo(() => quickAmounts(bill.total), [bill.total]);

  const submit = async (e) => {
    e.preventDefault();
    if (inFlight.current || cashShort) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({ idempotencyKey, payment: { method, amountReceived: method === 'Cash' ? cash : bill.total, reference } });
    } catch (err) {
      setError(err.message || 'Could not record the payment');
      setSubmitting(false);
      inFlight.current = false;
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title="Checkout"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>Back to cart</Button>
          <Button type="submit" form="checkout-form" disabled={submitting || cashShort} className="min-w-44">
            {submitting ? 'Recording payment…' : `Record payment · ${formatINR(bill.total)}`}
          </Button>
        </>
      }
    >
      <form id="checkout-form" onSubmit={submit} className="space-y-5">
        <div className="rounded-xl bg-cream-100 px-4 py-3.5">
          <div className="flex items-baseline justify-between">
            <span className="text-sm text-roast-500">Amount payable</span>
            <span className="text-2xl font-bold tabular-nums">{formatINR(bill.total)}</span>
          </div>
          <p className="mt-1 text-xs text-roast-400">
            {bill.itemCount} item{bill.itemCount === 1 ? '' : 's'} · Subtotal {formatINR(bill.subtotal)}
            {bill.discount > 0 && ` · Discount ${formatINR(bill.discount)}`} · GST {formatINR(bill.taxAmount)}
          </p>
        </div>

        <fieldset>
          <legend className="mb-2 text-xs font-medium text-roast-700">Payment method</legend>
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setMethod(id)}
                aria-pressed={method === id}
                className={`flex flex-col items-center gap-1.5 rounded-xl border px-2 py-3.5 text-sm font-medium transition ${
                  method === id ? 'border-brand-500 bg-brand-50 text-brand-700 ring-2 ring-brand-100' : 'border-cream-300 text-roast-500 hover:border-cream-300 hover:bg-cream-50'
                }`}
              >
                <Icon size={20} />
                {id}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-roast-400">{METHODS.find((m) => m.id === method).hint}. No payment is processed by this app.</p>
        </fieldset>

        {method === 'Cash' ? (
          <div className="space-y-2">
            <Field label="Cash received (₹)">
              <Input type="number" min="0" step="0.01" inputMode="decimal" value={received} onChange={(e) => setReceived(e.target.value)} placeholder={bill.total.toFixed(2)} autoFocus />
            </Field>
            <div className="flex flex-wrap gap-2">
              {quick.map((a) => (
                <button key={a} type="button" onClick={() => setReceived(String(a))} className="rounded-lg border border-cream-300 px-3 py-1.5 text-xs font-medium text-roast-700 hover:bg-cream-100">
                  {a === bill.total ? 'Exact' : formatINR(a).replace('.00', '')}
                </button>
              ))}
            </div>
            <div className="flex justify-between rounded-lg border border-cream-200 px-3 py-2.5 text-sm">
              <span className="text-roast-500">Change to return</span>
              <span className="font-semibold tabular-nums">{change !== null ? formatINR(change) : '—'}</span>
            </div>
            {received !== '' && cashShort && <p className="text-xs text-red-600">Cash received is less than the amount payable.</p>}
          </div>
        ) : (
          <Field label={`${method} transaction reference (optional)`} hint="For your records, e.g. the UTR or approval code">
            <Input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={40} />
          </Field>
        )}

        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
