import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-20 right-5 z-[70] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
            ? Info
            : CheckCircle2;
        const styles =
          toast.type === 'error'
            ? 'bg-red-950 text-white border-red-700'
            : toast.type === 'info'
            ? 'bg-[#123d2a] text-white border-[#c6f35c]/40'
            : 'bg-[#10291a] text-white border-[#c6f35c]/50';
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm ${styles}`}
          >
            <Icon className="w-4 h-4 text-[#c6f35c] shrink-0" />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
