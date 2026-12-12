import { EVENT_TYPE_LABELS, type EventType } from '@festos/shared';
import { Calendar, Code2, Cpu, Globe, GraduationCap, Sparkles } from 'lucide-react';
import { useState } from 'react';

const TYPE_THEMES: Record<
  EventType,
  { gradient: string; accent: string; Icon: typeof Sparkles }
> = {
  COLLEGE_FEST: {
    gradient: 'from-indigo-950 via-violet-900 to-fuchsia-900',
    accent: 'text-violet-200',
    Icon: GraduationCap,
  },
  HACKATHON: {
    gradient: 'from-slate-950 via-indigo-950 to-cyan-900',
    accent: 'text-cyan-200',
    Icon: Code2,
  },
  CONFERENCE: {
    gradient: 'from-slate-900 via-blue-950 to-indigo-900',
    accent: 'text-sky-200',
    Icon: Globe,
  },
  COMMUNITY: {
    gradient: 'from-slate-900 via-teal-900 to-emerald-900',
    accent: 'text-emerald-200',
    Icon: Sparkles,
  },
  WORKSHOP: {
    gradient: 'from-zinc-900 via-indigo-950 to-slate-900',
    accent: 'text-indigo-200',
    Icon: Cpu,
  },
  OTHER: {
    gradient: 'from-slate-900 via-slate-800 to-indigo-950',
    accent: 'text-slate-200',
    Icon: Calendar,
  },
};

export function EventBanner({
  title,
  eventType,
  bannerUrl,
  className = 'h-40',
  compact = false,
}: {
  title: string;
  eventType: EventType;
  bannerUrl?: string | null;
  className?: string;
  compact?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const theme = TYPE_THEMES[eventType];
  const Icon = theme.Icon;

  if (bannerUrl && !imgFailed) {
    return (
      <div className={`relative w-full overflow-hidden bg-slate-900 ${className}`}>
        <img
          src={bannerUrl}
          alt={`${title} banner`}
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/50 via-transparent to-transparent" />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden bg-gradient-to-br ${theme.gradient} ${className}`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.28) 0, transparent 45%), radial-gradient(circle at 85% 75%, rgba(56,189,248,0.28) 0, transparent 45%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      <div className="relative flex h-full flex-col justify-between p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium backdrop-blur-xs ${theme.accent}`}
          >
            <Icon className="h-3.5 w-3.5" />
            {EVENT_TYPE_LABELS[eventType]}
          </span>
        </div>
        {!compact && (
          <p className="line-clamp-1 font-display text-sm font-semibold text-white/85">
            {title}
          </p>
        )}
      </div>
    </div>
  );
}
