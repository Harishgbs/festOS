import type { AttendeeDto, EventDetailDto, EventSessionInput } from '@festos/shared';
import { Copy, Download, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, ApiClientError } from '../api/client.js';
import { EventForm } from '../components/EventForm.js';
import { EventQrPoster } from '../components/EventQrPoster.js';
import { ReadinessPanel } from '../components/ReadinessPanel.js';
import { EventStatusBadge, RegistrationStatusBadge } from '../components/StatusBadge.js';
import { ErrorBoundary } from '../components/ui/ErrorBoundary.js';
import { useToast } from '../components/ui/ToastContext.js';
import { toDateTimeLocalValue } from '../lib/format.js';

const LazyCheckInDesk = lazy(() =>
  import('../components/CheckInDesk.js').then((mod) => ({ default: mod.CheckInDesk })),
);

type Tab = 'overview' | 'schedule' | 'attendees' | 'checkin' | 'poster';

interface EditableSession {
  title: string;
  location: string;
  speakerOrHost: string;
  description: string;
  startsAt: string;
  endsAt: string;
}

function parseTab(raw: string | null): Tab {
  if (
    raw === 'overview' ||
    raw === 'schedule' ||
    raw === 'attendees' ||
    raw === 'checkin' ||
    raw === 'poster'
  ) {
    return raw;
  }
  return 'overview';
}

export function ManageEventPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { notify } = useToast();

  const [tab, setTab] = useState<Tab>(() => parseTab(searchParams.get('tab')));
  const [event, setEvent] = useState<EventDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [sessions, setSessions] = useState<EditableSession[]>([]);
  const [savingSessions, setSavingSessions] = useState(false);

  const [attendees, setAttendees] = useState<AttendeeDto[]>([]);
  const [stats, setStats] = useState({
    totalConfirmed: 0,
    totalAttended: 0,
    totalCancelled: 0,
    spotsRemaining: null as number | null,
  });
  const [attendeeSearch, setAttendeeSearch] = useState('');
  const [attendeeStatus, setAttendeeStatus] = useState('');

  useEffect(() => {
    setTab(parseTab(searchParams.get('tab')));
  }, [searchParams]);

  const loadAttendees = useCallback(async () => {
    if (!id) return;
    const res = await api.organizer.listAttendees(id, {
      q: attendeeSearch.trim() || undefined,
      status: attendeeStatus || undefined,
    });
    setAttendees(res.attendees);
    setStats(res.stats);
  }, [id, attendeeSearch, attendeeStatus]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    api.organizer
      .getEvent(id)
      .then((res) => {
        if (cancelled) return;
        setEvent(res.event);
        setSessions(
          res.event.sessions.map((s) => ({
            title: s.title,
            location: s.location ?? '',
            speakerOrHost: s.speakerOrHost ?? '',
            description: s.description ?? '',
            startsAt: toDateTimeLocalValue(s.startsAt),
            endsAt: toDateTimeLocalValue(s.endsAt),
          })),
        );
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load event');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (tab === 'attendees' || tab === 'checkin') {
      void loadAttendees();
    }
  }, [tab, loadAttendees]);

  const scheduleReadinessCandidate = useMemo(() => {
    if (!event) return null;
    return {
      title: event.title,
      summary: event.summary,
      description: event.description,
      eventType: event.eventType,
      format: event.format,
      venueName: event.venueName,
      city: event.city,
      address: event.address,
      meetingUrl: event.meetingUrl,
      bannerUrl: event.bannerUrl,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      registrationDeadline: event.registrationDeadline,
      capacity: event.capacity,
      sessions: sessions.map((s) => ({
        title: s.title,
        startsAt: s.startsAt,
        endsAt: s.endsAt,
      })),
    };
  }, [event, sessions]);

  async function handleSaveSessions(e: FormEvent) {
    e.preventDefault();
    if (!id || !event) return;

    const eventStart = new Date(event.startsAt);
    const eventEnd = new Date(event.endsAt);
    for (const s of sessions) {
      const sStart = new Date(s.startsAt);
      const sEnd = new Date(s.endsAt);
      if (sStart < eventStart || sEnd > eventEnd) {
        const msg = `Session "${s.title || 'Untitled'}" must fall within the event's start and end dates.`;
        setError(msg);
        notify({ variant: 'error', title: 'Schedule out of bounds', description: msg });
        return;
      }
    }

    setSavingSessions(true);
    setError(null);
    try {
      const payload: EventSessionInput[] = sessions.map((s) => ({
        title: s.title,
        location: s.location.trim() || null,
        speakerOrHost: s.speakerOrHost.trim() || null,
        description: s.description.trim() || null,
        startsAt: new Date(s.startsAt),
        endsAt: new Date(s.endsAt),
      }));
      const res = await api.organizer.replaceSessions(id, payload);
      setEvent((prev) => (prev ? { ...prev, sessions: res.sessions } : prev));
      notify({ variant: 'success', title: 'Event schedule saved' });
    } catch (err: unknown) {
      const msg = err instanceof ApiClientError ? err.message : 'Failed to save schedule';
      setError(msg);
      notify({ variant: 'error', title: 'Could not save schedule', description: msg });
    } finally {
      setSavingSessions(false);
    }
  }

  function selectTab(next: Tab) {
    setTab(next);
    setError(null);
    setSearchParams({ tab: next }, { replace: true });
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        <div className="mt-6 h-80 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center">
        <p className="text-base font-medium text-rose-600">{error ?? 'Event not found'}</p>
        <Link to="/organizer" className="mt-4 inline-block text-sm font-medium text-indigo-600">
          Back to Organizer Studio
        </Link>
      </div>
    );
  }

  const publicUrl = `${window.location.origin}/events/${event.slug}`;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="no-print flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Link to="/organizer" className="text-xs font-semibold text-slate-500 hover:text-slate-900">
              Organizer Studio
            </Link>
            <span className="text-xs text-slate-400">/</span>
            <EventStatusBadge status={event.status} />
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-bold text-slate-950 sm:text-3xl">
            {event.title}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(publicUrl);
              setCopied(true);
              notify({ variant: 'success', title: 'Public link copied' });
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            {copied ? 'Copied!' : 'Copy Share Link'}
          </button>
          <Link
            to={`/events/${event.slug}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Public Page
          </Link>
        </div>
      </div>

      <div className="no-print mt-6 flex gap-1 overflow-x-auto border-b border-slate-200">
        {(
          [
            ['overview', 'Details & Readiness'],
            ['schedule', `Schedule (${event.sessions.length})`],
            ['attendees', 'Attendees'],
            ['checkin', 'Check-In Desk'],
            ['poster', 'QR Poster'],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => selectTab(key)}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
              tab === key
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="no-print mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-6">
        {tab === 'overview' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <EventForm
              initial={event}
              showStatusSelect
              submitLabel="Save Changes"
              onSubmit={async (payload) => {
                const res = await api.organizer.updateEvent(event.id, payload);
                setEvent(res.event);
                notify({ variant: 'success', title: 'Event details saved' });
              }}
            />
          </div>
        )}

        {tab === 'schedule' && (
          <form
            onSubmit={handleSaveSessions}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-950">Event Schedule</h2>
                <p className="text-xs text-slate-500">
                  Sessions must start and end within the main event window.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setSessions((prev) => [
                    ...prev,
                    {
                      title: '',
                      location: '',
                      speakerOrHost: '',
                      description: '',
                      startsAt: toDateTimeLocalValue(event.startsAt),
                      endsAt: toDateTimeLocalValue(event.endsAt),
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Session
              </button>
            </div>

            {sessions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                No sessions added yet.
              </p>
            ) : (
              <div className="space-y-4">
                {sessions.map((s, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2"
                  >
                    <div className="flex items-center justify-between gap-2 sm:col-span-2">
                      <span className="text-xs font-bold text-slate-500">
                        Session #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSessions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      placeholder="Session title"
                      value={s.title}
                      onChange={(e) =>
                        setSessions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, title: e.target.value } : item,
                          ),
                        )
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Stage / Room (optional)"
                      value={s.location}
                      onChange={(e) =>
                        setSessions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, location: e.target.value } : item,
                          ),
                        )
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="datetime-local"
                      required
                      value={s.startsAt}
                      onChange={(e) =>
                        setSessions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, startsAt: e.target.value } : item,
                          ),
                        )
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="datetime-local"
                      required
                      value={s.endsAt}
                      onChange={(e) =>
                        setSessions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, endsAt: e.target.value } : item,
                          ),
                        )
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      placeholder="Speaker or host (optional)"
                      value={s.speakerOrHost}
                      onChange={(e) =>
                        setSessions((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, speakerOrHost: e.target.value } : item,
                          ),
                        )
                      }
                      className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2"
                    />
                  </div>
                ))}
              </div>
            )}

            {scheduleReadinessCandidate && (
              <ReadinessPanel candidate={scheduleReadinessCandidate} compact />
            )}

            <button
              type="submit"
              disabled={savingSessions}
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingSessions ? 'Saving Schedule...' : 'Save Schedule'}
            </button>
          </form>
        )}

        {tab === 'attendees' && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Confirmed
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-slate-950">
                  {stats.totalConfirmed}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Checked In
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-emerald-600">
                  {stats.totalAttended}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Cancelled
                </p>
                <p className="mt-1 font-display text-2xl font-extrabold text-slate-500">
                  {stats.totalCancelled}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  value={attendeeSearch}
                  onChange={(e) => setAttendeeSearch(e.target.value)}
                  placeholder="Search name, email, or code..."
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                />
                <select
                  value={attendeeStatus}
                  onChange={(e) => setAttendeeStatus(e.target.value)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                >
                  <option value="">All statuses</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="ATTENDED">Attended</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => void api.organizer.downloadAttendeesCsv(event.id, event.slug)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Ticket ID</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendees.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                        No attendees found.
                      </td>
                    </tr>
                  ) : (
                    attendees.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{a.user.name}</p>
                          <p className="text-xs text-slate-500">{a.user.email}</p>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-700">
                          {a.ticketCode}
                        </td>
                        <td className="px-4 py-3">
                          <RegistrationStatusBadge status={a.status} />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {a.attendeeNote || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'checkin' && (
          <ErrorBoundary>
            <Suspense
              fallback={
                <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                  Loading check-in scanner...
                </div>
              }
            >
              <LazyCheckInDesk
                eventId={event.id}
                attendedCount={stats.totalAttended}
                activeCount={stats.totalConfirmed + stats.totalAttended}
                onCheckedIn={() => {
                  void loadAttendees();
                }}
              />
            </Suspense>
          </ErrorBoundary>
        )}

        {tab === 'poster' && <EventQrPoster event={event} />}
      </div>
    </div>
  );
}
