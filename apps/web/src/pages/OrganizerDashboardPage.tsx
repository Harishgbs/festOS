import { EVENT_TYPE_LABELS, type OrganizerEventSummaryDto } from '@festos/shared';
import {
  Calendar,
  CheckSquare,
  Globe,
  Plus,
  QrCode,
  ScanLine,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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

  const stats = useMemo(() => {
    const now = new Date();
    const publishedCount = events.filter((e) => e.status === 'PUBLISHED').length;
    const upcomingCount = events.filter(
      (e) => e.status === 'PUBLISHED' && new Date(e.endsAt) >= now,
    ).length;
    const totalRegistrations = events.reduce((acc, e) => acc + e.registeredCount, 0);
    const totalAttended = events.reduce((acc, e) => acc + e.attendedCount, 0);
    const checkInRate =
      totalRegistrations > 0 ? Math.round((totalAttended / totalRegistrations) * 100) : null;

    return {
      totalEvents: events.length,
      publishedCount,
      upcomingCount,
      totalRegistrations,
      totalAttended,
      checkInRate,
    };
  }, [events]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950 sm:text-3xl">
            Organizer Studio
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create events, run readiness checks, share registration QR posters, and manage live check-ins.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Globe className="h-4 w-4" />
            Explore Public
          </Link>
          <Link
            to="/organizer/events/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </div>
      </div>

      {!loading && (
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Total Events
            </p>
            <p className="mt-1.5 font-display text-2xl font-extrabold text-slate-950">
              {stats.totalEvents}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Published
            </p>
            <p className="mt-1.5 font-display text-2xl font-extrabold text-indigo-600">
              {stats.publishedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Upcoming Live
            </p>
            <p className="mt-1.5 font-display text-2xl font-extrabold text-slate-950">
              {stats.upcomingCount}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Registrations
            </p>
            <p className="mt-1.5 font-display text-2xl font-extrabold text-slate-950">
              {stats.totalRegistrations}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Checked In
            </p>
            <p className="mt-1.5 font-display text-2xl font-extrabold text-emerald-600">
              {stats.totalAttended}
              {stats.checkInRate !== null && (
                <span className="ml-1.5 text-xs font-semibold text-slate-500">
                  ({stats.checkInRate}%)
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {[1, 2].map((n) => (
            <div key={n} className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="font-display text-lg font-bold text-slate-900">
            You have not created any events yet.
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Launch your college festival, hackathon, or meetup in under a minute.
          </p>
          <Link
            to="/organizer/events/new"
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Create your first event
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {events.map((event) => {
            const checkInRatio =
              event.registeredCount > 0
                ? Math.min(100, Math.round((event.attendedCount / event.registeredCount) * 100))
                : 0;

            return (
              <div
                key={event.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-slate-300"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {EVENT_TYPE_LABELS[event.eventType]}
                    </span>
                    <EventStatusBadge status={event.status} />
                  </div>
                  <h2 className="mt-2 font-display text-lg font-bold text-slate-950">
                    {event.title}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{event.summary}</p>

                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {formatDateRange(event.startsAt, event.endsAt)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-indigo-500" />
                      {event.capacity === null
                        ? `${event.registeredCount} registered`
                        : `${event.registeredCount} / ${event.capacity} registered`}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5 text-emerald-600" />
                      {event.attendedCount} checked in
                    </span>
                  </div>

                  {event.registeredCount > 0 && (
                    <div className="mt-3">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${checkInRatio}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <Link
                    to={`/organizer/events/${event.id}`}
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Manage Event
                  </Link>
                  <Link
                    to={`/organizer/events/${event.id}?tab=checkin`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ScanLine className="h-3.5 w-3.5" />
                    Check-In
                  </Link>
                  <Link
                    to={`/organizer/events/${event.id}?tab=poster`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR Poster
                  </Link>
                  <Link
                    to={`/events/${event.slug}`}
                    className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Public Page
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
