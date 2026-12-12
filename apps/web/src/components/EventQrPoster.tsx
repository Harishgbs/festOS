import { EVENT_FORMAT_LABELS, EVENT_TYPE_LABELS, type EventDetailDto } from '@festos/shared';
import { Calendar, Copy, Download, MapPin, Printer } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import { formatDateRange } from '../lib/format.js';
import { useToast } from './ui/ToastContext.js';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

export function EventQrPoster({ event }: { event: EventDetailDto }) {
  const { notify } = useToast();
  const [downloading, setDownloading] = useState(false);

  const registrationUrl = `${window.location.origin}/events/${event.slug}`;
  const locationText =
    event.format === 'ONLINE'
      ? 'Online Event'
      : [event.venueName, event.city].filter(Boolean).join(', ') || 'Venue TBA';

  async function handleDownloadPng() {
    setDownloading(true);
    try {
      const svgEl = document.getElementById('festos-poster-qr-svg');
      if (!svgEl) {
        notify({ variant: 'error', title: 'Could not render QR code' });
        return;
      }

      const svgXml = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);

      const qrImage = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load QR SVG'));
        img.src = svgUrl;
      });
      URL.revokeObjectURL(svgUrl);

      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1440;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Dark navy header band + crisp white poster card
      ctx.fillStyle = '#0B1120';
      ctx.fillRect(0, 0, canvas.width, 460);

      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 460, canvas.width, canvas.height - 460);

      // Brand pill
      ctx.fillStyle = '#4F46E5';
      ctx.beginPath();
      ctx.roundRect(96, 80, 170, 48, 24);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px Inter, sans-serif';
      ctx.fillText('FestOS', 142, 112);

      // Category label
      ctx.fillStyle = '#A5B4FC';
      ctx.font = '600 26px Inter, sans-serif';
      ctx.fillText(
        `${EVENT_TYPE_LABELS[event.eventType].toUpperCase()}  ·  ${EVENT_FORMAT_LABELS[event.format].toUpperCase()}`,
        96,
        186,
      );

      // Event Title
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 58px Inter, sans-serif';
      const titleLines = wrapTextLines(ctx, event.title, 888);
      titleLines.forEach((line, idx) => {
        ctx.fillText(line, 96, 265 + idx * 72);
      });

      // QR container card
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(140, 520, 800, 620, 32);
      ctx.fill();
      ctx.stroke();

      ctx.drawImage(qrImage, 330, 575, 420, 420);

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 34px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Scan to Register & Claim QR Ticket', 540, 1070);

      ctx.fillStyle = '#475569';
      ctx.font = '24px Inter, sans-serif';
      ctx.fillText(registrationUrl, 540, 1112);

      // Date & venue footer
      ctx.textAlign = 'left';
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 30px Inter, sans-serif';
      ctx.fillText(`When: ${formatDateRange(event.startsAt, event.endsAt)}`, 140, 1225);
      ctx.fillText(`Where: ${locationText}`, 140, 1278);

      ctx.fillStyle = '#64748B';
      ctx.font = '22px Inter, sans-serif';
      ctx.fillText(
        `Hosted by ${event.organizer.organizationName || event.organizer.name} · Powered by FestOS`,
        140,
        1360,
      );

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${event.slug}-registration-poster.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      notify({ variant: 'success', title: 'Registration QR Poster downloaded' });
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="no-print space-y-4 lg:col-span-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-lg font-bold text-slate-950">
            Registration QR Poster
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Print or share this poster at campus booths, auditorium entrances, and social channels. Scanning takes participants straight to the public event page to register.
          </p>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              disabled={downloading}
              onClick={() => void handleDownloadPng()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {downloading ? 'Generating PNG...' : 'Download Registration QR Poster'}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4" />
              Print Poster
            </button>

            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(registrationUrl);
                notify({ variant: 'success', title: 'Public registration URL copied' });
              }}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Copy className="h-4 w-4" />
              Copy Registration Link
            </button>
          </div>
        </div>
      </div>

      <div className="lg:col-span-3">
        <div className="print-only-area overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-[#0B1120] p-7 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white">
                FestOS
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                {EVENT_TYPE_LABELS[event.eventType]} · {EVENT_FORMAT_LABELS[event.format]}
              </span>
            </div>
            <h3 className="mt-4 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
              {event.title}
            </h3>
            <p className="mt-1.5 text-sm text-slate-300">{event.summary}</p>
          </div>

          <div className="flex flex-col items-center bg-slate-50 p-8 text-center">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <QRCodeSVG id="festos-poster-qr-svg" value={registrationUrl} size={220} level="M" />
            </div>
            <p className="mt-4 font-display text-lg font-bold text-slate-950">
              Scan to Register &amp; Get Your Pass
            </p>
            <p className="mt-1 break-all font-mono text-xs text-slate-500">{registrationUrl}</p>

            <div className="mt-6 w-full max-w-md space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-left text-xs text-slate-700">
              <p className="flex items-center gap-2 font-medium">
                <Calendar className="h-4 w-4 shrink-0 text-indigo-600" />
                <span>{formatDateRange(event.startsAt, event.endsAt)}</span>
              </p>
              <p className="flex items-center gap-2 font-medium">
                <MapPin className="h-4 w-4 shrink-0 text-indigo-600" />
                <span>{locationText}</span>
              </p>
            </div>

            <p className="mt-5 text-[11px] text-slate-400">
              Organized by {event.organizer.organizationName || event.organizer.name} · Powered by FestOS
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
