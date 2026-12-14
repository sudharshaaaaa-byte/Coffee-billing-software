import { useState } from 'react';
import { CheckCircle2, Download, Printer, Plus } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import Button from '../ui/Button.jsx';
import Receipt from './Receipt.jsx';
import { downloadReceiptPdf } from '../../lib/receiptPdf.js';

export default function ReceiptModal({ order, settings, onClose, onNewOrder, justPaid = false }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      await downloadReceiptPdf(order, settings);
    } catch (e) {
      setError(e.message || 'Could not create the PDF');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={!!order && !!settings}
      onClose={onClose}
      title={justPaid ? 'Payment recorded' : `Receipt · ${order?.orderNumber ?? ''}`}
      footer={
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button>
          <Button variant="secondary" icon={Download} onClick={download} disabled={busy}>{busy ? 'Preparing…' : 'Download PDF'}</Button>
          {onNewOrder ? (
            <Button icon={Plus} onClick={onNewOrder} className="col-span-2">New order</Button>
          ) : (
            <Button onClick={onClose} className="col-span-2">Done</Button>
          )}
        </div>
      }
    >
      {order && settings && (
        <div className="space-y-4">
          {justPaid && (
            <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-800">
              <CheckCircle2 size={22} className="shrink-0" />
              <div className="text-sm">
                <p className="font-semibold">Order {order.orderNumber} created</p>
                <p className="text-emerald-700">
                  {order.paymentMethod} payment recorded
                  {order.paymentMethod === 'Cash' && order.changeDue > 0 && ' · return the change shown below'}
                </p>
              </div>
            </div>
          )}
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="rounded-xl border border-cream-200 bg-cream-100 p-3">
            <div className="rounded-lg shadow-sm">
              <Receipt order={order} settings={settings} />
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
