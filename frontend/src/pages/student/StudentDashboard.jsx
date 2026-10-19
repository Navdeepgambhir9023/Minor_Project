import React, { useState, useEffect } from 'react';
import StudentLayout from './StudentLayout';
import QRScanner from './QRScanner';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

// ── Circular Progress ─────────────────────────────────────────────────────
function CircularProgress({ percentage }) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  const color =
    percentage >= 75 ? '#10b981' : percentage >= 50 ? '#f59e0b' : '#ef4444';

  return (
    <div className="relative w-24 h-24 flex-shrink-0">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s ease-out' }}
        />
      </svg>
      <div className="progress-text">
        <span className="text-lg font-bold" style={{ color }}>{percentage}%</span>
      </div>
    </div>
  );
}

// ── Course Card ───────────────────────────────────────────────────────────
function StudentCourseCard({ course }) {
  return (
    <div className="glass-card p-5 flex items-center gap-5 hover:border-primary-500/30 transition-all duration-300 group">
      <CircularProgress percentage={Number(course.attendance_percentage)} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-semibold text-primary-400 bg-primary-500/10 px-2 py-0.5 rounded-full border border-primary-500/20">
            {course.course_code}
          </span>
        </div>
        <h3 className="font-semibold text-white group-hover:text-primary-300 transition-colors truncate">
          {course.name}
        </h3>
        <p className="text-xs text-white/40 mt-1">Teacher: {course.teacher_name}</p>
        <div className="flex items-center gap-4 mt-2 text-xs text-white/50">
          <span>✅ {course.attended_sessions} attended</span>
          <span>📋 {course.total_sessions} total</span>
        </div>
      </div>
      {Number(course.attendance_percentage) < 75 && (
        <span className="badge-absent flex-shrink-0">⚠️ At Risk</span>
      )}
    </div>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────
export default function StudentDashboard() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showScanner, setShowScanner] = useState(false);

  useEffect(() => {
    api.get('/courses/enrolled')
      .then((r) => setCourses(r.data.courses))
      .catch(() => toast.error('Failed to load courses'))
      .finally(() => setLoading(false));
  }, []);

  const avgAttendance =
    courses.length > 0
      ? (courses.reduce((s, c) => s + Number(c.attendance_percentage), 0) / courses.length).toFixed(1)
      : 0;

  return (
    <StudentLayout>
      <div className="space-y-6 animate-fade-in">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold">
              Hey, <span className="text-gradient">{user?.name?.split(' ')[0]}</span> 👋
            </h1>
            <p className="text-white/50 mt-1">Track your attendance across all courses</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { label: 'Enrolled Courses', value: courses.length, icon: '📚' },
            { label: 'Avg Attendance', value: `${avgAttendance}%`, icon: '📈' },
            { label: 'At Risk', value: courses.filter((c) => c.attendance_percentage < 75).length, icon: '⚠️', danger: true },
          ].map((s) => (
            <div key={s.label} className="stat-card">
              <span className="text-2xl">{s.icon}</span>
              <span className={`text-3xl font-bold ${s.danger && s.value > 0 ? 'text-red-400' : 'text-white'}`}>
                {s.value}
              </span>
              <span className="text-xs text-white/40">{s.label}</span>
            </div>
          ))}
        </div>

        {/* Courses */}
        <div>
          <h2 className="text-lg font-semibold mb-4">My Courses</h2>
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="glass-card p-5 h-28 animate-pulse opacity-50" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <div className="glass-card p-12 text-center">
              <p className="text-4xl mb-4">📭</p>
              <h3 className="font-semibold text-white mb-2">No courses yet</h3>
              <p className="text-white/40 text-sm">Ask your teacher to enroll you in a course.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {courses.map((course) => (
                <StudentCourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Floating Scan Button */}
      <button
        id="open-scanner-btn"
        onClick={() => setShowScanner(true)}
        className="fixed bottom-8 right-8 w-16 h-16 rounded-2xl flex items-center justify-center text-2xl shadow-2xl animate-bounce-subtle z-30"
        style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', boxShadow: '0 8px 32px rgba(99,102,241,0.5)' }}
        title="Scan QR Code"
      >
        📷
      </button>

      {showScanner && <QRScanner onClose={() => setShowScanner(false)} />}
    </StudentLayout>
  );
}
