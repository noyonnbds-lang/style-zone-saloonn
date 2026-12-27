import React from 'react';
import {
  CheckCircle2,
  Clock,
  XCircle,
  Ban,
  ShieldCheck,
} from 'lucide-react';
import { AppointmentStatus, BarberApprovalStatus } from '../../types/salon';

interface StatusLabelProps {
  status: AppointmentStatus | BarberApprovalStatus;
}

const STATUS_META: Record<
  AppointmentStatus | BarberApprovalStatus,
  { label: string; colorClass: string; Icon: React.ElementType }
> = {
  pending: {
    label: 'Pending',
    colorClass: 'text-[#8C6A28]',
    Icon: Clock,
  },
  approved: {
    label: 'Approved',
    colorClass: 'text-[#166534]',
    Icon: ShieldCheck,
  },
  completed: {
    label: 'Completed',
    colorClass: 'text-[#0D0D0F]',
    Icon: CheckCircle2,
  },
  rejected: {
    label: 'Rejected',
    colorClass: 'text-[#991B1B]',
    Icon: XCircle,
  },
  cancelled: {
    label: 'Cancelled',
    colorClass: 'text-[#52525B]',
    Icon: Ban,
  },
};

export const StatusLabel: React.FC<StatusLabelProps> = ({ status }) => {
  const { label, colorClass, Icon } = STATUS_META[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${colorClass}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.8} />
      <span>{label}</span>
    </span>
  );
};
