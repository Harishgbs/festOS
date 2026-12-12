import type { EventFormat, EventType } from './enums.js';

export interface ReadinessSessionCandidate {
  title: string;
  startsAt: Date | string;
  endsAt: Date | string;
}

export interface ReadinessEventCandidate {
  title: string;
  summary: string;
  description: string;
  eventType?: EventType;
  format: EventFormat;
  venueName?: string | null;
  city?: string | null;
  address?: string | null;
  meetingUrl?: string | null;
  startsAt: Date | string;
  endsAt: Date | string;
  registrationDeadline?: Date | string | null;
  capacity?: number | null;
  bannerUrl?: string | null;
  sessions?: ReadinessSessionCandidate[];
}

export interface ReadinessCheckItem {
  id: string;
  label: string;
  detail: string;
  status: 'pass' | 'blocker' | 'warning';
}

export interface EventReadinessReport {
  ready: boolean;
  checks: ReadinessCheckItem[];
  blockers: ReadinessCheckItem[];
  warnings: ReadinessCheckItem[];
  passed: ReadinessCheckItem[];
}

function toValidDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function evaluateEventReadiness(
  input: ReadinessEventCandidate,
  now: Date = new Date(),
): EventReadinessReport {
  const checks: ReadinessCheckItem[] = [];

  const title = input.title.trim();
  if (title.length >= 3) {
    checks.push({
      id: 'title',
      label: 'Event title',
      detail: 'Title is clear and ready for discovery cards.',
      status: 'pass',
    });
  } else {
    checks.push({
      id: 'title',
      label: 'Event title',
      detail: 'Add an event title with at least 3 characters.',
      status: 'blocker',
    });
  }

  const summary = input.summary.trim();
  const description = input.description.trim();
  if (summary.length >= 10 && description.length >= 20) {
    checks.push({
      id: 'description',
      label: 'Summary & description',
      detail: 'Summary and description meet minimum length.',
      status: 'pass',
    });
  } else {
    const missing: string[] = [];
    if (summary.length < 10) missing.push('summary (10+ characters)');
    if (description.length < 20) missing.push('description (20+ characters)');
    checks.push({
      id: 'description',
      label: 'Summary & description',
      detail: `Provide a meaningful ${missing.join(' and ')}.`,
      status: 'blocker',
    });
  }

  const start = toValidDate(input.startsAt);
  const end = toValidDate(input.endsAt);
  if (start && end && end > start) {
    checks.push({
      id: 'dates',
      label: 'Event dates & times',
      detail: 'End time is after start time.',
      status: 'pass',
    });
  } else {
    checks.push({
      id: 'dates',
      label: 'Event dates & times',
      detail: 'Set valid start and end times where end time is after start time.',
      status: 'blocker',
    });
  }

  const deadline = toValidDate(input.registrationDeadline);
  if (!input.registrationDeadline) {
    checks.push({
      id: 'deadline',
      label: 'Registration deadline',
      detail: 'No cutoff set — registrations stay open until the event ends.',
      status: 'pass',
    });
  } else if (!deadline || (end && deadline > end)) {
    checks.push({
      id: 'deadline',
      label: 'Registration deadline',
      detail: 'Registration deadline must be valid and on or before the event end time.',
      status: 'blocker',
    });
  } else if (deadline < now) {
    checks.push({
      id: 'deadline',
      label: 'Registration deadline',
      detail: 'Registration deadline is already in the past; participants will see registration closed.',
      status: 'warning',
    });
  } else {
    checks.push({
      id: 'deadline',
      label: 'Registration deadline',
      detail: 'Registration deadline is set before event end.',
      status: 'pass',
    });
  }

  const needsPhysical = input.format === 'IN_PERSON' || input.format === 'HYBRID';
  const needsOnline = input.format === 'ONLINE' || input.format === 'HYBRID';
  const hasPhysical = Boolean(input.venueName?.trim() || input.city?.trim());
  const meetingUrl = input.meetingUrl?.trim() ?? '';
  const hasValidMeeting = meetingUrl.length > 0 && isValidHttpUrl(meetingUrl);

  if ((needsPhysical && !hasPhysical) || (needsOnline && !hasValidMeeting)) {
    const problems: string[] = [];
    if (needsPhysical && !hasPhysical) {
      problems.push('add a venue name or city');
    }
    if (needsOnline && !hasValidMeeting) {
      problems.push('add a valid http(s) meeting URL');
    }
    checks.push({
      id: 'location',
      label: 'Venue / online access',
      detail: `Location incomplete: ${problems.join(' and ')}.`,
      status: 'blocker',
    });
  } else if (needsPhysical && !input.address?.trim()) {
    checks.push({
      id: 'location',
      label: 'Venue / online access',
      detail: 'Venue/city set. Adding a street address enables accurate Google Maps directions.',
      status: 'warning',
    });
  } else {
    checks.push({
      id: 'location',
      label: 'Venue / online access',
      detail: 'Location details are ready for attendees.',
      status: 'pass',
    });
  }

  if (
    input.capacity === undefined ||
    input.capacity === null ||
    (Number.isInteger(input.capacity) && input.capacity > 0 && input.capacity <= 100000)
  ) {
    checks.push({
      id: 'capacity',
      label: 'Capacity setting',
      detail:
        input.capacity === null || input.capacity === undefined
          ? 'Unlimited capacity.'
          : `Capped at ${input.capacity} participants.`,
      status: 'pass',
    });
  } else {
    checks.push({
      id: 'capacity',
      label: 'Capacity setting',
      detail: 'Capacity must be a positive whole number (up to 100,000) or left blank.',
      status: 'blocker',
    });
  }

  const sessions = input.sessions ?? [];
  if (sessions.length === 0) {
    checks.push({
      id: 'sessions',
      label: 'Schedule sessions',
      detail: 'No individual sessions added yet (optional for single-session events).',
      status: 'warning',
    });
  } else {
    let sessionIssue: string | null = null;
    for (let i = 0; i < sessions.length; i++) {
      const s = sessions[i]!;
      const sStart = toValidDate(s.startsAt);
      const sEnd = toValidDate(s.endsAt);
      if (s.title.trim().length < 2) {
        sessionIssue = `Session #${i + 1} needs a title (2+ characters).`;
        break;
      }
      if (!sStart || !sEnd || sEnd <= sStart) {
        sessionIssue = `Session "${s.title || `#${i + 1}`}" must end after its start time.`;
        break;
      }
      if (start && end && (sStart < start || sEnd > end)) {
        sessionIssue = `Session "${s.title}" falls outside the main event start/end window.`;
        break;
      }
    }
    if (sessionIssue) {
      checks.push({
        id: 'sessions',
        label: 'Schedule sessions',
        detail: sessionIssue,
        status: 'blocker',
      });
    } else {
      checks.push({
        id: 'sessions',
        label: 'Schedule sessions',
        detail: `${sessions.length} session${sessions.length === 1 ? '' : 's'} fall cleanly within event hours.`,
        status: 'pass',
      });
    }
  }

  if (input.bannerUrl?.trim() && !isValidHttpUrl(input.bannerUrl.trim())) {
    checks.push({
      id: 'banner',
      label: 'Event banner URL',
      detail: 'Banner URL must start with http:// or https://.',
      status: 'blocker',
    });
  }

  const blockers = checks.filter((c) => c.status === 'blocker');
  const warnings = checks.filter((c) => c.status === 'warning');
  const passed = checks.filter((c) => c.status === 'pass');

  return {
    ready: blockers.length === 0,
    checks,
    blockers,
    warnings,
    passed,
  };
}
