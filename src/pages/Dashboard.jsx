import { Link } from 'react-router-dom';
import { IndianRupee, ShoppingBag, Coffee, TrendingUp, ArrowRight } from 'lucide-react';
import Card from '../components/ui/Card.jsx';
import StatCard from '../components/ui/StatCard.jsx';
import Badge from '../components/ui/Badge.jsx';
import { RevenueAreaChart, PaymentDonut } from '../components/charts.jsx';
import { SAMPLE_ORDERS, SAMPLE_PRODUCTS } from '../data/sample.js';
import { formatINR, formatTime, isSameDay } from '../lib/format.js';
import { summarize, topProducts, paymentBreakdown, dailySeries, lastNDays } from '../lib/stats.js';

export default function Dashboard() {
  const today = SAMPLE_ORDERS.filter((o) => isSameDay(o.createdAt, new Date()));
  const s = summarize(today);
  const best = topProducts(lastNDays(SAMPLE_ORDERS, 7), 5);
  const series = dailySeries(SAMPLE_ORDERS, 14);
  const payments = paymentBreakdown(today);
  const recent = SAMPLE_ORDERS.slice(0, 6);

  return (
    <div className="space-y-5 p-4 lg:p-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <StatCard label="Today's revenue" value={formatINR(s.revenue)} hint="Excludes cancelled orders" icon={IndianRupee} />
        <StatCard label="Orders today" value={s.orders} hint={`${s.completed} completed`} icon={ShoppingBag} />
        <StatCard label="Products" value={SAMPLE_PRODUCTS.length} hint={`${SAMPLE_PRODUCTS.filter((p) => p.availability).length} available`} icon={Coffee} />
        <StatCard label="Avg. order value" value={formatINR(s.avgOrderValue)} hint="Today" icon={TrendingUp} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card title="Daily sales · last 14 days" className="lg:col-span-2">
          <RevenueAreaChart data={series} />
        </Card>
        <Card title="Payment methods · today">
          <PaymentDonut data={payments} />
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card
          title="Recent transactions"
          className="lg:col-span-2"
          bodyClassName="p-0"
          action={<Link to="/orders" className="flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline">View all <ArrowRight size={13} /></Link>}
        >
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
                {recent.map((o) => (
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
        </Card>

        <Card title="Best sellers · last 7 days">
          <ol className="space-y-3.5">
            {best.map((p, i) => (
              <li key={p.name} className="flex items-center gap-3 text-sm">
                <span className="grid size-7 shrink-0 place-items-center rounded-md bg-cream-100 text-xs font-semibold text-roast-500">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{p.name}</p>
                  <p className="text-xs text-roast-400">{p.quantity} sold</p>
                </div>
                <span className="font-medium tabular-nums">{formatINR(p.revenue)}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}
