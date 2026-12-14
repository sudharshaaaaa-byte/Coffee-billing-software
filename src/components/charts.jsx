import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { formatINR, formatINRShort } from '../lib/format.js';

const PAYMENT_COLORS = { Cash: '#7d6450', UPI: '#ea6a12', Card: '#e2b48a' };
const axis = { fontSize: 11, fill: '#a08670' };

function MoneyTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-cream-200 bg-white px-3 py-2 text-xs shadow-md">
      <p className="mb-0.5 font-medium text-roast-900">{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="text-roast-500">
          {p.dataKey === 'orders' ? `${p.value} orders` : formatINR(p.value)}
        </p>
      ))}
    </div>
  );
}

export function RevenueAreaChart({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ea6a12" stopOpacity={0.18} />
            <stop offset="100%" stopColor="#ea6a12" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#efe7dc" vertical={false} />
        <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} minTickGap={16} />
        <YAxis tick={axis} axisLine={false} tickLine={false} width={56} tickFormatter={formatINRShort} />
        <Tooltip content={<MoneyTooltip />} cursor={{ stroke: '#e2d6c6' }} />
        <Area type="monotone" dataKey="revenue" stroke="#ea6a12" strokeWidth={2} fill="url(#rev)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function RevenueBarChart({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#efe7dc" vertical={false} />
        <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} minTickGap={8} />
        <YAxis tick={axis} axisLine={false} tickLine={false} width={56} tickFormatter={formatINRShort} />
        <Tooltip content={<MoneyTooltip />} cursor={{ fill: '#f8f4ee' }} />
        <Bar dataKey="revenue" fill="#ea6a12" radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TopProductsChart({ data, height = 260 }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#efe7dc" horizontal={false} />
        <XAxis type="number" tick={axis} axisLine={false} tickLine={false} tickFormatter={formatINRShort} />
        <YAxis type="category" dataKey="name" tick={{ ...axis, fill: '#4a3527' }} axisLine={false} tickLine={false} width={110} />
        <Tooltip content={<MoneyTooltip />} cursor={{ fill: '#f8f4ee' }} />
        <Bar dataKey="revenue" fill="#7d6450" radius={[0, 4, 4, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PaymentDonut({ data }) {
  const total = data.reduce((s, d) => s + d.amount, 0);
  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative size-40 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="amount" nameKey="method" innerRadius={52} outerRadius={76} paddingAngle={2} stroke="none">
              {data.map((d) => <Cell key={d.method} fill={PAYMENT_COLORS[d.method]} />)}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-xs text-roast-400">Total</p>
            <p className="text-sm font-semibold tabular-nums">{formatINRShort(total)}</p>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-3">
        {data.map((d) => (
          <li key={d.method} className="flex items-center gap-3 text-sm">
            <span className="size-2.5 rounded-full" style={{ background: PAYMENT_COLORS[d.method] }} />
            <span className="flex-1 text-roast-700">{d.method}</span>
            <span className="font-medium tabular-nums">{formatINR(d.amount)}</span>
            <span className="w-10 text-right text-xs text-roast-400 tabular-nums">{total ? Math.round((d.amount / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
