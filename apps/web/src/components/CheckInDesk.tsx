import type { AttendeeDto } from '@festos/shared';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CheckCircle2, AlertCircle, QrCode, StopCircle } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ApiClientError } from '../api/client.js';

interface CheckInFeedback {
  kind: 'success' | 'error';
  message: string;
  attendee?: AttendeeDto;
}

export function CheckInDesk({
  eventId,
  onCheckedIn,
}: {
  eventId: string;
  onCheckedIn: (attendee: AttendeeDto) => void;
}) {
  const [manualCode, setManualCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<CheckInFeedback | null>(null);
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastScanRef = useRef<string>('');

  async function processCode(rawCode: string, method: 'QR_SCAN' | 'MANUAL_CODE') {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;

    setBusy(true);
    try {
      const res = await api.organizer.checkIn(eventId, { ticketCode: code, method });
      setFeedback({
        kind: 'success',
        message: `Checked in ${res.attendee.user.name} (${res.attendee.ticketCode})`,
        attendee: res.attendee,
      });
      onCheckedIn(res.attendee);
      if (method === 'MANUAL_CODE') {
        setManualCode('');
      }
    } catch (err: unknown) {
      setFeedback({
        kind: 'error',
        message: err instanceof ApiClientError ? err.message : 'Check-in failed',
      });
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
            ? `Camera unavailable (${err.message}). Use manual code entry instead.`
            : 'Camera unavailable. Use manual code entry instead.',
      });
    }
  }

  useEffect(() => {
    return () => {
      void stopScanner();
    };
  }, []);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <QrCode className="h-5 w-5 text-indigo-600" />
          Manual Pass Code Check-In
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Enter the attendee&apos;s pass code (for example <span className="font-mono">FST-XXXX-XXXX</span>).
        </p>

        <form onSubmit={handleManualSubmit} className="mt-4 flex gap-2">
          <input
            type="text"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value.toUpperCase())}
            placeholder="FST-AB12-CD34"
            aria-label="Ticket code"
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !manualCode.trim()}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? 'Checking...' : 'Check In'}
          </button>
        </form>

        {feedback && (
          <div
            role="status"
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
              feedback.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-800'
            }`}
          >
            {feedback.kind === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <div>
              <p className="font-medium">{feedback.message}</p>
              {feedback.attendee?.attendeeNote && (
                <p className="mt-0.5 text-xs opacity-80">{feedback.attendee.attendeeNote}</p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Camera className="h-5 w-5 text-indigo-600" />
            Camera QR Scanner
          </div>
          {scanning ? (
            <button
              type="button"
              onClick={() => void stopScanner()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700"
            >
              <StopCircle className="h-4 w-4" />
              Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startScanner()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Camera className="h-4 w-4" />
              Start Camera
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-slate-600">
          Point your phone or webcam at a participant&apos;s QR pass for instant entry.
        </p>

        <div
          id="festos-qr-reader"
          className="mt-4 min-h-48 overflow-hidden rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-center justify-center text-xs text-slate-400"
        >
          {!scanning && 'Camera preview appears here when started'}
        </div>
      </div>
    </div>
  );
}
