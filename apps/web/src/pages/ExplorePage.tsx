import {
  EVENT_FORMAT_LABELS,
  EVENT_FORMATS,
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  type EventFormat,
  type EventSummaryDto,
  type EventType,
} from '@festos/shared';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Compass,
  QrCode,
  Search,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { EventCard } from '../components/EventCard.js';
import { TicketPassModal } from '../components/TicketPassModal.js';
import { SAMPLE_EVENTS, SAMPLE_TICKET_PREVIEW } from '../data/sampleEvents.js';

export function ExplorePage() {
  const [events, setEvents] = useState<EventSummaryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [eventType, setEventType] = useState<EventType | ''>('');
  const [format, setFormat] = useState<EventFormat | ''>('');
  const [upcomingOnly, setUpcomingOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showSampleTicket, setShowSampleTicket] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    api.events
      .list({
        q: query || undefined,
        eventType: eventType || undefined,
        format: format || undefined,
        upcoming: upcomingOnly,
        page,
        limit: 12,
      })
      .then((res) => {
        if (!cancelled) {
          setEvents(res.events);
          setTotalPages(res.pagination.totalPages);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load events');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query, eventType, format, upcomingOnly, page]);

  const featuredEvent = useMemo(() => {
    if (page !== 1 || query || eventType || format || events.length < 2) return null;
    return events[0] ?? null;
  }, [events, page, query, eventType, format]);

  const gridEvents = useMemo(() => {
    if (!featuredEvent) return events;
    return events.slice(1);
  }, [events, featuredEvent]);

  const hasFilters = Boolean(query || eventType || format || !upcomingOnly);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-slate-800 bg-[#0B1120] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 20%, rgba(99, 102, 241, 0.45), transparent 45%), radial-gradient(circle at 85% 30%, rgba(6, 182, 212, 0.3), transparent 40%)',
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              Universal Event Operating System · College Fests, Hackathons &amp; Beyond
            </span>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Discover, register, and run live events in one place.
            </h1>
            <p className="mt-3 max-w-2xl text-base text-slate-300 sm:text-lg">
              Built for campus festivals, hackathons, and technical communities—from event creation and capacity-safe QR passes to mobile check-in and attendance exports.
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search events, colleges, cities, or venues..."
                  aria-label="Search events"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900/90 py-3 pl-10 pr-4 text-sm text-white placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400/30"
                />
              </div>
              <div className="flex flex-wrap gap-2.5">
                <a
                  href="#discover"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-500"
                >
                  <Compass className="h-4 w-4" />
                  Explore Events
                </a>
                <Link
                  to="/organizer/events/new"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-3 text-sm font-semibold text-white transition hover:border-slate-500 hover:bg-slate-800"
                >
                  Organize an Event
                </Link>
              </div>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                Instant QR passes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                Atomic capacity protection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                Live mobile check-in desk
              </span>
            </div>
          </div>
        </div>
      </section>

      <section id="discover" className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-950">
              Live Events
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Browse published festivals, hackathons, conferences, and community gatherings.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by format"
              value={format}
              onChange={(e) => {
                setFormat(e.target.value as EventFormat | '');
                setPage(1);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All formats</option>
              {EVENT_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {EVENT_FORMAT_LABELS[f]}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={upcomingOnly}
                onChange={(e) => {
                  setUpcomingOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Upcoming only
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setEventType('');
              setPage(1);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              eventType === ''
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            All types
          </button>
          {EVENT_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setEventType(type);
                setPage(1);
              }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                eventType === type
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {EVENT_TYPE_LABELS[type]}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-8 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white"
              >
                <div className="h-36 bg-slate-200" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-24 rounded bg-slate-200" />
                  <div className="h-5 w-3/4 rounded bg-slate-200" />
                  <div className="h-4 w-full rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Calendar className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-3 text-base font-semibold text-slate-900">
              {hasFilters ? 'No events match your current filters.' : 'No live events published yet.'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {hasFilters
                ? 'Try clearing your search or switching to all dates.'
                : 'Launch your first college festival or hackathon in Organizer Studio, or try the sample preview below.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {hasFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setQuery('');
                    setEventType('');
                    setFormat('');
                    setUpcomingOnly(false);
                    setPage(1);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clear filters
                </button>
              )}
              <Link
                to="/organizer/events/new"
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Organize an Event
              </Link>
            </div>
          </div>
        ) : (
          <>
            {featuredEvent && (
              <div className="mt-8">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-indigo-600">
                  Featured Event
                </p>
                <div className="max-w-xl">
                  <EventCard event={featuredEvent} featured />
                </div>
              </div>
            )}

            {gridEvents.length > 0 && (
              <div className="mt-8">
                {featuredEvent && (
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Upcoming &amp; Recently Published
                  </p>
                )}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {gridEvents.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))}
                </div>
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-sm text-slate-600">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <section className="border-t border-slate-200 bg-slate-100/70 py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                Sample Preview · Demo Only (No Signup Required)
              </span>
              <h2 className="mt-2 font-display text-xl font-bold text-slate-950">
                Try FestOS before creating an account
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Explore sample event schedules and preview a digital QR ticket. Sample data is isolated from real registrations and analytics.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSampleTicket(true)}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-xs transition hover:bg-indigo-50"
            >
              <QrCode className="h-4 w-4" />
              Preview Sample QR Ticket
            </button>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            {SAMPLE_EVENTS.map((sample) => (
              <EventCard
                key={sample.id}
                event={sample}
                to={`/sample-events/${sample.slug}`}
                isSample
              />
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Ticket className="h-4 w-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Ready to host your college fest or hackathon?
                </p>
                <p className="text-xs text-slate-500">
                  Create an organizer account in 30 seconds and publish with built-in readiness checks.
                </p>
              </div>
            </div>
            <Link
              to="/organizer/events/new"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Launch in Organizer Studio
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {showSampleTicket && (
        <TicketPassModal
          ticket={SAMPLE_TICKET_PREVIEW}
          attendeeName="Sample Student"
          isSample
          onClose={() => setShowSampleTicket(false)}
        />
      )}
    </div>
  );
}
