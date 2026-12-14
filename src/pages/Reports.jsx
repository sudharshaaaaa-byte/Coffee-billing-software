import { useMemo, useState } from 'react';
import { IndianRupee, CheckCircle2, TrendingUp, CalendarRange } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import { Input } from '../components/ui/Field.jsx';
import { RevenueBarChart, TopProductsChart, PaymentDonut } from '../components/charts.jsx';
import { SAMPLE_ORDERS } from '../data/sample.js';
import { formatINR, formatDateTime, startOfDay } from '../lib/format.js';
import { summarize, topProducts, paymentBreakdown, seriesBetween, filterByRange, countsTowardRevenue } from '../lib/stats.js';

const RANGES = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'custom', label: 'Custom' },
];

function resolveRange(id, custom) {
  const today = startOfDay();
  const endOfToday = new Date(today.getTime() + 864e5 - 1);
  const daysAgo = (n) => new Date(today.getTime() - n * 864e5);
  switch (id) {
    case 'today': return { from: today, to: endOfToday };
    case 'yesterday': return { from: daysAgo(1), to: new Date(today.getTime() - 1) };
    case '7d': return { from: daysAgo(6), to: endOfToday };
    case 'custom': {
      if (!custom.from || !custom.to) return null;
      const from = startOfDay(new Date(custom.from + 'T00:00'));
      const to = new Date(startOfDay(new Date(custom.to + 'T00:00')).getTime() + 864e5 - 1);
      if (from > to) return null;
      return { from, to };
    }
    default: return { from: daysAgo(29), to: endOfToday };
  }
}

export default function Reports() {
  const [rangeId, setRangeId] = useState('7d');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const data = useMemo(() => {
    const range = resolveRange(rangeId, custom);
    if (!range) return null;
    const orders = filterByRange(SAMPLE_ORDERS, range.from, range.to);
    return {
      orders,
      summary: summarize(orders),
      top: topProducts(orders, 6),
      payments: paymentBreakdown(orders),
      series: seriesBetween(orders, range.from, range.to),
      cancelled: orders.filter((o) => !countsTowardRevenue(o)).length,
    };
  }, [rangeId, custom]);

  return (
    <div className="space-y-5 p-4 lg:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex gap-1 overflow-x-auto rounded-lg border border-cream-300 bg-white p-1">
          {RANGES.map((r) => (
            <button key={r.id} onClick={() => setRangeId(r.id)} className={`shrink-0 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap ${rangeId === r.id ? 'bg-roast-700 text-white' : 'text-roast-500 hover:text-roast-900'}`}>
              {r.label}
            </button>
          ))}
        </div>
        {rangeId === 'custom' && (
          <div className="flex items-center gap-2">
            <Input type="date" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From date" className="w-40" />
            <span className="text-sm text-roast-400">to</span>
            <Input type="date" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} aria-label="To date" className="w-40" />
          </div>
        )}
      </div>

      {!data ? (
        <Card><p className="flex items-center gap-2 text-sm text-roast-500"><CalendarRange size={16} /> Choose a valid start and end date.</p></Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatCard label="Total revenue" value={formatINR(data.summary.revenue)} hint={`${data.cancelled} cancelled excluded`} icon={IndianRupee} />
            <StatCard label="Completed orders" value={data.summary.completed} hint={`${data.summary.orders} billed in total`} icon={CheckCircle2} />
            <StatCard label="Avg. order value" value={formatINR(data.summary.avgOrderValue)} icon={TrendingUp} />
            <StatCard label="Best seller" value={data.top[0]?.name ?? '—'} hint={data.top[0] ? `${formatINR(data.top[0].revenue)} revenue` : 'No sales'} />
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <Card title="Sales by day" className="lg:col-span-2"><RevenueBarChart data={data.series} /></Card>
            <Card title="Payment methods"><PaymentDonut data={data.payments} /></Card>
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <Card title="Top products by revenue" className="lg:col-span-2"><TopProductsChart data={data.top} /></Card>
            <Card title="Sales history" className="lg:col-span-3" bodyClassName="p-0">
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
                    {data.orders.map((o) => (
                      <tr key={o._id} className="border-b border-cream-100 last:border-0">
                        <td className="px-4 py-2.5 font-medium whitespace-nowrap">{o.orderNumber}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-roast-500">{formatDateTime(o.createdAt)}</td>
                        <td className="px-3 py-2.5 text-roast-500">{o.paymentMethod}</td>
                        <td className="px-3 py-2.5"><Badge>{o.orderStatus}</Badge></td>
                        <td className={`px-4 py-2.5 text-right font-medium whitespace-nowrap tabular-nums ${o.orderStatus === 'Cancelled' ? 'text-roast-400 line-through' : ''}`}>{formatINR(o.total)}</td>
                      </tr>
                    ))}
                    {data.orders.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-roast-400">No sales in this period.</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
