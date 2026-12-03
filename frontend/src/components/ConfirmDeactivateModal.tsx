import { AlertTriangle, X } from 'lucide-react';

interface ConfirmDeactivateModalProps {
  isOpen: boolean;
  title: string;
  recordName: string;
  description?: string;
  submitting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDeactivateModal({
  isOpen,
  title,
  recordName,
  description,
  submitting,
  onCancel,
  onConfirm,
}: ConfirmDeactivateModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-xl border border-slate-200 max-w-md w-full p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">Soft-Delete Policy (isActive: false)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="text-slate-400 hover:text-slate-600"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-600">
          Are you sure you want to deactivate{' '}
          <span className="font-semibold text-slate-900">{recordName}</span>?
        </p>
        <p className="mt-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
          {description ||
            'This record will be marked inactive (isActive: false) and hidden from active workflows while preserving historical LKR deals and audit_logs.'}
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {submitting ? 'Deactivating...' : 'Deactivate Record'}
          </button>
        </div>
      </div>
    </div>
  );
}
