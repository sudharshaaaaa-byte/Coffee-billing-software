import { PauseCircle, Play, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import EmptyState from '../ui/EmptyState.jsx';
import { formatINR, formatTime } from '../../lib/format.js';

export default function HeldOrdersModal({ open, held, onClose, onResume, onDiscard }) {
  return (
    <Modal open={open} onClose={onClose} title="Orders on hold">
      {held.length === 0 ? (
        <EmptyState icon={PauseCircle} title="No orders on hold" message="Use Hold to park a cart and serve the next customer." />
      ) : (
        <ul className="divide-y divide-cream-100">
          {held.map((h) => (
            <li key={h.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {h.label} <span className="font-normal text-roast-400">· {h.orderType} · held {formatTime(h.heldAt)}</span>
                </p>
                <p className="truncate text-xs text-roast-400">{h.summary}</p>
              </div>
              <span className="text-sm font-medium tabular-nums">{formatINR(h.total)}</span>
              <button onClick={() => onResume(h)} className="flex items-center gap-1 rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700">
                <Play size={13} /> Resume
              </button>
              <button onClick={() => onDiscard(h.id)} className="rounded-md p-1.5 text-roast-400 hover:bg-red-50 hover:text-red-600" aria-label={`Discard ${h.label}`}>
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
