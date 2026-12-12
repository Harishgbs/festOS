import { describe, expect, it } from 'vitest';
import {
  checkInSchema,
  createEventSchema,
  evaluateEventReadiness,
  listEventsQuerySchema,
  registerUserSchema,
  updateEventSchema,
} from '../src/index.js';

describe('@festos/shared schemas', () => {
  it('normalizes email and optional organizationName on register', () => {
    const parsed = registerUserSchema.parse({
      name: '  Aarav Mehta  ',
      email: 'AARAV@College.EDU ',
      password: 'password123',
      organizationName: '   ',
    });

    expect(parsed.name).toBe('Aarav Mehta');
    expect(parsed.email).toBe('aarav@college.edu');
    expect(parsed.organizationName).toBeUndefined();
  });

  it('rejects in-person event without venueName or city', () => {
    const result = createEventSchema.safeParse({
      title: 'TechFest 2026',
      summary: 'Annual college festival and innovation showcase.',
      description: 'Three days of engineering competitions, demos, and music.',
      eventType: 'COLLEGE_FEST',
      format: 'IN_PERSON',
      startsAt: '2026-12-15T09:00:00Z',
      endsAt: '2026-12-15T18:00:00Z',
    });

    expect(result.success).toBe(false);
  });

  it('rejects online event without meetingUrl', () => {
    const result = createEventSchema.safeParse({
      title: 'Global Hack Night',
      summary: 'Build a live product in 24 hours online.',
      description: 'Open remote hackathon with live demos and judging.',
      eventType: 'HACKATHON',
      format: 'ONLINE',
      startsAt: '2026-12-15T09:00:00Z',
      endsAt: '2026-12-16T09:00:00Z',
    });

    expect(result.success).toBe(false);
  });

  it('accepts valid hybrid event with sessions', () => {
    const parsed = createEventSchema.parse({
      title: 'FestOS Campus Hack',
      summary: 'Build event tech with campus teams and mentors.',
      description: 'Full weekend hackathon with opening keynote and final pitch.',
      eventType: 'HACKATHON',
      format: 'HYBRID',
      venueName: 'Main Auditorium',
      city: 'Bengaluru',
      meetingUrl: 'https://meet.example.com/festos',
      startsAt: '2026-12-15T09:00:00Z',
      endsAt: '2026-12-16T18:00:00Z',
      capacity: 150,
      sessions: [
        {
          title: 'Opening Keynote',
          location: 'Auditorium',
          startsAt: '2026-12-15T09:30:00Z',
          endsAt: '2026-12-15T10:30:00Z',
        },
      ],
    });

    expect(parsed.capacity).toBe(150);
    expect(parsed.sessions).toHaveLength(1);
  });

  it('normalizes check-in ticket codes to uppercase', () => {
    const parsed = checkInSchema.parse({
      ticketCode: ' fst-ab12-cd34 ',
      method: 'QR_SCAN',
    });

    expect(parsed.ticketCode).toBe('FST-AB12-CD34');
    expect(parsed.method).toBe('QR_SCAN');
  });

  it('defaults upcoming filter to true in listEventsQuerySchema', () => {
    const parsed = listEventsQuerySchema.parse({});
    expect(parsed.upcoming).toBe(true);
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(12);
  });

  it('keeps omitted optional fields undefined in partial updateEventSchema', () => {
    const parsed = updateEventSchema.parse({ status: 'PUBLISHED' });
    expect(parsed.status).toBe('PUBLISHED');
    expect(parsed.venueName).toBeUndefined();
    expect(parsed.city).toBeUndefined();
    expect(parsed.meetingUrl).toBeUndefined();
  });

  it('rejects non-http(s) meetingUrl schemes like javascript:', () => {
    const result = createEventSchema.safeParse({
      title: 'Online Hack',
      summary: 'Remote hackathon with live judging.',
      description: 'Open remote hackathon with live demos and judging.',
      eventType: 'HACKATHON',
      format: 'ONLINE',
      meetingUrl: 'javascript:alert(1)',
      startsAt: '2026-12-15T09:00:00Z',
      endsAt: '2026-12-16T09:00:00Z',
    });
    expect(result.success).toBe(false);
  });

  it('flags out-of-bounds sessions and missing venue in evaluateEventReadiness', () => {
    const report = evaluateEventReadiness({
      title: 'Campus Hack',
      summary: 'Build event tech in 24 hours.',
      description: 'Full campus hackathon with workshops, mentoring, and demos.',
      format: 'IN_PERSON',
      venueName: '',
      city: '',
      startsAt: '2026-12-18T09:00:00Z',
      endsAt: '2026-12-19T09:00:00Z',
      sessions: [
        {
          title: 'Late Pitch',
          startsAt: '2026-12-19T08:00:00Z',
          endsAt: '2026-12-19T12:00:00Z',
        },
      ],
    });

    expect(report.ready).toBe(false);
    expect(report.blockers.map((b) => b.id)).toContain('location');
    expect(report.blockers.map((b) => b.id)).toContain('sessions');
  });

  it('marks complete event with valid sessions as ready', () => {
    const report = evaluateEventReadiness(
      {
        title: 'Sarvagnya TechFest',
        summary: 'Annual college festival and engineering showcase.',
        description: 'Competitions, workshops, and live project demos for students.',
        format: 'IN_PERSON',
        venueName: 'Main Auditorium',
        city: 'Bengaluru',
        address: 'MG Road, Bengaluru',
        startsAt: '2026-12-18T09:00:00Z',
        endsAt: '2026-12-18T18:00:00Z',
        registrationDeadline: '2026-12-17T23:59:00Z',
        capacity: 200,
        sessions: [
          {
            title: 'Opening Keynote',
            startsAt: '2026-12-18T09:30:00Z',
            endsAt: '2026-12-18T10:30:00Z',
          },
        ],
      },
      new Date('2026-12-12T10:00:00Z'),
    );

    expect(report.ready).toBe(true);
    expect(report.blockers).toHaveLength(0);
    expect(report.warnings).toHaveLength(0);
  });
});
