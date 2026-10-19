import React, { useState, useEffect } from 'react';
import StudentLayout from './StudentLayout';
import api from '../../api/axios';
import toast from 'react-hot-toast';

const STATUS_STYLES = {
  present: 'badge-present',
  late: 'badge-late',
  absent: 'badge-absent',
};

export default function History() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    api.get('/attendance/my')
      .then((r) => setRecords(r.data.records))
      .catch(() => toast.error('Failed to load history'))
      .finally(() => setLoading(false));
  }, []);

  // Group by course
  const byCourse = records.reduce((acc, r) => {
    if (!acc[r.course_id]) {
      acc[r.course_id] = { course_name: r.course_name, course_code: r.course_code, records: [] };
    }
    acc[r.course_id].records.push(r);
    return acc;
  }, {});

  const filtered = filter === 'all'
    ? records
    : records.filter((r) => r.status === filter);

  return (
    <StudentLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold">📅 Attendance History</h1>
          <p className="text-white/50 mt-1">Your complete attendance log across all courses</p>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 bg-surface-800 border border-white/10 rounded-xl p-1 w-fit">
          {['all', 'present', 'late'].map((f) => (
            <button
              key={f}
              id={`filter-${f}`}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                filter === f ? 'text-white' : 'text-white/40 hover:text-white/70'
              }`}
              style={filter === f ? { background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' } : {}}
            >
              {f === 'all' ? '📋 All' : f === 'present' ? '✅ Present' : '⏰ Late'}
            </button>
          ))}
        </div>

        {/* Results */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="glass-card h-16 animate-pulse opacity-50" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-card p-12 text-center">
            <p className="text-4xl mb-4">📭</p>
            <p className="text-white/40">No attendance records found</p>
          </div>
        ) : (
          <div className="glass-card overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-semibold">All Records</span>
              <span className="text-xs text-white/40">{filtered.length} entries</span>
            </div>
            <div className="divide-y divide-white/5">
              {filtered.map((r) => (
                <div key={r.id} className="flex items-center justify-between px-4 py-3 hover:bg-white/3 transition-colors">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded-full border border-primary-500/20">
                        {r.course_code}
                      </span>
                      <span className="text-sm font-medium">{r.course_name}</span>
                    </div>
                    <p className="text-xs text-white/40 mt-1">
                      {new Date(r.session_date).toLocaleDateString('en-US', {
                        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric'
                      })}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-white/30">
                      {new Date(r.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className={STATUS_STYLES[r.status] || 'badge-absent'}>
                      {r.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </StudentLayout>
  );
}
