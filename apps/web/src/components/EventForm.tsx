import {
  EVENT_FORMAT_LABELS,
  EVENT_FORMATS,
  EVENT_TYPE_LABELS,
  EVENT_TYPES,
  evaluateEventReadiness,
  type CreateEventInput,
  type EventFormat,
  type EventStatus,
  type EventType,
  type ReadinessSessionCandidate,
} from '@festos/shared';
import { useMemo, useState, type FormEvent } from 'react';
import { toDateTimeLocalValue } from '../lib/format.js';
import { ReadinessPanel } from './ReadinessPanel.js';
import { ConfirmDialog } from './ui/ConfirmDialog.js';
import { EventBanner } from './ui/EventBanner.js';

export interface EventFormInitialValues {
  title?: string;
  summary?: string;
  description?: string;
  eventType?: EventType;
  format?: EventFormat;
  status?: EventStatus;
  venueName?: string | null;
  city?: string | null;
  address?: string | null;
  meetingUrl?: string | null;
  startsAt?: string;
  endsAt?: string;
  registrationDeadline?: string | null;
  capacity?: number | null;
  bannerUrl?: string | null;
  sessions?: ReadinessSessionCandidate[];
}

function defaultStartEnd(): { start: string; end: string } {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  return {
    start: toDateTimeLocalValue(start.toISOString()),
    end: toDateTimeLocalValue(end.toISOString()),
  };
}

export function EventForm({
  initial,
  submitLabel,
  showStatusSelect = false,
  onSubmit,
}: {
  initial?: EventFormInitialValues;
  submitLabel: string;
  showStatusSelect?: boolean;
  onSubmit: (payload: CreateEventInput) => Promise<void>;
}) {
  const defaults = defaultStartEnd();

  const [title, setTitle] = useState(initial?.title ?? '');
  const [summary, setSummary] = useState(initial?.summary ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [eventType, setEventType] = useState<EventType>(initial?.eventType ?? 'COLLEGE_FEST');
  const [format, setFormat] = useState<EventFormat>(initial?.format ?? 'IN_PERSON');
  const [status, setStatus] = useState<EventStatus>(initial?.status ?? 'PUBLISHED');
  const [venueName, setVenueName] = useState(initial?.venueName ?? '');
  const [city, setCity] = useState(initial?.city ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [meetingUrl, setMeetingUrl] = useState(initial?.meetingUrl ?? '');
  const [bannerUrl, setBannerUrl] = useState(initial?.bannerUrl ?? '');
  const [startsAt, setStartsAt] = useState(
    initial?.startsAt ? toDateTimeLocalValue(initial.startsAt) : defaults.start,
  );
  const [endsAt, setEndsAt] = useState(
    initial?.endsAt ? toDateTimeLocalValue(initial.endsAt) : defaults.end,
  );
  const [registrationDeadline, setRegistrationDeadline] = useState(
    initial?.registrationDeadline ? toDateTimeLocalValue(initial.registrationDeadline) : '',
  );
  const [capacity, setCapacity] = useState(
    initial?.capacity !== undefined && initial?.capacity !== null ? String(initial.capacity) : '',
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  const readinessCandidate = useMemo(
    () => ({
      title,
      summary,
      description,
      eventType,
      format,
      venueName: venueName.trim() || null,
      city: city.trim() || null,
      address: address.trim() || null,
      meetingUrl: meetingUrl.trim() || null,
      bannerUrl: bannerUrl.trim() || null,
      startsAt,
      endsAt,
      registrationDeadline: registrationDeadline || null,
      capacity: capacity.trim() ? Number(capacity) : null,
      sessions: initial?.sessions ?? [],
    }),
    [
      title,
      summary,
      description,
      eventType,
      format,
      venueName,
      city,
      address,
      meetingUrl,
      bannerUrl,
      startsAt,
      endsAt,
      registrationDeadline,
      capacity,
      initial?.sessions,
    ],
  );

  const readiness = useMemo(
    () => evaluateEventReadiness(readinessCandidate),
    [readinessCandidate],
  );

  async function executeSubmit() {
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        title,
        summary,
        description,
        eventType,
        format,
        status,
        venueName: venueName.trim() || null,
        city: city.trim() || null,
        address: address.trim() || null,
        meetingUrl: meetingUrl.trim() || null,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        registrationDeadline: registrationDeadline ? new Date(registrationDeadline) : null,
        capacity: capacity.trim() ? Number(capacity) : null,
        bannerUrl: bannerUrl.trim() || null,
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save event');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (status === 'PUBLISHED' && !readiness.ready) {
      setError(readiness.blockers[0]?.detail ?? 'Resolve readiness blockers before publishing.');
      return;
    }
    if (status === 'CANCELLED' && initial?.status !== 'CANCELLED') {
      setConfirmCancelOpen(true);
      return;
    }
    await executeSubmit();
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="overflow-hidden rounded-xl border border-slate-200">
          <EventBanner
            title={title || 'Event Banner Preview'}
            eventType={eventType}
            bannerUrl={bannerUrl.trim() || null}
            className="h-32"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="ev-title" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Event Title
            </label>
            <input
              id="ev-title"
              type="text"
              required
              minLength={3}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Horizon TechFest & 24h Hackathon"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label htmlFor="ev-type" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Event Type
            </label>
            <select
              id="ev-type"
              value={eventType}
              onChange={(e) => setEventType(e.target.value as EventType)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {EVENT_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ev-format" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Format
            </label>
            <select
              id="ev-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as EventFormat)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {EVENT_FORMATS.map((f) => (
                <option key={f} value={f}>
                  {EVENT_FORMAT_LABELS[f]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ev-summary" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Short Summary
          </label>
          <input
            id="ev-summary"
            type="text"
            required
            minLength={10}
            maxLength={240}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="One-line overview shown on Explore cards"
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="ev-desc" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Description
          </label>
          <textarea
            id="ev-desc"
            required
            minLength={20}
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Tracks, eligibility, prizes, schedule highlights, and what participants should bring."
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label htmlFor="ev-banner" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Banner Image URL (optional — automatic category cover used if blank)
          </label>
          <input
            id="ev-banner"
            type="url"
            value={bannerUrl}
            onChange={(e) => setBannerUrl(e.target.value)}
            placeholder="https://images.unsplash.com/..."
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        {(format === 'IN_PERSON' || format === 'HYBRID') && (
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-venue" className="block text-xs font-semibold text-slate-700">
                Venue Name
              </label>
              <input
                id="ev-venue"
                type="text"
                value={venueName}
                onChange={(e) => setVenueName(e.target.value)}
                placeholder="Main Auditorium"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="ev-city" className="block text-xs font-semibold text-slate-700">
                City
              </label>
              <input
                id="ev-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Bengaluru"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ev-address" className="block text-xs font-semibold text-slate-700">
                Street Address / Campus Block (enables Google Maps directions)
              </label>
              <input
                id="ev-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="100 Feet Road, Campus Block B"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}

        {(format === 'ONLINE' || format === 'HYBRID') && (
          <div>
            <label htmlFor="ev-meeting" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Online Meeting / Stream URL
            </label>
            <input
              id="ev-meeting"
              type="url"
              required
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.example.com/festos"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ev-start" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Starts At
            </label>
            <input
              id="ev-start"
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ev-end" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Ends At
            </label>
            <input
              id="ev-end"
              type="datetime-local"
              required
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ev-deadline" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Registration Deadline (optional)
            </label>
            <input
              id="ev-deadline"
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="ev-capacity" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Capacity (leave blank for unlimited)
            </label>
            <input
              id="ev-capacity"
              type="number"
              min={1}
              max={100000}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              placeholder="e.g., 250"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        {showStatusSelect ? (
          <div>
            <label htmlFor="ev-status" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Visibility Status
            </label>
            <select
              id="ev-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as EventStatus)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="DRAFT">Draft (only visible to you)</option>
              <option value="PUBLISHED">Published (open to public)</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        ) : (
          <label className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={status === 'PUBLISHED'}
              onChange={(e) => setStatus(e.target.checked ? 'PUBLISHED' : 'DRAFT')}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Publish immediately on FestOS Explore
          </label>
        )}

        <ReadinessPanel candidate={readinessCandidate} />

        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {submitting ? 'Saving...' : submitLabel}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmCancelOpen}
        title="Mark this event as cancelled?"
        description="Participants will no longer be able to register, and existing ticket holders will see the event as cancelled."
        confirmLabel="Cancel Event"
        cancelLabel="Back to Edit"
        busy={submitting}
        onConfirm={() => {
          setConfirmCancelOpen(false);
          void executeSubmit();
        }}
        onCancel={() => setConfirmCancelOpen(false)}
      />
    </>
  );
}
