import React from 'react';
import Icon from './Icon';
import { Logo, LogoMark } from './ui';

const FEATURES = [
  { icon: 'qr', title: 'Rotating QR codes', text: 'A fresh code every few seconds, so it can’t be shared outside the room.' },
  { icon: 'live', title: 'Live roll call', text: 'Watch the class fill in as students scan, with present and late tracked automatically.' },
  { icon: 'chart', title: 'Reports in one click', text: 'Spot at-risk students early and export to CSV whenever you need it.' },
];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop) */}
      <aside className="relative hidden overflow-hidden border-r border-white/[0.06] lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -left-32 -top-32 h-[28rem] w-[28rem] rounded-full bg-primary-600/25 blur-[120px]" />
          <div className="absolute -bottom-40 right-0 h-[26rem] w-[26rem] rounded-full bg-fuchsia-600/15 blur-[120px]" />
        </div>

        <div className="relative">
          <Logo subtitle="Attendance, simplified" />
        </div>

        <div className="relative max-w-lg">
          <p className="eyebrow mb-4 text-primary-300/80">QR attendance for modern classrooms</p>
          <h2 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">
            Take attendance in <span className="text-gradient">seconds</span>, not minutes.
          </h2>
          <div className="mt-10 space-y-5">
            {FEATURES.map((f) => (
              <div key={f.title} className="flex gap-4">
                <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl bg-white/[0.04] text-primary-300 ring-1 ring-inset ring-white/10">
                  <Icon name={f.icon} className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold text-white">{f.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-white/50">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/30">© {new Date().getFullYear()} SmartAttend</p>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[420px] animate-slide-up">
          <div className="mb-8 flex flex-col items-center text-center lg:hidden">
            <LogoMark className="mb-4 h-12 w-12" />
            <p className="font-display text-lg font-bold">SmartAttend</p>
          </div>

          <div className="mb-7 text-center lg:text-left">
            <h1 className="font-display text-[26px] font-bold tracking-tight sm:text-3xl">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-white/50 sm:text-[15px]">{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="mt-8 text-center text-sm text-white/45">{footer}</div>}
        </div>
      </main>
    </div>
  );
}

export function InputWithIcon({ icon, children }) {
  return (
    <div className="relative">
      <Icon name={icon} className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-white/30" />
      {children}
    </div>
  );
}
