import { formatINR, formatDate, formatTime } from '../../lib/format.js';

const initialsOf = (name = '') =>
  name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'C';

function Line({ label, value, className = '' }) {
  return (
    <div className={`flex justify-between gap-3 ${className}`}>
      <span>{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  );
}

// On-screen receipt. Also the element printed by window.print() (see .print-area in index.css).
export default function Receipt({ order, settings }) {
  const half = order.taxPercentage / 2;
  const halfAmt = Math.round(order.taxAmount * 50) / 100;
  return (
    <div className="print-area mx-auto w-full max-w-[320px] bg-white px-5 py-6 font-sans text-[12px] text-roast-900">
      <div className="text-center">
        {settings.logo ? (
          <img src={settings.logo} alt="" className="mx-auto mb-2 size-12 object-contain" />
        ) : (
          <div className="mx-auto mb-2 grid size-11 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">{initialsOf(settings.shopName)}</div>
        )}
        <p className="text-base font-bold">{settings.shopName}</p>
        {settings.address && <p className="mt-0.5 text-[11px] text-roast-500">{settings.address}</p>}
        {settings.phone && <p className="text-[11px] text-roast-500">Phone: {settings.phone}</p>}
        {settings.gstin && <p className="text-[11px] text-roast-500">GSTIN: {settings.gstin}</p>}
      </div>

      <div className="my-3 border-t border-dashed border-cream-300" />
      <p className="mb-1.5 text-center text-[11px] font-bold tracking-wider">TAX INVOICE</p>
      <div className="space-y-0.5 text-roast-500">
        <Line label="Invoice" value={<span className="font-medium text-roast-900">{order.orderNumber}</span>} />
        <Line label="Date" value={`${formatDate(order.createdAt)}, ${formatTime(order.createdAt)}`} />
        {order.orderType && <Line label="Order type" value={order.orderType} />}
        {order.createdBy?.name && <Line label="Cashier" value={order.createdBy.name} />}
      </div>

      <div className="my-3 border-t border-dashed border-cream-300" />
      <table className="w-full">
        <thead className="text-[10px] tracking-wide text-roast-400">
          <tr>
            <th className="pb-1 text-left font-semibold">ITEM</th>
            <th className="pb-1 text-right font-semibold">QTY</th>
            <th className="pb-1 text-right font-semibold">RATE</th>
            <th className="pb-1 text-right font-semibold">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.productId ?? i.name} className="align-top">
              <td className="py-0.5 pr-2">{i.name}</td>
              <td className="py-0.5 text-right tabular-nums">{i.quantity}</td>
              <td className="py-0.5 pl-2 text-right text-roast-500 tabular-nums">{formatINR(i.unitPrice).replace('.00', '')}</td>
              <td className="py-0.5 pl-2 text-right tabular-nums">{formatINR(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="my-3 border-t border-dashed border-cream-300" />
      <div className="space-y-0.5 text-roast-500">
        <Line label="Subtotal" value={formatINR(order.subtotal)} />
        {order.discount > 0 && <Line label="Discount" value={`− ${formatINR(order.discount)}`} className="text-emerald-700" />}
        <Line label={`CGST (${half}%)`} value={formatINR(halfAmt)} />
        <Line label={`SGST (${half}%)`} value={formatINR(Math.round((order.taxAmount - halfAmt) * 100) / 100)} />
      </div>
      <div className="mt-2 flex justify-between border-t border-roast-900 pt-2 text-sm font-bold">
        <span>TOTAL</span>
        <span className="tabular-nums">{formatINR(order.total)}</span>
      </div>

      <div className="my-3 border-t border-dashed border-cream-300" />
      <div className="space-y-0.5 text-roast-500">
        <Line label="Payment method" value={<span className="text-roast-900">{order.paymentMethod}</span>} />
        <Line label="Payment status" value={<span className={order.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-roast-900'}>{order.paymentStatus}</span>} />
        {order.paymentMethod === 'Cash' && order.amountReceived > 0 && (
          <>
            <Line label="Cash received" value={formatINR(order.amountReceived)} />
            <Line label="Change returned" value={formatINR(order.changeDue ?? 0)} />
          </>
        )}
        {order.paymentReference && <Line label="Reference" value={order.paymentReference} />}
      </div>

      <div className="my-3 border-t border-dashed border-cream-300" />
      <p className="text-center text-[13px] font-semibold">{settings.receiptFooter || 'Thank you! Visit again.'}</p>
      <p className="mt-1 text-center text-[10px] text-roast-400">This is a computer-generated invoice.</p>
    </div>
  );
}
