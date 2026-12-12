import type { MyTicketDto } from '@festos/shared';
import { X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { formatDateRange } from '../lib/format.js';
import { RegistrationStatusBadge } from './StatusBadge.js';

export function TicketPassModal({
  ticket,
  onClose,
}: {
  ticket: MyTicketDto;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Event pass for ${ticket.event.title}`}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              FestOS Digital Pass
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">{ticket.event.title}</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatDateRange(ticket.event.startsAt, ticket.event.endsAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6">
          <div className="rounded-xl bg-white p-3 shadow-xs">
            <QRCodeSVG value={ticket.ticketCode} size={184} level="M" />
          </div>
          <p className="mt-4 font-mono text-lg font-bold tracking-widest text-slate-900">
            {ticket.ticketCode}
          </p>
          <div className="mt-2">
            <RegistrationStatusBadge status={ticket.status} />
          </div>
          <p className="mt-3 text-center text-xs text-slate-500">
            Show this QR code or pass code at the venue check-in desk.
          </p>
        </div>
      </div>
    </div>
  );
}
