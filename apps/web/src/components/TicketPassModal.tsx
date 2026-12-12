import type { MyTicketDto } from '@festos/shared';
import { Calendar, CalendarPlus, CheckCircle2, MapPin, Navigation, Printer, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect } from 'react';
import { downloadEventIcs, getGoogleMapsUrl } from '../lib/arrival.js';
import { formatDateRange, formatDateTime } from '../lib/format.js';
import { RegistrationStatusBadge } from './StatusBadge.js';
import { EventBanner } from './ui/EventBanner.js';

export function TicketPassModal({
  ticket,
  attendeeName,
  isSample = false,
  onClose,
}: {
  ticket: MyTicketDto;
  attendeeName?: string;
  isSample?: boolean;
  onClose: () => void;
}) {
  const mapsUrl =
    ticket.event.format === 'ONLINE' ? null : getGoogleMapsUrl(ticket.event);
  const locationText =
    ticket.event.format === 'ONLINE'
      ? 'Online event'
      : [ticket.event.venueName, ticket.event.city].filter(Boolean).join(', ') || 'Venue TBA';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Event pass for ${ticket.event.title}`}
    >
      <div className="print-only-area animate-fade-in w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="relative">
          <EventBanner
            title={ticket.event.title}
            eventType={ticket.event.eventType}
            bannerUrl={ticket.event.bannerUrl}
            className="h-28"
            compact
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pass"
            className="no-print absolute right-3 top-3 rounded-lg bg-slate-950/60 p-1.5 text-white hover:bg-slate-950/80"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-4 flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-900 shadow-xs">
              FestOS Pass
            </span>
            {isSample && (
              <span className="rounded-md bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-slate-950">
                SAMPLE PREVIEW
              </span>
            )}
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-950">
                {ticket.event.title}
              </h2>
              {attendeeName && (
                <p className="mt-0.5 text-sm font-medium text-slate-700">
                  Attendee: <span className="font-semibold text-slate-950">{attendeeName}</span>
                </p>
              )}
            </div>
            <RegistrationStatusBadge status={ticket.status} />
          </div>

          <div className="mt-4 space-y-1.5 text-xs text-slate-600">
            <p className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-indigo-600" />
              <span>{formatDateRange(ticket.event.startsAt, ticket.event.endsAt)}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-indigo-600" />
              <span>{locationText}</span>
            </p>
          </div>

          {ticket.status === 'ATTENDED' && ticket.checkedInAt && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Checked in at {formatDateTime(ticket.checkedInAt)}</span>
            </div>
          )}

          <div className="my-5 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
            <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
              <QRCodeSVG value={ticket.ticketCode} size={176} level="M" />
            </div>
            <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Ticket ID
            </p>
            <p className="font-mono text-lg font-bold tracking-widest text-slate-950">
              {ticket.ticketCode}
            </p>
            <p className="mt-1.5 text-center text-xs text-slate-500">
              {isSample
                ? 'Sample QR preview — register for a real event to get an active venue pass.'
                : 'Present this QR code or Ticket ID at the organizer check-in desk.'}
            </p>
          </div>

          <div className="no-print flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={() => downloadEventIcs(ticket.event)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              Calendar
            </button>
            {mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Navigation className="h-3.5 w-3.5" />
                Directions
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
