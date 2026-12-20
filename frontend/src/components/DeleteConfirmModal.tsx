import { Trash2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { Modal } from './Modal';

interface DeleteConfirmModalProps {
  open: boolean;
  itemLabel: string;
  onClose: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmModal({
  open,
  itemLabel,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  const { t } = useLanguage();
  return (
    <Modal open={open} onClose={onClose} title={t.extra.deleteTitle}>
      <div className="space-y-4">
        <p className="text-sm text-[#4B5563]">
          {t.extra.deleteConfirmPrefix}{' '}
          <strong className="text-[#111827]">{itemLabel}</strong>?{' '}
          {t.extra.deleteConfirmSuffix}
        </p>
        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2 text-xs font-semibold text-[#111827] transition"
          >
            {t.extra.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white transition"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t.extra.deleteRecord}
          </button>
        </div>
      </div>
    </Modal>
  );
}
