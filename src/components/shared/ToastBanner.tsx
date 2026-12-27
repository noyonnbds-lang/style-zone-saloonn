import React from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { useSalon } from '../../context/SalonContext';

export const ToastBanner: React.FC = () => {
  const { toast, clearToast } = useSalon();
  if (!toast) return null;

  const isError = toast.tone === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[100] max-w-sm"
    >
      <div
        className={`flex items-start gap-3 border px-4 py-3 text-sm shadow-lg ${
          isError
            ? 'border-[#991B1B]/30 bg-[#0D0D0F] text-white'
            : 'border-[#B8924A]/40 bg-[#0D0D0F] text-white'
        }`}
      >
        {isError ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#F87171]" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D4B06A]" />
        )}
        <p className="flex-1 leading-snug text-white/95">{toast.message}</p>
        <button
          onClick={clearToast}
          aria-label="Dismiss notification"
          className="text-white/50 transition-colors hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
