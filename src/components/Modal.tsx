import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = 'max-w-2xl',
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#121615]/45 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-panel-in flex max-h-[92vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-3xl border border-[#E2E7E0] bg-[#FCFCFB] shadow-[0_24px_60px_-15px_rgba(15,25,20,0.22)] dark:border-white/10 dark:bg-[#191F1D]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#EAECE8] px-6 pt-5 pb-4 dark:border-white/[0.07]">
          <div className="min-w-0">
            <h2 className="pt-0.5 text-lg leading-relaxed font-bold text-[#1C2522] dark:text-[#ECF1EF]">{title}</h2>
            {subtitle && <p className="mt-1 text-xs leading-relaxed text-[#6B7974] dark:text-[#8E9C97]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 cursor-pointer rounded-xl p-2 text-[#7B8883] transition hover:bg-[#F0F3EE] hover:text-[#1C2522] dark:hover:bg-white/10 dark:hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto p-6">{children}</div>
      </div>
    </div>
  );
};
