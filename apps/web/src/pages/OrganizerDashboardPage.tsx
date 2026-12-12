import { EVENT_TYPE_LABELS, type OrganizerEventSummaryDto } from '@festos/shared';
import { Calendar, Plus, Users, CheckSquare } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { EventStatusBadge } from '../components/StatusBadge.js';
import { formatDateRange } from '../lib/format.js';

export function OrganizerDashboardPage() {
  const [events, setEvents] = useState<OrganizerEventSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.organizer
      .listEvents()
      .then((res) => {
        if (!cancelled) setEvents(res.events);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load organized events');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Organizer Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create events, manage schedules, and run live QR check-in desks.
          </p>
        </div>
        <Link
          to="/organizer/events/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </Link>
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="mt-10 text-sm text-slate-500">Loading your events...</p>
      ) : events.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-medium text-slate-900">You have not created any events yet.</p>
          <p className="mt-1 text-sm text-slate-500">
            Launch your college festival, hackathon, or meetup in under a minute.
          </p>
          <Link
            to="/organizer/events/new"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create your first event
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {events.map((event) => (
            <div
              key={event.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-indigo-600">
                    {EVENT_TYPE_LABELS[event.eventType]}
                  </span>
                  <EventStatusBadge status={event.status} />
                </div>
                <h2 className="mt-2 text-lg font-semibold text-slate-900">{event.title}</h2>
                <p className="mt-1 text-sm text-slate-600 line-clamp-2">{event.summary}</p>
                <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDateRange(event.startsAt, event.endsAt)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    {event.capacity === null
                      ? `${event.registeredCount} registered`
                      : `${event.registeredCount} / ${event.capacity} registered`}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckSquare className="h-3.5 w-3.5" />
                    {event.attendedCount} checked in
                  </span>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                <Link
                  to={`/organizer/events/${event.id}`}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Manage &amp; Check-In
                </Link>
                <Link
                  to={`/events/${event.slug}`}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Public Page
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
