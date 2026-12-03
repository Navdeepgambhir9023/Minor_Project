import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import StudentLayout from './StudentLayout';
import api from '../../api/axios';
import Icon from '../../components/Icon';
import { EmptyState, PageHeader } from '../../components/ui';

const STATUS_STYLES = {
  present: 'badge-present',
  late: 'badge-late',
  absent: 'badge-absent',
};

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'present', label: 'Present' },
  { key: 'late', label: 'Late' },
];

const dayKey = (d) => new Date(d).toDateString();

export default function History() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api
      .get('/attendance/my')
      .then((r) => setRecords(r.data.records))
      .catch(() => toast.error('Failed to load history'))
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(
    () => ({
      all: records.length,
      present: records.filter((r) => r.status === 'present').length,
      late: records.filter((r) => r.status === 'late').length,
    }),
    [records]
  );

  const filtered = filter === 'all' ? records : records.filter((r) => r.status === filter);

  // Group consecutive records by day for a timeline feel.
  const groups = useMemo(() => {
    const out = [];
    filtered.forEach((r) => {
      const key = dayKey(r.session_date);
      const last = out[out.length - 1];
      if (last && last.key === key) last.items.push(r);
      else out.push({ key, date: r.session_date, items: [r] });
    });
    return out;
  }, [filtered]);

  return (
    <StudentLayout>
      <div className="space-y-6 animate-fade-in">
        <PageHeader eyebrow="Your record" title="Attendance history" subtitle="Every session you’ve checked into, across all courses." />

        <div className="segmented w-full sm:w-auto">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              id={`filter-${f.key}`}
              onClick={() => setFilter(f.key)}
              className={`segmented-item ${filter === f.key ? 'segmented-item-active' : ''}`}
            >
              {f.label}
              <span className={`tabular rounded-md px-1.5 text-[11px] ${filter === f.key ? 'bg-white/10 text-white/80' : 'text-white/35'}`}>
                {counts[f.key]}
              </span>
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton h-[72px]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="No records yet"
            description={filter === 'all' ? 'Scan a QR code in class and it will show up here.' : `No ${filter} records found.`}
          />
        ) : (
          <div className="space-y-6">
            {groups.map((g) => (
              <section key={g.key}>
                <p className="eyebrow mb-2.5 px-1">
                  {new Date(g.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
                </p>
                <div className="glass-card divide-y divide-white/[0.05] overflow-hidden">
                  {g.items.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/[0.02] sm:gap-4 sm:px-5">
                      <div
                        className={`grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl ring-1 ring-inset ${
                          r.status === 'late'
                            ? 'bg-amber-500/10 text-amber-300 ring-amber-400/20'
                            : 'bg-emerald-500/10 text-emerald-300 ring-emerald-400/20'
                        }`}
                      >
                        <Icon name={r.status === 'late' ? 'clock' : 'check'} className="h-[18px] w-[18px]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{r.course_name}</p>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="course-code">{r.course_code}</span>
                          <span className="text-xs text-white/40 tabular">
                            {new Date(r.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                      <span className={`${STATUS_STYLES[r.status] || 'badge-absent'} capitalize`}>{r.status}</span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </StudentLayout>
  );
}
