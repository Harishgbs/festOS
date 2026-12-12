import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EventDetailView } from '../components/EventDetailView.js';
import { TicketPassModal } from '../components/TicketPassModal.js';
import { SAMPLE_EVENTS } from '../data/sampleEvents.js';

export function SampleEventPage() {
  const { slug } = useParams<{ slug: string }>();
  const [showTicket, setShowTicket] = useState(false);

  const sample = SAMPLE_EVENTS.find((e) => e.slug === slug);

  if (!sample) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <h1 className="font-display text-xl font-bold text-slate-900">
            Sample event not found
          </h1>
          <Link
            to="/"
            className="mt-5 inline-block rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Back to Explore
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <EventDetailView
        event={sample}
        isSample
        isAuthenticated={false}
        onOpenTicket={() => setShowTicket(true)}
      />
      {showTicket && (
        <TicketPassModal
          ticket={{
            id: `sample-pass-${sample.id}`,
            eventId: sample.id,
            userId: 'sample-visitor',
            ticketCode: 'FST-SMPL-DEMO',
            status: 'CONFIRMED',
            attendeeNote: 'Sample Pass Preview',
            registeredAt: '2026-12-12T09:00:00.000Z',
            cancelledAt: null,
            checkedInAt: null,
            checkIn: null,
            event: {
              ...sample,
              address: sample.address,
              meetingUrl: sample.meetingUrl,
            },
          }}
          attendeeName="Sample Student"
          isSample
          onClose={() => setShowTicket(false)}
        />
      )}
    </>
  );
}
