import type { MyTicketDto, RegistrationStatus } from '@festos/shared';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Navigation,
  QrCode,
  Ticket,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiClientError } from '../api/client.js';
import { RegistrationStatusBadge } from '../components/StatusBadge.js';
import { TicketPassModal } from '../components/TicketPassModal.js';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.js';
import { useToast } from '../components/ui/ToastContext.js';
import { useAuth } from '../context/AuthContext.js';
import { downloadEventIcs, getGoogleMapsUrl } from '../lib/arrival.js';
import { formatDateRange, formatDateTime } from '../lib/format.js';

type TicketFilter = 'ALL' | RegistrationStatus;

export function MyTicketsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [tickets, setTickets] = useState<MyTicketDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<TicketFilter>('ALL');
  const [activePass, setActivePass] = useState<MyTicketDto | null>(null);
  const [pendingCancel, setPendingCancel] = useState<MyTicketDto | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.registrations
      .myTickets()
      .then((res) => {
        if (!cancelled) setTickets(res.tickets);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load tickets');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const filteredTickets = useMemo(() => {
    if (filter === 'ALL') return tickets;
    return tickets.filter((t) => t.status === filter);
  }, [tickets, filter]);

  async function confirmCancel() {
    if (!pendingCancel) return;
    const ticketId = pendingCancel.id;
    setBusyId(ticketId);
    setError(null);
    try {
      const res = await api.registrations.cancel(ticketId);
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId
            ? { ...t, status: res.registration.status, cancelledAt: res.registration.cancelledAt }
            : t,
        ),
      );
      notify({
        variant: 'info',
        title: 'Registration cancelled',
        description: `Pass ${pendingCancel.ticketCode} has been released.`,
      });
      setPendingCancel(null);
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Could not cancel registration';
      setError(msg);
      notify({ variant: 'error', title: 'Cancellation failed', description: msg });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950">My Tickets</h1>
          <p className="mt-1 text-sm text-slate-600">
            Access your QR event passes, calendar downloads, and venue directions.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Explore Events
        </Link>
      </div>

      {tickets.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2">
          {(
            [
              ['ALL', `All (${tickets.length})`],
              ['CONFIRMED', `Confirmed (${tickets.filter((t) => t.status === 'CONFIRMED').length})`],
              ['ATTENDED', `Checked In (${tickets.filter((t) => t.status === 'ATTENDED').length})`],
              ['CANCELLED', `Cancelled (${tickets.filter((t) => t.status === 'CANCELLED').length})`],
            ] as Array<[TicketFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === key
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Ticket className="mx-auto h-8 w-8 text-slate-400" />
          <p className="mt-3 text-base font-semibold text-slate-900">No tickets yet.</p>
          <p className="mt-1 text-sm text-slate-500">
            Register for a festival, hackathon, or meetup to receive your digital QR ticket.
          </p>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Explore Events
          </Link>
        </div>
      ) : filteredTickets.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No tickets in this status filter.
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filteredTickets.map((ticket) => {
            const locationText =
              ticket.event.format === 'ONLINE'
                ? 'Online event'
                : [ticket.event.venueName, ticket.event.city].filter(Boolean).join(', ') ||
                  'Venue TBA';
            const mapsUrl =
              ticket.event.format === 'ONLINE' ? null : getGoogleMapsUrl(ticket.event);

            return (
              <div
                key={ticket.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <RegistrationStatusBadge status={ticket.status} />
                    <span className="font-mono text-xs font-bold text-slate-600">
                      {ticket.ticketCode}
                    </span>
                    {ticket.status === 'ATTENDED' && ticket.checkedInAt && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Checked in {formatDateTime(ticket.checkedInAt)}
                      </span>
                    )}
                  </div>
                  <Link
                    to={`/events/${ticket.event.slug}`}
                    className="block font-display text-lg font-bold text-slate-950 hover:text-indigo-600"
                  >
                    {ticket.event.title}
                  </Link>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {formatDateRange(ticket.event.startsAt, ticket.event.endsAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                      {locationText}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ticket.status !== 'CANCELLED' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setActivePass(ticket)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Show QR Pass
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          downloadEventIcs(ticket.event);
                          notify({ variant: 'success', title: 'Calendar file downloaded (.ics)' });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Calendar
                      </button>
                    </>
                  )}

                  {mapsUrl && ticket.status !== 'CANCELLED' && (
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Directions
                    </a>
                  )}

                  {ticket.event.meetingUrl && ticket.status !== 'CANCELLED' && (
                    <a
                      href={ticket.event.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Join
                    </a>
                  )}

                  {ticket.status === 'CONFIRMED' && (
                    <button
                      type="button"
                      disabled={busyId === ticket.id}
                      onClick={() => setPendingCancel(ticket)}
                      className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activePass && (
        <TicketPassModal
          ticket={activePass}
          attendeeName={user?.name}
          onClose={() => setActivePass(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingCancel)}
        title="Cancel this registration?"
        description={
          pendingCancel
            ? `Your pass ${pendingCancel.ticketCode} for ${pendingCancel.event.title} will be cancelled and your spot will be released.`
            : ''
        }
        confirmLabel="Cancel Registration"
        cancelLabel="Keep My Ticket"
        busy={Boolean(busyId)}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setPendingCancel(null)}
      />
    </div>
  );
}
