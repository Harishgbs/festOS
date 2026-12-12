import { EVENT_FORMAT_LABELS, EVENT_TYPE_LABELS, type EventSummaryDto } from '@festos/shared';
import { Calendar, MapPin, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateRange } from '../lib/format.js';

export function EventCard({ event }: { event: EventSummaryDto }) {
  const locationText =
    event.format === 'ONLINE'
      ? 'Online event'
      : [event.venueName, event.city].filter(Boolean).join(', ') || 'Venue TBA';

  return (
    <Link
      to={`/events/${event.slug}`}
      className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2 text-xs font-medium">
        <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-indigo-700">
          {EVENT_TYPE_LABELS[event.eventType]}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
          {EVENT_FORMAT_LABELS[event.format]}
        </span>
      </div>

      <h3 className="mt-3 text-lg font-semibold text-slate-900 group-hover:text-indigo-600 line-clamp-2">
        {event.title}
      </h3>
      <p className="mt-1.5 text-sm text-slate-600 line-clamp-2 flex-1">{event.summary}</p>

      <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <div className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{formatDateRange(event.startsAt, event.endsAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{locationText}</span>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-slate-400" />
            {event.capacity === null
              ? `${event.registeredCount} registered`
              : event.spotsRemaining === 0
                ? 'Full capacity'
                : `${event.spotsRemaining} of ${event.capacity} spots left`}
          </span>
          <span className="font-medium text-indigo-600 group-hover:underline">View →</span>
        </div>
      </div>
    </Link>
  );
}
