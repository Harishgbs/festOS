import type { AttendeeDto } from '@festos/shared';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  QrCode,
  StopCircle,
  UserCheck,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client.js';
import { formatDateTime } from '../lib/format.js';
import { useToast } from './ui/ToastContext.js';

interface CheckInFeedback {
  kind: 'success' | 'error';
  message: string;
  attendee?: AttendeeDto;
}

export function CheckInDesk({
  eventId,
  attendedCount = 0,
  activeCount = 0,
  onCheckedIn,
}: {
  eventId: string;
  attendedCount?: number;
  activeCount?: number;
  onCheckedIn: (attendee: AttendeeDto) => void;
}) {
  const { notify } = useToast();
  const [manualCode, setManualCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<CheckInFeedback | null>(null);
  const [recentCheckIns, setRecentCheckIns] = useState<AttendeeDto[]>([]);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<string>('');

  const attendancePercent =
    activeCount > 0 ? Math.min(100, Math.round((attendedCount / activeCount) * 100)) : 0;

  async function processCode(rawCode: string, method: 'QR_SCAN' | 'MANUAL_CODE') {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    setBusy(true);
    try {
      const res = await api.organizer.checkIn(eventId, { ticketCode: code, method });
      const msg = `Checked in ${res.attendee.user.name} (${res.attendee.ticketCode})`;
      setFeedback({
        kind: 'success',
        message: msg,
        attendee: res.attendee,
      });
      setRecentCheckIns((prev) => [res.attendee, ...prev.slice(0, 7)]);
      notify({ variant: 'success', title: 'Check-in confirmed', description: msg });
      onCheckedIn(res.attendee);
      if (method === 'MANUAL_CODE') {
        setManualCode('');
      }
    } catch (err: unknown) {
      const msg = err instanceof ApiClientError ? err.message : 'Check-in failed';
      setFeedback({
        kind: 'error',
        message: msg,
      });
      notify({ variant: 'error', title: 'Check-in blocked', description: msg });
    } finally {
      setBusy(false);
    }
  }

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    await processCode(manualCode, 'MANUAL_CODE');
  }

  async function stopScanner() {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setScanning(false);
    if (instance) {
      try {
        await instance.stop();
        instance.clear();
      } catch {
        // Ignore scanner teardown errors when already stopped.
      }
    }
  }

  async function startScanner() {
    setFeedback(null);
    try {
      setScanning(true);
      const scanner = new Html5Qrcode('festos-qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const normalized = decodedText.trim().toUpperCase();
          if (normalized && normalized !== lastScanRef.current) {
            lastScanRef.current = normalized;
            void processCode(normalized, 'QR_SCAN');
            setTimeout(() => {
              lastScanRef.current = '';
            }, 2500);
          }
        },
        () => {
          // Ignore per-frame decode misses.
        },
      );
    } catch (err: unknown) {
      setScanning(false);
      scannerRef.current = null;
      setFeedback({
        kind: 'error',
        message:
          err instanceof Error
            ? `Camera unavailable (${err.message}). Use manual pass code entry.`
            : 'Camera unavailable. Use manual pass code entry.',
      });
    }
  }

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="inline-flex items-center gap-2 font-semibold text-slate-900">
            <UserCheck className="h-4 w-4 text-emerald-600" />
            Live Gate Attendance
          </span>
          <span className="font-semibold text-slate-700">
            <span className="text-emerald-600">{attendedCount}</span> / {activeCount} active passes ({attendancePercent}%)
          </span>
        </div>
        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${attendancePercent}%` }}
          />
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`animate-fade-in flex items-start gap-3 rounded-2xl border p-4 text-sm shadow-xs ${
            feedback.kind === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {feedback.kind === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{feedback.message}</p>
            {feedback.attendee && (
              <p className="mt-0.5 text-xs opacity-80">
                {feedback.attendee.user.email}
                {feedback.attendee.attendeeNote ? ` · ${feedback.attendee.attendeeNote}` : ''}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-bold text-slate-950">
              <Camera className="h-5 w-5 text-indigo-600" />
              Camera QR Scanner
            </div>
            {scanning ? (
              <button
                type="button"
                onClick={() => void stopScanner()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700"
              >
                <StopCircle className="h-4 w-4" />
                Stop Camera
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void startScanner()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Camera className="h-4 w-4" />
                Start Scanner
              </button>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Optimized for mobile rear cameras at event gates. Duplicate scans are automatically rejected.
          </p>

          <div
            id="festos-qr-reader"
            className="mt-4 flex min-h-56 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400"
          >
            {!scanning && 'Tap "Start Scanner" to scan a participant QR pass'}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2 text-base font-bold text-slate-950">
              <QrCode className="h-5 w-5 text-indigo-600" />
              Manual Ticket Lookup
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Enter the participant&apos;s Ticket ID (for example <span className="font-mono font-semibold">FST-XXXX-XXXX</span>).
            </p>

            <form onSubmit={handleManualSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                placeholder="FST-AB12-CD34"
                aria-label="Ticket code"
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-3 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                type="submit"
                disabled={busy || !manualCode.trim()}
                className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? 'Checking...' : 'Check In'}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="text-sm font-bold text-slate-950">Recent Gate Check-Ins (This Session)</h3>
            {recentCheckIns.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                Verified check-ins from this scanner session will appear here.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {recentCheckIns.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">{item.user.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{item.ticketCode}</p>
                    </div>
                    <span className="text-[11px] font-medium text-emerald-700">
                      {item.checkedInAt ? formatDateTime(item.checkedInAt) : 'Checked in'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
