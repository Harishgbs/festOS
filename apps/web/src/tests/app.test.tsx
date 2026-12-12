import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App.js';
import { AuthProvider } from '../context/AuthContext.js';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('FestOS web flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders public Explore page and filters events', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        events: [
          {
            id: 'ev-1',
            slug: 'campus-hack-2026',
            title: 'Campus Hack 2026',
            summary: '24-hour college hackathon on campus.',
            eventType: 'HACKATHON',
            format: 'IN_PERSON',
            status: 'PUBLISHED',
            venueName: 'Main Hall',
            city: 'Pune',
            startsAt: '2026-12-18T09:00:00.000Z',
            endsAt: '2026-12-19T09:00:00.000Z',
            registrationDeadline: null,
            capacity: 100,
            registeredCount: 25,
            spotsRemaining: 75,
            bannerUrl: null,
            organizer: { id: 'u1', name: 'ACM Club', organizationName: 'COEP' },
          },
        ],
        pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Campus Hack 2026')).toBeInTheDocument();
    expect(screen.getByText('75 of 100 spots left')).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Hackathon' }));
    await waitFor(() => {
      const lastUrl = String(fetchMock.mock.calls.at(-1)?.[0]);
      expect(lastUrl).toContain('eventType=HACKATHON');
    });
  });

  it('allows authenticated participant to open QR pass modal on My Passes', async () => {
    localStorage.setItem('festos_token', 'test-jwt-token');

    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            user: {
              id: 'u-part',
              name: 'Diya Rao',
              email: 'diya@college.edu',
              organizationName: 'MIT',
              createdAt: '2026-12-12T00:00:00.000Z',
            },
          }),
        );
      }
      if (url.endsWith('/api/registrations/me')) {
        return Promise.resolve(
          jsonResponse({
            tickets: [
              {
                id: 'reg-1',
                eventId: 'ev-1',
                userId: 'u-part',
                ticketCode: 'FST-ABCD-2345',
                status: 'CONFIRMED',
                attendeeNote: 'Team Rocket',
                registeredAt: '2026-12-12T08:00:00.000Z',
                cancelledAt: null,
                checkedInAt: null,
                event: {
                  id: 'ev-1',
                  slug: 'campus-hack-2026',
                  title: 'Campus Hack 2026',
                  summary: '24-hour college hackathon on campus.',
                  eventType: 'HACKATHON',
                  format: 'IN_PERSON',
                  status: 'PUBLISHED',
                  venueName: 'Main Hall',
                  city: 'Pune',
                  address: null,
                  meetingUrl: null,
                  startsAt: '2026-12-18T09:00:00.000Z',
                  endsAt: '2026-12-19T09:00:00.000Z',
                  registrationDeadline: null,
                  capacity: 100,
                  registeredCount: 25,
                  spotsRemaining: 75,
                  bannerUrl: null,
                  organizer: { id: 'u1', name: 'ACM Club', organizationName: 'COEP' },
                },
              },
            ],
          }),
        );
      }
      return Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/my-tickets']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Campus Hack 2026')).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /show qr pass/i }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText('FST-ABCD-2345').length).toBeGreaterThanOrEqual(1);
  });

  it('supports manual ticket code check-in on Organizer Check-In Desk', async () => {
    localStorage.setItem('festos_token', 'org-jwt-token');

    const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/api/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            user: {
              id: 'u-org',
              name: 'Harish',
              email: 'harish@festos.dev',
              organizationName: 'FestOS',
              createdAt: '2026-12-12T00:00:00.000Z',
            },
          }),
        );
      }
      if (url.endsWith('/api/organizer/events/ev-1')) {
        return Promise.resolve(
          jsonResponse({
            event: {
              id: 'ev-1',
              slug: 'campus-hack-2026',
              title: 'Campus Hack 2026',
              summary: '24-hour college hackathon on campus.',
              description: 'Full description for Campus Hack 2026.',
              eventType: 'HACKATHON',
              format: 'IN_PERSON',
              status: 'PUBLISHED',
              venueName: 'Main Hall',
              city: 'Pune',
              address: null,
              meetingUrl: null,
              startsAt: '2026-12-18T09:00:00.000Z',
              endsAt: '2026-12-19T09:00:00.000Z',
              registrationDeadline: null,
              capacity: 100,
              registeredCount: 1,
              spotsRemaining: 99,
              bannerUrl: null,
              organizer: { id: 'u-org', name: 'Harish', organizationName: 'FestOS' },
              sessions: [],
              viewerRegistration: null,
              createdAt: '2026-12-12T00:00:00.000Z',
              updatedAt: '2026-12-12T00:00:00.000Z',
            },
          }),
        );
      }
      if (url.includes('/api/organizer/events/ev-1/attendees')) {
        return Promise.resolve(
          jsonResponse({
            event: { id: 'ev-1', title: 'Campus Hack 2026', capacity: 100 },
            stats: { totalConfirmed: 1, totalAttended: 0, totalCancelled: 0, spotsRemaining: 99 },
            attendees: [],
          }),
        );
      }
      if (url.endsWith('/api/organizer/events/ev-1/check-in') && init?.method === 'POST') {
        return Promise.resolve(
          jsonResponse({
            attendee: {
              id: 'reg-1',
              eventId: 'ev-1',
              userId: 'u-part',
              ticketCode: 'FST-ABCD-2345',
              status: 'ATTENDED',
              attendeeNote: 'Team Rocket',
              registeredAt: '2026-12-12T08:00:00.000Z',
              cancelledAt: null,
              checkedInAt: '2026-12-12T09:00:00.000Z',
              user: {
                id: 'u-part',
                name: 'Diya Rao',
                email: 'diya@college.edu',
                organizationName: 'MIT',
              },
            },
          }),
        );
      }
      return Promise.resolve(jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404));
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <MemoryRouter initialEntries={['/organizer/events/ev-1']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Check-In Desk' }));

    const input = await screen.findByLabelText('Ticket code');
    await user.type(input, 'fst-abcd-2345');
    await user.click(screen.getByRole('button', { name: 'Check In' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Checked in Diya Rao (FST-ABCD-2345)',
    );
  });
});
