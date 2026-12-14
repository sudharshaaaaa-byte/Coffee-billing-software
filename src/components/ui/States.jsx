import { AlertCircle, Loader2 } from 'lucide-react';
import Button from './Button.jsx';

export function Loading({ label = 'Loading…', className = '' }) {
  return (
    <div role="status" className={`flex items-center justify-center gap-2 py-12 text-sm text-roast-400 ${className}`}>
      <Loader2 size={18} className="animate-spin" /> {label}
    </div>
  );
}

export function ErrorState({ error, onRetry, className = '' }) {
  return (
    <div role="alert" className={`flex flex-col items-center justify-center gap-3 px-6 py-12 text-center ${className}`}>
      <span className="grid size-11 place-items-center rounded-full bg-red-50 text-red-600">
        <AlertCircle size={20} />
      </span>
      <p className="max-w-sm text-sm text-roast-700">{error?.message || 'Something went wrong'}</p>
      {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function InlineError({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
      <AlertCircle size={16} className="mt-0.5 shrink-0" /> {children}
    </p>
  );
}
