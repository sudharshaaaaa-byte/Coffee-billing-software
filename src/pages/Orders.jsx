import { useState } from 'react';
import { ClipboardList, Eye, ReceiptText, RefreshCw } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import Badge from '../components/ui/Badge.jsx';
import Modal from '../components/ui/Modal.jsx';
import Button from '../components/ui/Button.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Toast from '../components/ui/Toast.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { Loading, ErrorState } from '../components/ui/States.jsx';
import { Select, Input } from '../components/ui/Field.jsx';
import ReceiptModal from '../components/receipt/ReceiptModal.jsx';
import { useApi } from '../hooks/useApi.js';
import { useToast } from '../hooks/useToast.js';
import { useDebounced } from '../hooks/useDebounced.js';
import { useAuth } from '../context/auth.js';
import { useSettings } from '../context/settings.js';
import { api, qs } from '../lib/api.js';
import { formatINR, formatDate, formatTime, formatDateTime } from '../lib/format.js';
import { ORDER_STATUSES, STATUS_TRANSITIONS } from '../../shared/constants.js';

const PAGE = 50;

export default function Orders() {
  const { isAdmin } = useAuth();
  const { settings } = useSettings();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [date, setDate] = useState('');
  const search = useDebounced(query.trim());
  // "Load more" grows the page size; changing any filter starts again from the first page.
  const filterKey = `${status}|${search}|${date}`;
  const [paging, setPaging] = useState({ key: filterKey, limit: PAGE });
  const limit = paging.key === filterKey ? paging.limit : PAGE;
  const setLimit = (fn) => setPaging({ key: filterKey, limit: fn(limit) });
  const { data, loading, error, reload, setData } = useApi(`/orders${qs({ status: status === 'All' ? '' : status, search, date, limit })}`);
  const [selected, setSelected] = useState(null);
  const [receiptOrder, setReceiptOrder] = useState(null);
  const [updating, setUpdating] = useState(null);
  const [confirmCancel, setConfirmCancel] = useState(null);
  const { toast, show } = useToast();

  const applyUpdate = (updated) => {
    setData((d) => {
      const before = d.items.find((o) => o._id === updated._id);
      const counts = { ...d.statusCounts };
      if (before && before.orderStatus !== updated.orderStatus) {
        counts[before.orderStatus] -= 1;
        counts[updated.orderStatus] += 1;
      }
      return { ...d, statusCounts: counts, items: d.items.map((o) => (o._id === updated._id ? updated : o)) };
    });
    setSelected((s) => (s && s._id === updated._id ? updated : s));
  };

  const changeStatus = async (order, next) => {
    if (next === 'Cancelled') return setConfirmCancel(order);
    setUpdating(order._id);
    try {
      applyUpdate(await api(`/orders/${order._id}/status`, { method: 'PATCH', body: { status: next } }));
      show(`${order.orderNumber} marked ${next}`, 'success');
    } catch (e) {
      show(e.message, 'error');
      if (e.status === 409) reload();
    } finally {
      setUpdating(null);
    }
  };

  const doCancel = async () => {
    const order = confirmCancel;
    setUpdating(order._id);
    try {
      applyUpdate(await api(`/orders/${order._id}/status`, { method: 'PATCH', body: { status: 'Cancelled' } }));
      show(`${order.orderNumber} cancelled. Stock returned and payment marked refunded`, 'success');
      setConfirmCancel(null);
    } catch (e) {
      show(e.message, 'error');
    } finally {
      setUpdating(null);
    }
  };

  const options = (o) => [o.orderStatus, ...STATUS_TRANSITIONS[o.orderStatus].filter((s) => s !== 'Cancelled' || isAdmin)];
  const filtersOn = query || status !== 'All' || date;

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
            <p className="text-xl font-semibold tabular-nums">{data?.statusCounts?.[s] ?? '–'}</p>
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
          <div className="flex items-center gap-3 sm:ml-auto">
            {filtersOn && (
              <button onClick={() => { setQuery(''); setStatus('All'); setDate(''); }} className="text-sm font-medium text-brand-700 hover:underline">
                Clear filters
              </button>
            )}
            <button onClick={reload} disabled={loading} className="grid size-10 place-items-center rounded-lg border border-cream-300 text-roast-500 hover:text-roast-900 disabled:opacity-50" aria-label="Refresh orders">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {error && !data ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          <Loading label="Loading orders…" />
        ) : data.items.length === 0 ? (
          <EmptyState icon={ClipboardList} title={filtersOn ? 'No orders match' : 'No orders yet'} message={filtersOn ? 'Adjust the filters to see more orders.' : 'Orders appear here after checkout.'} />
        ) : (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-roast-400">
                <tr className="border-b border-cream-200">
                  <th className="px-4 py-2.5 font-medium">Order</th>
                  <th className="px-3 py-2.5 font-medium">Date</th>
                  <th className="hidden px-3 py-2.5 font-medium md:table-cell">Items</th>
                  <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Payment</th>
                  <th className="px-3 py-2.5 text-right font-medium">Total</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5"><span className="sr-only">View</span></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((o) => (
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
                    <td className={`px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums ${o.orderStatus === 'Cancelled' ? 'text-roast-400 line-through' : ''}`}>{formatINR(o.total)}</td>
                    <td className="px-3 py-3">
                      {options(o).length === 1 ? (
                        <Badge>{o.orderStatus}</Badge>
                      ) : (
                        <select
                          value={o.orderStatus}
                          onChange={(e) => changeStatus(o, e.target.value)}
                          disabled={updating === o._id}
                          className="h-8 rounded-md border border-cream-300 bg-white px-2 text-xs font-medium text-roast-700 disabled:opacity-50"
                          aria-label={`Status of ${o.orderNumber}`}
                        >
                          {options(o).map((s) => <option key={s}>{s}</option>)}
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
            <div className="flex items-center justify-between border-t border-cream-200 px-4 py-2.5 text-xs text-roast-400">
              <span>Showing {data.items.length} of {data.total} orders</span>
              {data.items.length < data.total && (
                <Button variant="secondary" size="sm" onClick={() => setLimit((l) => Math.min(l + PAGE, 200))} disabled={loading || limit >= 200}>
                  {limit >= 200 ? 'Narrow the filters to see older orders' : 'Load more'}
                </Button>
              )}
            </div>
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
              <div><p className="text-xs text-roast-400">Cashier</p><p className="font-medium">{selected.createdBy?.name ?? '—'}</p></div>
              <div><p className="text-xs text-roast-400">Payment</p><p className="font-medium">{selected.paymentMethod} · <Badge>{selected.paymentStatus}</Badge></p></div>
              <div><p className="text-xs text-roast-400">Status · {selected.orderType}</p><Badge>{selected.orderStatus}</Badge></div>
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
            {selected.statusHistory?.length > 0 && (
              <div>
                <p className="mb-1.5 text-xs font-medium text-roast-400">History</p>
                <ol className="space-y-1 text-xs text-roast-500">
                  {selected.statusHistory.map((h, i) => (
                    <li key={i}>{formatDateTime(h.at)} · <span className="font-medium text-roast-700">{h.status}</span>{h.by?.name ? ` by ${h.by.name}` : ''}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!confirmCancel}
        busy={updating === confirmCancel?._id}
        title="Cancel this order?"
        message={confirmCancel ? `${confirmCancel.orderNumber} (${formatINR(confirmCancel.total)}) will be cancelled, its items returned to stock and the payment marked refunded. This cannot be undone.` : ''}
        confirmLabel="Cancel order"
        onCancel={() => setConfirmCancel(null)}
        onConfirm={doCancel}
      />
      <ReceiptModal order={receiptOrder} settings={settings} onClose={() => setReceiptOrder(null)} />
      <Toast toast={toast} />
    </div>
  );
}
