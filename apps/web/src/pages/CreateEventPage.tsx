import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { EventForm } from '../components/EventForm.js';

export function CreateEventPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Create Event</h1>
          <p className="mt-1 text-sm text-slate-600">
            Launch a college fest, hackathon, conference, or community event.
          </p>
        </div>
        <Link to="/organizer" className="text-sm font-medium text-slate-600 hover:text-slate-900">
          ← Back to Studio
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <EventForm
          submitLabel="Create Event"
          onSubmit={async (payload) => {
            const res = await api.organizer.createEvent(payload);
            navigate(`/organizer/events/${res.event.id}`);
          }}
        />
      </div>
    </div>
  );
}
