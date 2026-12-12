import type { EventDetailDto } from '@festos/shared';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, ApiClientError } from '../api/client.js';
import { EventDetailView } from '../components/EventDetailView.js';
import { useToast } from '../components/ui/ToastContext.js';
import { useAuth } from '../context/AuthContext.js';

export function EventDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const { notify } = useToast();

  const [event, setEvent] = useState<EventDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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

  async function handleRegister(attendeeNote: string | null) {
    if (!slug) return;
    setSubmitting(true);
    setRegError(null);
    try {
      const res = await api.events.register(slug, { attendeeNote });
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
      notify({
        variant: 'success',
        title: 'Registration confirmed!',
        description: `Your pass code is ${res.registration.ticketCode}.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof ApiClientError ? err.message : 'Could not complete registration';
      setRegError(msg);
      notify({ variant: 'error', title: 'Registration failed', description: msg });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="h-60 animate-pulse rounded-2xl bg-slate-200 lg:col-span-2" />
          <div className="h-60 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <h1 className="font-display text-xl font-bold text-slate-900">Event unavailable</h1>
          <p className="mt-2 text-sm text-slate-600">{error ?? 'This event could not be found.'}</p>
          <Link
            to="/"
            className="mt-6 inline-block rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Back to Explore
          </Link>
        </div>
      </div>
    );
  }

  return (
    <EventDetailView
      event={event}
      isAuthenticated={Boolean(user)}
      onRegister={handleRegister}
      submitting={submitting}
      regError={regError}
    />
  );
}
