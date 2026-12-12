import {
  EVENT_FORMAT_LABELS,
  EVENT_TYPE_LABELS,
  type EventDetailDto,
} from '@festos/shared';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  QrCode,
  Share2,
  Ticket,
  Users,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { downloadEventIcs, getGoogleMapsUrl, shareEventLink } from '../lib/arrival.js';
import { formatDateRange, formatDateTime } from '../lib/format.js';
import { EventStatusBadge, RegistrationStatusBadge } from './StatusBadge.js';
import { EventBanner } from './ui/EventBanner.js';
import { useToast } from './ui/ToastContext.js';

export function EventDetailView({
  event,
  isSample = false,
  isAuthenticated,
  onRegister,
  submitting = false,
  regError = null,
  onOpenTicket,
}: {
  event: EventDetailDto;
  isSample?: boolean;
  isAuthenticated: boolean;
  onRegister?: (attendeeNote: string | null) => Promise<void>;
  submitting?: boolean;
  regError?: string | null;
  onOpenTicket?: () => void;
}) {
  const { notify } = useToast();
  const [note, setNote] = useState('');

  const viewerReg = event.viewerRegistration;
  const hasActivePass =
    viewerReg && (viewerReg.status === 'CONFIRMED' || viewerReg.status === 'ATTENDED');
  const isFull = event.spotsRemaining === 0;
  const isCancelled = event.status === 'CANCELLED';
  const isDraft = event.status === 'DRAFT';
  const isEnded = new Date(event.endsAt) <= new Date();
  const isDeadlinePassed =
    event.registrationDeadline !== null && new Date(event.registrationDeadline) < new Date();
  const canRegister =
    !isSample &&
    event.status === 'PUBLISHED' &&
    !hasActivePass &&
    !isFull &&
    !isEnded &&
    !isDeadlinePassed;

  const mapsUrl = event.format === 'ONLINE' ? null : getGoogleMapsUrl(event);
  const locationText =
    event.format === 'ONLINE'
      ? 'Online Event'
      : [event.venueName, event.city].filter(Boolean).join(', ') || 'Venue TBA';

  const capacityPercent =
    event.capacity && event.capacity > 0
      ? Math.min(100, Math.round((event.registeredCount / event.capacity) * 100))
      : null;

  async function handleShare() {
    const shareUrl = window.location.href;
    const result = await shareEventLink({
      title: event.title,
      text: event.summary,
      url: shareUrl,
    });
    if (result === 'copied') {
      notify({
        variant: 'success',
        title: 'Event link copied',
        description: 'Share it with participants or your campus group.',
      });
    } else if (result === 'shared') {
      notify({ variant: 'success', title: 'Event shared' });
    } else {
      notify({ variant: 'error', title: 'Could not copy link automatically' });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onRegister) return;
    await onRegister(note.trim() || null);
    setNote('');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <Link to="/" className="font-medium hover:text-slate-900">
          ← Back to Explore Events
        </Link>
        {isSample && (
          <span className="rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-900">
            Sample Preview · Demo Data Only
          </span>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="relative">
          <EventBanner
            title={event.title}
            eventType={event.eventType}
            bannerUrl={event.bannerUrl}
            className="h-52 sm:h-64"
            compact
          />
          <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2 sm:left-6 sm:top-6">
            <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-indigo-700 shadow-xs">
              {EVENT_TYPE_LABELS[event.eventType]}
            </span>
            <span className="rounded-full bg-slate-950/75 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
              {EVENT_FORMAT_LABELS[event.format]}
            </span>
            {event.status !== 'PUBLISHED' && <EventStatusBadge status={event.status} />}
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="max-w-3xl">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                {event.title}
              </h1>
              <p className="mt-2 text-base text-slate-600">{event.summary}</p>
              <p className="mt-3 text-sm text-slate-500">
                Organized by{' '}
                <span className="font-semibold text-slate-900">
                  {event.organizer.organizationName || event.organizer.name}
                </span>
                {event.organizer.organizationName &&
                  event.organizer.name !== event.organizer.organizationName && (
                    <span> ({event.organizer.name})</span>
                  )}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadEventIcs(event);
                  notify({ variant: 'success', title: 'Calendar file downloaded (.ics)' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <CalendarPlus className="h-4 w-4 text-indigo-600" />
                Add to Calendar
              </button>
              {mapsUrl && (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <Navigation className="h-4 w-4 text-indigo-600" />
                  Get Directions
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Share2 className="h-4 w-4 text-indigo-600" />
                Share
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Calendar className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Date &amp; Time
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {formatDateRange(event.startsAt, event.endsAt)}
                </p>
                {event.registrationDeadline && (
                  <p className="mt-1 text-xs text-slate-500">
                    Register before {formatDateTime(event.registrationDeadline)}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Venue &amp; Location
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">{locationText}</p>
                {event.address && (
                  <p className="mt-0.5 text-xs text-slate-500">{event.address}</p>
                )}
                {mapsUrl && (
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Open in Google Maps →
                  </a>
                )}
              </div>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold text-slate-950">About this event</h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {event.description}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-slate-950">
                Schedule &amp; Sessions
              </h2>
              <span className="text-xs font-medium text-slate-500">
                {event.sessions.length} {event.sessions.length === 1 ? 'session' : 'sessions'}
              </span>
            </div>
            {event.sessions.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No individual sessions listed yet. Main event runs {formatDateRange(event.startsAt, event.endsAt)}.
              </p>
            ) : (
              <ol className="mt-4 space-y-3">
                {event.sessions.map((session, idx) => (
                  <li
                    key={session.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
                          {idx + 1}
                        </span>
                        <h3 className="font-semibold text-slate-900">{session.title}</h3>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDateRange(session.startsAt, session.endsAt)}
                      </span>
                    </div>
                    {(session.speakerOrHost || session.location) && (
                      <p className="mt-1.5 pl-8 text-xs font-medium text-slate-600">
                        {[session.speakerOrHost, session.location].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    {session.description && (
                      <p className="mt-2 pl-8 text-sm text-slate-600">{session.description}</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
                <Users className="h-4 w-4 text-indigo-600" />
                Capacity
              </span>
              <span className="font-bold text-slate-950">
                {event.capacity === null
                  ? `${event.registeredCount} registered`
                  : `${event.registeredCount} / ${event.capacity}`}
              </span>
            </div>

            {capacityPercent !== null && (
              <div className="mt-2.5">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isFull ? 'bg-rose-500' : 'bg-indigo-600'
                    }`}
                    style={{ width: `${capacityPercent}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {isFull
                    ? 'All spots are currently filled.'
                    : `${event.spotsRemaining} spots remaining`}
                </p>
              </div>
            )}

            <hr className="my-5 border-slate-100" />

            {isSample ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
                  This is a sample preview event. Preview the attendee digital QR pass below without signing up.
                </div>
                <button
                  type="button"
                  onClick={onOpenTicket}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <QrCode className="h-4 w-4" />
                  Preview Sample QR Ticket
                </button>
                <Link
                  to="/organizer/events/new"
                  className="block w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Create a Real Event
                </Link>
              </div>
            ) : hasActivePass ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    You are registered!
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-950">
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
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="h-4 w-4" />
                    Join Online Event
                  </a>
                )}

                <Link
                  to="/my-tickets"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  <Ticket className="h-4 w-4" />
                  View Digital QR Ticket
                </Link>
              </div>
            ) : isCancelled ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                This event has been cancelled by the organizer.
              </div>
            ) : isDraft ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                Draft preview — publish this event from Organizer Studio to open registration.
              </div>
            ) : isEnded ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                This event has already ended.
              </div>
            ) : isDeadlinePassed ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                Registration deadline has passed.
              </div>
            ) : isFull ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-rose-700">
                This event has reached full capacity.
              </div>
            ) : !isAuthenticated ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  Sign in or create a free FestOS account to claim your instant QR ticket.
                </p>
                <Link
                  to={`/login?redirect=${encodeURIComponent(`/events/${event.slug}`)}`}
                  className="block w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  Sign in to Register
                </Link>
                <Link
                  to={`/register?redirect=${encodeURIComponent(`/events/${event.slug}`)}`}
                  className="block w-full rounded-xl border border-slate-300 px-4 py-2.5 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Create Free Account
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label
                    htmlFor="attendeeNote"
                    className="block text-xs font-semibold text-slate-700"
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
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {regError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {regError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={!canRegister || submitting}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? 'Issuing QR Ticket...' : 'Register & Get QR Ticket'}
                </button>
              </form>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
