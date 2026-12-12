import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { EventForm } from '../components/EventForm.js';
import { useToast } from '../components/ui/ToastContext.js';

export function CreateEventPage() {
  const navigate = useNavigate();
  const { notify } = useToast();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-950">Create Event</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure your college fest, hackathon, conference, or meetup and check readiness before publishing.
          </p>
        </div>
        <Link to="/organizer" className="text-sm font-semibold text-slate-600 hover:text-slate-900">
          ← Back to Studio
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <EventForm
          submitLabel="Create Event"
          onSubmit={async (payload) => {
            const res = await api.organizer.createEvent(payload);
            notify({
              variant: 'success',
              title: 'Event created',
              description:
                res.event.status === 'PUBLISHED'
                  ? 'Your event is now live on Explore.'
                  : 'Saved as draft.',
            });
            navigate(`/organizer/events/${res.event.id}`);
          }}
        />
      </div>
    </div>
  );
}
