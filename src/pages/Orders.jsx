import { useMemo, useState } from 'react';
import { ClipboardList, Eye, ReceiptText } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { Select, Input } from '../components/ui/Field.jsx';
import Button from '../components/ui/Button.jsx';
import ReceiptModal from '../components/receipt/ReceiptModal.jsx';
import { SAMPLE_ORDERS, ORDER_STATUSES, SAMPLE_SETTINGS } from '../data/sample.js';
import { formatINR, formatDate, formatTime, formatDateTime } from '../lib/format.js';

const toInputDate = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export default function Orders() {
  const [orders, setOrders] = useState(SAMPLE_ORDERS);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [date, setDate] = useState('');
  const [selected, setSelected] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);

  const counts = useMemo(() => {
    const c = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    orders.forEach((o) => c[o.orderStatus]++);
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (status === 'All' || o.orderStatus === status) &&
        (!q || o.orderNumber.toLowerCase().includes(q)) &&
        (!date || toInputDate(o.createdAt) === date),
    );
  }, [orders, query, status, date]);

  const updateStatus = (id, orderStatus) => {
    setOrders((prev) => prev.map((o) => (o._id === id ? { ...o, orderStatus } : o)));
    setSelected((s) => (s && s._id === id ? { ...s, orderStatus } : s));
  };

  return (
    <div className="space-y-4 p-4 lg:p-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {ORDER_STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(status === s ? 'All' : s)}
            className={`rounded-xl border bg-white px-4 py-3 text-left transition ${status === s ? 'border-brand-500 ring-2 ring-brand-100' : 'border-cream-200 hover:border-cream-300'}`}
          >
            <p className="text-xs text-roast-400">{s}</p>
            <p className="text-xl font-semibold tabular-nums">{counts[s]}</p>
          </button>
        ))}
      </div>

      <Card bodyClassName="p-0">
        <div className="flex flex-col gap-2 border-b border-cream-200 p-4 sm:flex-row sm:items-center">
          <SearchInput value={query} onChange={setQuery} placeholder="Search by order number…" className="sm:max-w-xs sm:flex-1" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-44" aria-label="Filter by status">
            <option value="All">All statuses</option>
            {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="sm:w-44" aria-label="Filter by date" />
          {(query || status !== 'All' || date) && (
            <button onClick={() => { setQuery(''); setStatus('All'); setDate(''); }} className="text-sm font-medium text-brand-700 hover:underline sm:ml-auto">
              Clear filters
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No orders match" message="Adjust the filters to see more orders." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-roast-400">
                <tr className="border-b border-cream-200">
                  <th className="px-4 py-2.5 font-medium">Order</th>
                  <th className="px-3 py-2.5 font-medium">Date</th>
                  <th className="hidden px-3 py-2.5 font-medium md:table-cell">Items</th>
                  <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Payment</th>
                  <th className="px-3 py-2.5 text-right font-medium">Total</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 100).map((o) => (
                  <tr key={o._id} className="border-b border-cream-100 last:border-0 hover:bg-cream-50">
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{o.orderNumber}</td>
                    <td className="px-3 py-3 whitespace-nowrap text-roast-500">
                      {formatDate(o.createdAt)}
                      <span className="block text-xs text-roast-400">{formatTime(o.createdAt)}</span>
                    </td>
                    <td className="hidden max-w-56 px-3 py-3 text-roast-500 md:table-cell">
                      <span className="line-clamp-2">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</span>
                    </td>
                    <td className="hidden px-3 py-3 text-roast-500 sm:table-cell">{o.paymentMethod}</td>
                    <td className="px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums">{formatINR(o.total)}</td>
                    <td className="px-3 py-3">
                      {o.orderStatus === 'Cancelled' || o.orderStatus === 'Completed' ? (
                        <Badge>{o.orderStatus}</Badge>
                      ) : (
                      <select
                        value={o.orderStatus}
                        onChange={(e) => updateStatus(o._id, e.target.value)}
                        className="h-8 rounded-md border border-cream-300 bg-white px-2 text-xs font-medium text-roast-700"
                        aria-label={`Status of ${o.orderNumber}`}
                      >
                        {ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
                      </select>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setSelected(o)} className="rounded-md p-1.5 text-roast-400 hover:bg-cream-100 hover:text-roast-900" aria-label={`View ${o.orderNumber}`}>
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="border-t border-cream-200 px-4 py-2.5 text-xs text-roast-400">
              Showing {Math.min(filtered.length, 100)} of {filtered.length} orders
            </p>
          </div>
        )}
      </Card>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Order ${selected.orderNumber}` : ''}
        footer={selected && <Button variant="secondary" icon={ReceiptText} onClick={() => { setReceiptOrder(selected); setSelected(null); }}>View receipt</Button>}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div><p className="text-xs text-roast-400">Date</p><p className="font-medium">{formatDateTime(selected.createdAt)}</p></div>
              <div><p className="text-xs text-roast-400">Cashier</p><p className="font-medium">{selected.createdBy}</p></div>
              <div><p className="text-xs text-roast-400">Payment</p><p className="font-medium">{selected.paymentMethod} · <Badge>{selected.paymentStatus}</Badge></p></div>
              <div><p className="text-xs text-roast-400">Status</p><Badge>{selected.orderStatus}</Badge></div>
            </div>
            <table className="w-full">
              <thead className="text-left text-xs text-roast-400">
                <tr className="border-b border-cream-200"><th className="py-2 font-medium">Item</th><th className="py-2 text-center font-medium">Qty</th><th className="py-2 text-right font-medium">Price</th><th className="py-2 text-right font-medium">Total</th></tr>
              </thead>
              <tbody>
                {selected.items.map((i) => (
                  <tr key={i.productId} className="border-b border-cream-100">
                    <td className="py-2">{i.name}</td>
                    <td className="py-2 text-center tabular-nums">{i.quantity}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(i.unitPrice)}</td>
                    <td className="py-2 text-right tabular-nums">{formatINR(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="ml-auto max-w-56 space-y-1 text-roast-500">
              <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{formatINR(selected.subtotal)}</span></div>
              <div className="flex justify-between"><span>Discount</span><span className="tabular-nums">− {formatINR(selected.discount)}</span></div>
              <div className="flex justify-between"><span>GST ({selected.taxPercentage}%)</span><span className="tabular-nums">{formatINR(selected.taxAmount)}</span></div>
              <div className="flex justify-between border-t border-cream-200 pt-1.5 font-semibold text-roast-900"><span>Total</span><span className="tabular-nums">{formatINR(selected.total)}</span></div>
            </div>
          </div>
        )}
      </Modal>
      <ReceiptModal order={receiptOrder} settings={SAMPLE_SETTINGS} onClose={() => setReceiptOrder(null)} />
    </div>
  );
}
