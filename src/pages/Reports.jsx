import { useState } from 'react';
import { IndianRupee, CheckCircle2, TrendingUp, CalendarRange, Award } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { Loading, ErrorState } from '../components/ui/States.jsx';
import { Input } from '../components/ui/Field.jsx';
import { RevenueBarChart, TopProductsChart, PaymentDonut } from '../components/charts.jsx';
import { useApi } from '../hooks/useApi.js';
import { qs } from '../lib/api.js';
import { formatINR, formatDateTime, dayLabel } from '../lib/format.js';

const RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'custom', label: 'Custom' },
];

export default function Reports() {
  const [range, setRange] = useState('7d');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const customReady = custom.from && custom.to && custom.from <= custom.to;
  const path = range !== 'custom' ? `/reports/sales${qs({ range })}` : customReady ? `/reports/sales${qs({ range, ...custom })}` : null;
  const { data, loading, error, reload } = useApi(path);

  return (
    <div className="space-y-5 p-4 lg:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex gap-1 overflow-x-auto rounded-lg border border-cream-300 bg-white p-1">
          {RANGES.map((r) => (
            <button key={r.id} onClick={() => setRange(r.id)} className={`shrink-0 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap ${range === r.id ? 'bg-roast-700 text-white' : 'text-roast-500 hover:text-roast-900'}`}>
              {r.label}
            </button>
          ))}
        </div>
        {range === 'custom' && (
          <div className="flex items-center gap-2">
            <Input type="date" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From date" className="w-40" />
            <span className="text-sm text-roast-400">to</span>
            <Input type="date" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} aria-label="To date" className="w-40" />
          </div>
        )}
        {data && path && <p className="text-xs text-roast-400 sm:ml-auto">{data.range.from === data.range.to ? dayLabel(data.range.from) : `${dayLabel(data.range.from)} – ${dayLabel(data.range.to)}`} · shop time</p>}
      </div>

      {!path ? (
        <Card><p className="flex items-center gap-2 text-sm text-roast-500"><CalendarRange size={16} /> {custom.from && custom.to ? 'The start date must be on or before the end date.' : 'Choose a start and end date.'}</p></Card>
      ) : error ? (
        <Card><ErrorState error={error} onRetry={reload} /></Card>
      ) : !data ? (
        <Loading label="Building report…" />
      ) : (
        <div className={`space-y-5 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatCard label="Total revenue" value={formatINR(data.summary.revenue)} hint={`GST ${formatINR(data.summary.taxCollected)} · ${data.summary.cancelled} cancelled excluded`} icon={IndianRupee} />
            <StatCard label="Completed orders" value={data.summary.completed} hint={`${data.summary.orders} billed in total`} icon={CheckCircle2} />
            <StatCard label="Avg. order value" value={formatINR(data.summary.avgOrderValue)} hint={data.summary.discountsGiven ? `${formatINR(data.summary.discountsGiven)} discounts given` : 'No discounts given'} icon={TrendingUp} />
            <StatCard label="Best seller" value={data.topProducts[0]?.name ?? '—'} hint={data.topProducts[0] ? `${formatINR(data.topProducts[0].revenue)} · ${data.topProducts[0].quantity} sold` : 'No sales'} icon={Award} />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card title="Sales by day" className="lg:col-span-2">
              <RevenueBarChart data={data.dailySales.map((d) => ({ ...d, label: dayLabel(d.date) }))} />
            </Card>
            <Card title="Payment methods">
              {data.summary.orders ? <PaymentDonut data={data.payments} /> : <EmptyState icon={IndianRupee} title="No payments in this period" />}
            </Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <Card title="Top products by revenue" className="lg:col-span-2">
              {data.topProducts.length ? <TopProductsChart data={data.topProducts} /> : <EmptyState icon={Award} title="No sales in this period" />}
            </Card>
            <Card title={`Sales history${data.history.length === 200 ? ' (latest 200)' : ''}`} className="lg:col-span-3" bodyClassName="p-0">
              <div className="max-h-80 overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-white text-left text-xs text-roast-400">
                    <tr className="border-b border-cream-200">
                      <th className="px-4 py-2.5 font-medium">Invoice</th>
                      <th className="px-3 py-2.5 font-medium">Date</th>
                      <th className="px-3 py-2.5 font-medium">Payment</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-4 py-2.5 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.history.map((o) => (
                      <tr key={o._id} className="border-b border-cream-100 last:border-0">
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap">{o.orderNumber}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-roast-500">{formatDateTime(o.createdAt)}</td>
                        <td className="px-3 py-2.5 text-roast-500">{o.paymentMethod}</td>
                        <td className="px-3 py-2.5"><Badge>{o.orderStatus}</Badge></td>
                        <td className={`px-4 py-2.5 text-right font-medium whitespace-nowrap tabular-nums ${o.orderStatus === 'Cancelled' ? 'text-roast-400 line-through' : ''}`}>{formatINR(o.total)}</td>
                      </tr>
                    ))}
                    {data.history.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-roast-400">No sales in this period.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
