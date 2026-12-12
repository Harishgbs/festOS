import type { EventStatus, RegistrationStatus } from '@festos/shared';

const EVENT_STATUS_STYLES: Record<EventStatus, string> = {
  DRAFT: 'bg-amber-50 text-amber-800 border-amber-200',
  PUBLISHED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const REG_STATUS_STYLES: Record<RegistrationStatus, string> = {
  CONFIRMED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ATTENDED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${EVENT_STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function RegistrationStatusBadge({ status }: { status: RegistrationStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${REG_STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}
