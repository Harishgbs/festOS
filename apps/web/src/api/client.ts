import type {
  ApiErrorBody,
  AttendeesResponse,
  AuthResponse,
  CheckInInput,
  CreateEventInput,
  CreateRegistrationInput,
  EventDetailDto,
  EventSessionDto,
  EventSessionInput,
  LoginUserInput,
  MyTicketDto,
  OrganizerEventSummaryDto,
  PaginatedEventsResponse,
  RegisterUserInput,
  RegistrationDto,
  UpdateEventInput,
  UserPublic,
  AttendeeDto,
} from '@festos/shared';

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ?? '';
const TOKEN_STORAGE_KEY = 'festos_token';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let payload: ApiErrorBody | null = null;
    try {
      payload = (await res.json()) as ApiErrorBody;
    } catch {
      payload = null;
    }
    throw new ApiClientError(
      res.status,
      payload?.error?.code ?? 'REQUEST_FAILED',
      payload?.error?.message ?? `Request failed (${res.status})`,
    );
  }

  return (await res.json()) as T;
}

export const api = {
  auth: {
    register(data: RegisterUserInput): Promise<AuthResponse> {
      return request('/api/auth/register', { method: 'POST', body: JSON.stringify(data) });
    },
    login(data: LoginUserInput): Promise<AuthResponse> {
      return request('/api/auth/login', { method: 'POST', body: JSON.stringify(data) });
    },
    me(): Promise<{ user: UserPublic }> {
      return request('/api/auth/me');
    },
  },
  events: {
    list(params: Record<string, string | number | boolean | undefined>): Promise<PaginatedEventsResponse> {
      const search = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '') {
          search.set(k, String(v));
        }
      }
      const qs = search.toString();
      return request(`/api/events${qs ? `?${qs}` : ''}`);
    },
    getBySlug(slug: string): Promise<{ event: EventDetailDto }> {
      return request(`/api/events/${encodeURIComponent(slug)}`);
    },
    register(slug: string, data: CreateRegistrationInput = { attendeeNote: null }): Promise<{ registration: RegistrationDto }> {
      return request(`/api/events/${encodeURIComponent(slug)}/register`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
  },
  registrations: {
    myTickets(): Promise<{ tickets: MyTicketDto[] }> {
      return request('/api/registrations/me');
    },
    cancel(id: string): Promise<{ registration: RegistrationDto }> {
      return request(`/api/registrations/${encodeURIComponent(id)}/cancel`, {
        method: 'POST',
      });
    },
  },
  organizer: {
    listEvents(): Promise<{ events: OrganizerEventSummaryDto[] }> {
      return request('/api/organizer/events');
    },
    createEvent(data: CreateEventInput): Promise<{ event: EventDetailDto }> {
      return request('/api/organizer/events', { method: 'POST', body: JSON.stringify(data) });
    },
    getEvent(id: string): Promise<{ event: EventDetailDto }> {
      return request(`/api/organizer/events/${encodeURIComponent(id)}`);
    },
    updateEvent(id: string, data: UpdateEventInput): Promise<{ event: EventDetailDto }> {
      return request(`/api/organizer/events/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    },
    replaceSessions(id: string, sessions: EventSessionInput[]): Promise<{ sessions: EventSessionDto[] }> {
      return request(`/api/organizer/events/${encodeURIComponent(id)}/sessions`, {
        method: 'PUT',
        body: JSON.stringify({ sessions }),
      });
    },
    listAttendees(
      id: string,
      params: { q?: string; status?: string } = {},
    ): Promise<AttendeesResponse> {
      const search = new URLSearchParams();
      if (params.q) search.set('q', params.q);
      if (params.status) search.set('status', params.status);
      const qs = search.toString();
      return request(`/api/organizer/events/${encodeURIComponent(id)}/attendees${qs ? `?${qs}` : ''}`);
    },
    async downloadAttendeesCsv(id: string, slug: string): Promise<void> {
      const token = getStoredToken();
      const res = await fetch(
        `${API_BASE}/api/organizer/events/${encodeURIComponent(id)}/attendees/export`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      if (!res.ok) {
        throw new ApiClientError(res.status, 'EXPORT_FAILED', 'Could not export attendees CSV');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-attendees.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    checkIn(id: string, data: CheckInInput): Promise<{ attendee: AttendeeDto }> {
      return request(`/api/organizer/events/${encodeURIComponent(id)}/check-in`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
  },
};
