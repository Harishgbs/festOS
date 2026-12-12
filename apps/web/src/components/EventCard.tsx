import { EVENT_FORMAT_LABELS, EVENT_TYPE_LABELS, type EventSummaryDto } from '@festos/shared';
import { ArrowRight, Calendar, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateRange } from '../lib/format.js';
import { EventBanner } from './ui/EventBanner.js';

export function EventCard({
  event,
  to,
  isSample = false,
  featured = false,
}: {
  event: EventSummaryDto;
  to?: string;
  isSample?: boolean;
  featured?: boolean;
}) {
  const destination = to ?? `/events/${event.slug}`;
  const locationText =
    event.format === 'ONLINE'
      ? 'Online stream'
      : [event.venueName, event.city].filter(Boolean).join(', ') || 'Venue TBA';

  const isEnded = new Date(event.endsAt) <= new Date();
  const isDeadlinePassed =
    event.registrationDeadline !== null && new Date(event.registrationDeadline) < new Date();
  const isFull = event.spotsRemaining === 0;

  let availabilityLabel = `${event.registeredCount} registered`;
  let availabilityTone = 'text-slate-600';
  if (event.status === 'CANCELLED') {
    availabilityLabel = 'Cancelled';
    availabilityTone = 'text-rose-600';
  } else if (isEnded) {
    availabilityLabel = 'Event ended';
    availabilityTone = 'text-slate-500';
  } else if (isFull) {
    availabilityLabel = 'Sold out';
    availabilityTone = 'text-rose-600';
  } else if (isDeadlinePassed) {
    availabilityLabel = 'Registration closed';
    availabilityTone = 'text-amber-700';
  } else if (event.capacity !== null && event.spotsRemaining !== null) {
    availabilityLabel = `${event.spotsRemaining} of ${event.capacity} spots left`;
    availabilityTone = event.spotsRemaining <= 10 ? 'text-amber-700 font-medium' : 'text-emerald-700 font-medium';
  }

  return (
    <Link
      to={destination}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md ${
        featured ? 'border-indigo-200 ring-1 ring-indigo-500/10' : 'border-slate-200'
      }`}
    >
      <div className="relative">
        <EventBanner
          title={event.title}
          eventType={event.eventType}
          bannerUrl={event.bannerUrl}
          className={featured ? 'h-44' : 'h-36'}
          compact
        />
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          {isSample && (
            <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow-xs">
              Sample Preview
            </span>
          )}
          <span className="rounded-full bg-slate-950/70 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
            {EVENT_FORMAT_LABELS[event.format]}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-indigo-600">
            {EVENT_TYPE_LABELS[event.eventType]}
          </span>
          <span className="truncate text-slate-400">
            {event.organizer.organizationName || event.organizer.name}
          </span>
        </div>

        <h3 className="mt-1.5 line-clamp-2 font-display text-lg font-bold tracking-tight text-slate-900 transition-colors group-hover:text-indigo-600">
          {event.title}
        </h3>
        <p className="mt-1.5 flex-1 line-clamp-2 text-sm text-slate-600">{event.summary}</p>

        <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            <span className="truncate">{formatDateRange(event.startsAt, event.endsAt)}</span>
          </div>
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
            <span className="truncate">{locationText}</span>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className={`inline-flex items-center gap-1.5 ${availabilityTone}`}>
              <Users className="h-3.5 w-3.5 shrink-0" />
              {availabilityLabel}
            </span>
            <span className="inline-flex items-center gap-1 font-semibold text-indigo-600 group-hover:translate-x-0.5 transition-transform">
              View Event
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
