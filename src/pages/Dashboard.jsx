import { Link } from 'react-router-dom';
import { IndianRupee, ShoppingBag, Coffee, TrendingUp, ArrowRight, RefreshCw } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { Loading, ErrorState } from '../components/ui/States.jsx';
import { RevenueAreaChart, PaymentDonut } from '../components/charts.jsx';
import { useApi } from '../hooks/useApi.js';
import { formatINR, formatTime, dayLabel } from '../lib/format.js';

export default function Dashboard() {
  const { data, loading, error, reload } = useApi('/reports/dashboard');

  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <Loading label="Loading today's numbers…" />;

  const { today, products, payments, bestSellers, dailySales, recentOrders, openOrders } = data;
  const series = dailySales.map((d) => ({ ...d, label: dayLabel(d.date) }));

  return (
    <div className="space-y-5 p-4 lg:p-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-roast-500">
          {openOrders > 0 ? <><span className="font-semibold text-roast-900">{openOrders}</span> open order{openOrders === 1 ? '' : 's'} in the queue</> : 'No open orders right now'}
        </p>
        <button onClick={reload} disabled={loading} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-roast-500 hover:bg-white hover:text-roast-900 disabled:opacity-50">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Today's revenue" value={formatINR(today.revenue)} hint={today.cancelled ? `${today.cancelled} cancelled, excluded` : 'Excludes cancelled orders'} icon={IndianRupee} />
        <StatCard label="Orders today" value={today.orders} hint={`${today.completed} completed`} icon={ShoppingBag} />
        <StatCard label="Products" value={products.total} hint={`${products.available} available${products.lowStock ? ` · ${products.lowStock} low` : ''}`} icon={Coffee} />
        <StatCard label="Avg. order value" value={formatINR(today.avgOrderValue)} hint="Today" icon={TrendingUp} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Daily sales · last 14 days" className="lg:col-span-2">
          <RevenueAreaChart data={series} />
        </Card>
        <Card title="Payment methods · today">
          {today.orders ? <PaymentDonut data={payments} /> : <EmptyState icon={IndianRupee} title="No payments yet today" />}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          title="Recent transactions"
          className="lg:col-span-2"
          bodyClassName="p-0"
          action={<Link to="/orders" className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">View all <ArrowRight size={13} /></Link>}
        >
          {recentOrders.length === 0 ? (
            <EmptyState icon={ShoppingBag} title="No orders yet" message="Orders appear here as soon as they are billed." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-roast-400">
                  <tr className="border-b border-cream-200">
                    <th className="px-5 py-2.5 font-medium">Invoice</th>
                    <th className="px-3 py-2.5 font-medium">Time</th>
                    <th className="hidden px-3 py-2.5 font-medium sm:table-cell">Items</th>
                    <th className="px-3 py-2.5 font-medium">Payment</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((o) => (
                    <tr key={o._id} className="border-b border-cream-100 last:border-0">
                      <td className="px-5 py-3 font-medium whitespace-nowrap">{o.orderNumber}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-roast-500">{formatTime(o.createdAt)}</td>
                      <td className="hidden max-w-48 truncate px-3 py-3 text-roast-500 sm:table-cell">{o.items.map((i) => i.name).join(', ')}</td>
                      <td className="px-3 py-3 text-roast-500">{o.paymentMethod}</td>
                      <td className="px-3 py-3"><Badge>{o.orderStatus}</Badge></td>
                      <td className="px-5 py-3 text-right font-medium whitespace-nowrap tabular-nums">{formatINR(o.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Best sellers · last 7 days">
          {bestSellers.length === 0 ? (
            <EmptyState icon={Coffee} title="No sales this week yet" />
          ) : (
            <ol className="space-y-3.5">
              {bestSellers.map((p, i) => (
                <li key={p.productId} className="flex items-center gap-3 text-sm">
                  <span className="grid size-7 shrink-0 place-items-center rounded-md bg-cream-100 text-xs font-semibold text-roast-500">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.name}</p>
                    <p className="text-xs text-roast-400">{p.quantity} sold</p>
                  </div>
                  <span className="font-medium tabular-nums">{formatINR(p.revenue)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
