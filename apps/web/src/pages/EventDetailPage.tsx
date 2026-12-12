import {
  EVENT_FORMAT_LABELS,
  EVENT_TYPE_LABELS,
  type EventDetailDto,
} from '@festos/shared';
import { Calendar, CheckCircle2, Clock, ExternalLink, MapPin, Ticket, Users } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiClientError } from '../api/client.js';
import { EventStatusBadge, RegistrationStatusBadge } from '../components/StatusBadge.js';
import { useAuth } from '../context/AuthContext.js';
import { formatDateRange, formatDateTime } from '../lib/format.js';

export function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [event, setEvent] = useState<EventDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    api.events
      .getBySlug(slug)
      .then((res) => {
        if (!cancelled) setEvent(res.event);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Event not found');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, user?.id]);

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    if (!slug) return;
    if (!user) {
      navigate(`/login?redirect=${encodeURIComponent(`/events/${slug}`)}`);
      return;
    }

    setSubmitting(true);
    setRegError(null);
    try {
      const res = await api.events.register(slug, { attendeeNote: note.trim() || null });
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              registeredCount: prev.registeredCount + 1,
              spotsRemaining:
                prev.spotsRemaining !== null ? Math.max(0, prev.spotsRemaining - 1) : null,
              viewerRegistration: res.registration,
            }
          : prev,
      );
      setNote('');
    } catch (err: unknown) {
      setRegError(
        err instanceof ApiClientError ? err.message : 'Could not complete registration',
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 text-center text-sm text-slate-500">
        Loading event details...
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-slate-900">Event unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{error ?? 'This event could not be found.'}</p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
        >
          Back to Explore
        </Link>
      </div>
    );
  }

  const viewerReg = event.viewerRegistration;
  const hasActivePass =
    viewerReg && (viewerReg.status === 'CONFIRMED' || viewerReg.status === 'ATTENDED');
  const isFull = event.spotsRemaining === 0;
  const isEnded = new Date(event.endsAt) <= new Date();
  const isDeadlinePassed =
    event.registrationDeadline !== null && new Date(event.registrationDeadline) < new Date();
  const canRegister =
    event.status === 'PUBLISHED' && !hasActivePass && !isFull && !isEnded && !isDeadlinePassed;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700">
                {EVENT_TYPE_LABELS[event.eventType]}
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">
                {EVENT_FORMAT_LABELS[event.format]}
              </span>
              {event.status !== 'PUBLISHED' && <EventStatusBadge status={event.status} />}
            </div>

            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{event.title}</h1>
            <p className="mt-2 text-base text-slate-600">{event.summary}</p>
            <p className="mt-3 text-sm text-slate-500">
              Hosted by{' '}
              <span className="font-medium text-slate-800">
                {event.organizer.organizationName || event.organizer.name}
              </span>
            </p>
          </div>

          <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 h-5 w-5 text-indigo-600" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Date &amp; Time
                </p>
                <p className="mt-0.5 text-sm font-medium text-slate-900">
                  {formatDateRange(event.startsAt, event.endsAt)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-indigo-600" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Location
                </p>
                {event.format === 'ONLINE' ? (
                  <p className="mt-0.5 text-sm font-medium text-slate-900">Online</p>
                ) : (
                  <p className="mt-0.5 text-sm font-medium text-slate-900">
                    {[event.venueName, event.city].filter(Boolean).join(', ') || 'Venue TBA'}
                    {event.address && (
                      <span className="block text-xs font-normal text-slate-500">
                        {event.address}
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">About this event</h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {event.description}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-semibold text-slate-900">Schedule</h2>
            {event.sessions.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">
                No individual sessions listed yet. Main event runs {formatDateRange(event.startsAt, event.endsAt)}.
              </p>
            ) : (
              <ol className="mt-4 space-y-4">
                {event.sessions.map((session) => (
                  <li
                    key={session.id}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-slate-900">{session.title}</h3>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDateRange(session.startsAt, session.endsAt)}
                      </span>
                    </div>
                    {(session.speakerOrHost || session.location) && (
                      <p className="mt-1 text-xs text-slate-600">
                        {[session.speakerOrHost, session.location].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {session.description && (
                      <p className="mt-2 text-sm text-slate-600">{session.description}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="sticky top-24 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-slate-400" />
                Attendance
              </span>
              <span className="font-semibold text-slate-900">
                {event.capacity === null
                  ? `${event.registeredCount} registered`
                  : `${event.registeredCount} / ${event.capacity}`}
              </span>
            </div>

            {event.registrationDeadline && (
              <p className="mt-2 text-xs text-slate-500">
                Register before {formatDateTime(event.registrationDeadline)}
              </p>
            )}

            <hr className="my-4 border-slate-100" />

            {hasActivePass ? (
              <div className="space-y-3">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    You are registered!
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-emerald-900">
                      {viewerReg.ticketCode}
                    </span>
                    <RegistrationStatusBadge status={viewerReg.status} />
                  </div>
                </div>

                {event.meetingUrl && (
                  <a
                    href={event.meetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Join online link
                  </a>
                )}

                <Link
                  to="/my-tickets"
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Ticket className="h-4 w-4" />
                  View QR Pass
                </Link>
              </div>
            ) : event.status !== 'PUBLISHED' ? (
              <p className="text-sm text-amber-700">
                This event is currently {event.status.toLowerCase()} and not open for registration.
              </p>
            ) : isEnded ? (
              <p className="text-sm text-slate-600">This event has ended.</p>
            ) : isDeadlinePassed ? (
              <p className="text-sm text-slate-600">Registration deadline has passed.</p>
            ) : isFull ? (
              <p className="text-sm font-medium text-rose-600">
                This event has reached full capacity.
              </p>
            ) : !user ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  Sign in or create a free account to claim your QR event pass.
                </p>
                <Link
                  to={`/login?redirect=${encodeURIComponent(`/events/${event.slug}`)}`}
                  className="block w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Sign in to Register
                </Link>
              </div>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label
                    htmlFor="attendeeNote"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Team / College / Role (optional)
                  </label>
                  <input
                    id="attendeeNote"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g., Team Pixel · CS Dept"
                    maxLength={240}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {regError && <p className="text-xs text-rose-600">{regError}</p>}

                <button
                  type="submit"
                  disabled={!canRegister || submitting}
                  className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Claiming pass...' : 'Register for Free'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
