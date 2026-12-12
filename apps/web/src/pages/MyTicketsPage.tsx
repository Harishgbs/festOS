import type { MyTicketDto } from '@festos/shared';
import { Calendar, ExternalLink, MapPin, QrCode } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiClientError } from '../api/client.js';
import { RegistrationStatusBadge } from '../components/StatusBadge.js';
import { TicketPassModal } from '../components/TicketPassModal.js';
import { formatDateRange } from '../lib/format.js';

export function MyTicketsPage() {
  const [tickets, setTickets] = useState<MyTicketDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activePass, setActivePass] = useState<MyTicketDto | null>(null);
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
          setError(err instanceof Error ? err.message : 'Failed to load passes');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCancel(ticketId: string) {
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
    } catch (err: unknown) {
      setError(err instanceof ApiClientError ? err.message : 'Could not cancel registration');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Event Passes</h1>
          <p className="mt-1 text-sm text-slate-600">
            Show your QR pass at venue check-in or join online sessions.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Discover Events
        </Link>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-10 text-sm text-slate-500">Loading your passes...</p>
      ) : tickets.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-medium text-slate-900">No passes yet.</p>
          <p className="mt-1 text-sm text-slate-500">
            Register for a festival, hackathon, or meetup to get your QR pass.
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Browse Events
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {tickets.map((ticket) => {
            const locationText =
              ticket.event.format === 'ONLINE'
                ? 'Online'
                : [ticket.event.venueName, ticket.event.city].filter(Boolean).join(', ') ||
                  'Venue TBA';

            return (
              <div
                key={ticket.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <RegistrationStatusBadge status={ticket.status} />
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      {ticket.ticketCode}
                    </span>
                  </div>
                  <Link
                    to={`/events/${ticket.event.slug}`}
                    className="block text-lg font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {ticket.event.title}
                  </Link>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateRange(ticket.event.startsAt, ticket.event.endsAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {locationText}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ticket.event.meetingUrl && ticket.status !== 'CANCELLED' && (
                    <a
                      href={ticket.event.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Join Link
                    </a>
                  )}

                  {ticket.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={() => setActivePass(ticket)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Show QR Pass
                    </button>
                  )}

                  {ticket.status === 'CONFIRMED' && (
                    <button
                      type="button"
                      disabled={busyId === ticket.id}
                      onClick={() => void handleCancel(ticket.id)}
                      className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {busyId === ticket.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activePass && <TicketPassModal ticket={activePass} onClose={() => setActivePass(null)} />}
    </div>
  );
}
