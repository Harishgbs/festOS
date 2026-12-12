import type { AttendeeDto, EventDetailDto, EventSessionInput } from '@festos/shared';
import { Copy, Download, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiClientError } from '../api/client.js';
import { CheckInDesk } from '../components/CheckInDesk.js';
import { EventForm } from '../components/EventForm.js';
import { EventStatusBadge, RegistrationStatusBadge } from '../components/StatusBadge.js';
import { toDateTimeLocalValue } from '../lib/format.js';

type Tab = 'overview' | 'schedule' | 'attendees' | 'checkin';

interface EditableSession {
  title: string;
  location: string;
  speakerOrHost: string;
  description: string;
  startsAt: string;
  endsAt: string;
}

export function ManageEventPage() {
  const { id } = useParams<{ id: string }>();
  const [tab, setTab] = useState<Tab>('overview');
  const [event, setEvent] = useState<EventDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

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

  async function handleSaveSessions(e: FormEvent) {
    e.preventDefault();
    if (!id) return;
    setSavingSessions(true);
    setError(null);
    setSavedNotice(null);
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
      setSavedNotice('Schedule updated.');
    } catch (err: unknown) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to save schedule');
    } finally {
      setSavingSessions(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-14 text-center text-sm text-slate-500">
        Loading event console...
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
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Link to="/organizer" className="text-xs font-medium text-slate-500 hover:text-slate-800">
              Organizer Studio
            </Link>
            <span className="text-xs text-slate-400">/</span>
            <EventStatusBadge status={event.status} />
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">{event.title}</h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(publicUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Copy className="h-3.5 w-3.5" />
            {copied ? 'Copied link!' : 'Copy Share Link'}
          </button>
          <Link
            to={`/events/${event.slug}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View Public Page
          </Link>
        </div>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto border-b border-slate-200">
        {(
          [
            ['overview', 'Details & Settings'],
            ['schedule', `Schedule (${event.sessions.length})`],
            ['attendees', 'Attendees'],
            ['checkin', 'Check-In Desk'],
          ] as Array<[Tab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setTab(key);
              setSavedNotice(null);
              setError(null);
            }}
            className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              tab === key
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {savedNotice && (
        <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {savedNotice}
        </div>
      )}
      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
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
                setSavedNotice('Event details saved.');
              }}
            />
          </div>
        )}

        {tab === 'schedule' && (
          <form
            onSubmit={handleSaveSessions}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Event Schedule</h2>
                <p className="text-xs text-slate-500">
                  Add workshops, hackathon milestones, or festival performances.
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Session
              </button>
            </div>

            {sessions.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                No sessions added yet.
              </p>
            ) : (
              <div className="space-y-4">
                {sessions.map((s, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
                  >
                    <div className="sm:col-span-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        Session #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSessions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="inline-flex items-center gap-1 text-xs text-rose-600 hover:underline"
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
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                      className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={savingSessions}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {savingSessions ? 'Saving Schedule...' : 'Save Schedule'}
            </button>
          </form>
        )}

        {tab === 'attendees' && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Confirmed</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{stats.totalConfirmed}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Checked In</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600">{stats.totalAttended}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">Cancelled</p>
                <p className="mt-1 text-2xl font-bold text-slate-500">{stats.totalCancelled}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  value={attendeeSearch}
                  onChange={(e) => setAttendeeSearch(e.target.value)}
                  placeholder="Search name, email, or code..."
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <select
                  value={attendeeStatus}
                  onChange={(e) => setAttendeeStatus(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Participant</th>
                    <th className="px-4 py-3">Pass Code</th>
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
                      <tr key={a.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{a.user.name}</p>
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
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-700">
              Live attendance:{' '}
              <span className="font-bold text-emerald-600">{stats.totalAttended}</span> checked in out
              of <span className="font-semibold">{stats.totalConfirmed + stats.totalAttended}</span>{' '}
              active passes
            </div>
            <CheckInDesk
              eventId={event.id}
              onCheckedIn={() => {
                void loadAttendees();
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
