import React, { useEffect } from 'react';
import Icon from './Icon';

export function LogoMark({ className = 'w-9 h-9' }) {
  return (
    <div className={`${className} relative grid place-items-center rounded-xl bg-brand-gradient shadow-glow`}>
      <Icon name="qr" className="w-[55%] h-[55%] text-white" strokeWidth={2.2} />
    </div>
  );
}

export function Logo({ subtitle }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMark />
      <div className="leading-tight">
        <p className="font-display text-[15px] font-bold tracking-tight">SmartAttend</p>
        {subtitle && <p className="text-[11px] font-medium text-white/40">{subtitle}</p>}
      </div>
    </div>
  );
}

const HONORIFICS = /^(dr|prof|mr|mrs|ms|miss|sir)\.?$/i;

/** First name for greetings, skipping titles: "Dr. Priya Sharma" -> "Priya". */
export function firstName(name) {
  const parts = (name || '').trim().split(/\s+/);
  return parts.find((p) => !HONORIFICS.test(p)) || parts[0] || '';
}

export function Avatar({ name, className = 'w-9 h-9 text-sm' }) {
  const initials = (name || '?')
    .split(' ')
    .filter((p) => p && !HONORIFICS.test(p))
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
  return (
    <div
      className={`${className} grid flex-shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary-500/30 to-fuchsia-500/20 font-semibold text-primary-100 ring-1 ring-inset ring-white/10`}
    >
      {initials}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  default: { icon: 'text-primary-300 bg-primary-500/10 ring-primary-400/20', value: 'text-white' },
  success: { icon: 'text-emerald-300 bg-emerald-500/10 ring-emerald-400/20', value: 'text-emerald-300' },
  warning: { icon: 'text-amber-300 bg-amber-500/10 ring-amber-400/20', value: 'text-amber-300' },
  danger: { icon: 'text-red-300 bg-red-500/10 ring-red-400/20', value: 'text-red-300' },
};

export function StatCard({ icon, label, value, tone = 'default', hint }) {
  const t = TONES[tone] || TONES.default;
  return (
    <div className="stat-card">
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-medium text-white/50">{label}</span>
        <span className={`grid h-8 w-8 place-items-center rounded-lg ring-1 ring-inset ${t.icon}`}>
          <Icon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <div>
        <p className={`font-display text-[28px] font-bold leading-none tabular sm:text-3xl ${t.value}`}>{value}</p>
        {hint && <p className="mt-1.5 text-xs text-white/40">{hint}</p>}
      </div>
    </div>
  );
}

export function EmptyState({ icon = 'inbox', title, description, action }) {
  return (
    <div className="glass-card flex flex-col items-center px-6 py-12 text-center sm:py-16">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.04] text-white/40 ring-1 ring-inset ring-white/10">
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <h3 className="font-semibold text-white">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm text-white/45">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Spinner({ className = 'w-5 h-5' }) {
  return (
    <svg className={`${className} animate-spin`} fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-20" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path className="opacity-90" stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="M22 12a10 10 0 0 0-10-10" />
    </svg>
  );
}

/** Centered dialog on larger screens, bottom sheet on phones. Closes on Escape and backdrop click. */
export function Modal({ title, subtitle, onClose, children, maxWidth = 'sm:max-w-md' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm animate-fade-in sm:items-center sm:p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`glass-card safe-bottom w-full ${maxWidth} max-h-[92dvh] overflow-y-auto rounded-b-none bg-surface-800/95 animate-sheet-up sm:rounded-2xl`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        {(title || onClose) && (
          <div className="flex items-start justify-between gap-4 px-5 pt-4 sm:px-6 sm:pt-6">
            <div className="min-w-0">
              {title && <h3 className="font-display text-lg font-bold">{title}</h3>}
              {subtitle && <p className="mt-0.5 truncate text-sm text-white/45">{subtitle}</p>}
            </div>
            {onClose && (
              <button type="button" onClick={onClose} className="btn-icon -mr-2 -mt-1 h-9 w-9" aria-label="Close">
                <Icon name="x" className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
        <div className="px-5 pb-5 pt-4 sm:px-6 sm:pb-6">{children}</div>
      </div>
    </div>
  );
}

export function attendanceColor(percentage) {
  if (percentage >= 75) return '#34d399';
  if (percentage >= 50) return '#fbbf24';
  return '#f87171';
}

export function ProgressRing({ percentage, size = 72, stroke = 7 }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, Number(percentage) || 0));
  const color = attendanceColor(pct);
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (pct / 100) * circumference}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.16,1,0.3,1)', filter: `drop-shadow(0 0 6px ${color}55)` }}
        />
      </svg>
      <div className="progress-text">
        <span className="font-display text-base font-bold tabular" style={{ color }}>
          {Math.round(pct)}
          <span className="text-[10px] font-semibold opacity-70">%</span>
        </span>
      </div>
    </div>
  );
}

export function AttendanceBar({ percentage }) {
  const pct = Math.max(0, Math.min(100, Number(percentage) || 0));
  const color = attendanceColor(pct);
  return (
    <div className="flex items-center gap-3">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
      <span className="w-11 text-right text-sm font-semibold tabular" style={{ color }}>
        {pct}%
      </span>
    </div>
  );
}
