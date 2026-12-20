import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  MessageSquare,
  PauseCircle,
  Sprout,
  Truck,
  XCircle,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface StatusBadgeProps {
  status: string;
}

const STYLES: Record<string, { cls: string; Icon: typeof CheckCircle2 }> = {
  Active: { cls: 'bg-[#D1FAE5] text-[#047857]', Icon: CheckCircle2 },
  Healthy: { cls: 'bg-[#D1FAE5] text-[#047857]', Icon: CheckCircle2 },
  Accepted: { cls: 'bg-[#D1FAE5] text-[#047857]', Icon: CheckCircle2 },
  Delivered: { cls: 'bg-[#D1FAE5] text-[#047857]', Icon: CheckCircle2 },
  Paid: { cls: 'bg-[#D1FAE5] text-[#047857]', Icon: CheckCircle2 },
  'Payment Pending': { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: Clock },
  'Pay on Delivery Scheduled': { cls: 'bg-[#DBEAFE] text-[#1D4ED8]', Icon: Truck },
  Resolved: { cls: 'bg-[#D1FAE5] text-[#047857]', Icon: CheckCircle2 },
  Harvested: { cls: 'bg-[#D1FAE5] text-[#047857]', Icon: CheckCircle2 },
  'Grade A': { cls: 'bg-[#DCFCE7] text-[#166534]', Icon: Award },
  'Ready to Harvest': { cls: 'bg-[#DCFCE7] text-[#166534]', Icon: Sprout },
  Confirmed: { cls: 'bg-[#DBEAFE] text-[#1D4ED8]', Icon: CheckCircle2 },
  'Ready for Pickup': { cls: 'bg-[#DCFCE7] text-[#166534]', Icon: CheckCircle2 },
  Packed: { cls: 'bg-[#DBEAFE] text-[#1D4ED8]', Icon: CheckCircle2 },
  Flowering: { cls: 'bg-[#DBEAFE] text-[#1D4ED8]', Icon: Sprout },
  Growing: { cls: 'bg-[#F1F5F1] text-[#4B5563]', Icon: Sprout },
  'In Transit': { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: Truck },
  Pending: { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: Clock },
  Countered: { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: MessageSquare },
  'Countered by Farmer': { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: MessageSquare },
  Moderate: { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: AlertTriangle },
  Alert: { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: AlertTriangle },
  'Grade B': { cls: 'bg-[#FEF3C7] text-[#92400E]', Icon: Award },
  'Grade C': { cls: 'bg-[#FEE2E2] text-[#991B1B]', Icon: Award },
  Paused: { cls: 'bg-[#F1F5F1] text-[#4B5563]', Icon: PauseCircle },
  Rejected: { cls: 'bg-[#FEE2E2] text-[#DC2626]', Icon: XCircle },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const { tStatus } = useLanguage();
  const entry = STYLES[status] || { cls: 'bg-[#F1F5F1] text-[#4B5563]', Icon: Clock };
  const Icon = entry.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${entry.cls}`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{tStatus(status)}</span>
    </span>
  );
}
