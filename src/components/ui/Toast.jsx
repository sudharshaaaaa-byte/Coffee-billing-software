export default function Toast({ toast, className = '' }) {
  if (!toast) return null;
  const tone = toast.tone === 'error' ? 'bg-red-700' : toast.tone === 'success' ? 'bg-emerald-700' : 'bg-roast-900';
  return (
    <div role="status" className={`fixed left-1/2 z-[60] -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm text-white shadow-lg ${tone} ${className || 'bottom-6'}`}>
      {toast.message}
    </div>
  );
}
