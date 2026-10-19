import React, { useState, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import TeacherLayout from './TeacherLayout';
import usePolling from '../../hooks/usePolling';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';

// ── Sub-component: Course Card ─────────────────────────────────────────────
function CourseCard({ course, onStartSession }) {
  const [loading, setLoading] = useState(false);

  const handleStart = async () => {
    setLoading(true);
    try {
      await onStartSession(course.id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card p-5 hover:border-primary-500/30 transition-all duration-300 group">
      <div className="flex items-start justify-between mb-4">
        <div>
          <span className="text-xs font-semibold text-primary-400 bg-primary-500/10 px-2.5 py-1 rounded-full border border-primary-500/20">
            {course.code}
          </span>
          <h3 className="font-semibold text-white mt-2 group-hover:text-primary-300 transition-colors">
            {course.name}
          </h3>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold text-white">{course.enrolled_count}</p>
          <p className="text-xs text-white/40">students</p>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-white/40 mb-4">
        <span>{course.session_count} sessions held</span>
      </div>

      <button
        id={`start-session-${course.id}`}
        className="btn-primary w-full text-sm py-2.5"
        onClick={handleStart}
        disabled={loading}
      >
        {loading ? '⏳ Starting...' : '▶ Start Live Session'}
      </button>
    </div>
  );
}

// ── Sub-component: Live Session Panel ──────────────────────────────────────
function LiveSessionPanel({ session, onClose }) {
  const [secondsLeft, setSecondsLeft] = useState(15);
  const [overrideRecord, setOverrideRecord] = useState(null);

  // Poll token every 5s
  const { data: tokenData } = usePolling(
    useCallback(() => api.get(`/sessions/${session.id}/token`).then((r) => r.data), [session.id]),
    5000,
    true
  );

  // Poll live attendance every 5s
  const { data: liveData, refetch } = usePolling(
    useCallback(() => api.get(`/sessions/${session.id}/live`).then((r) => r.data), [session.id]),
    5000,
    true
  );

  // Countdown timer
  React.useEffect(() => {
    if (!tokenData?.msUntilRotation) return;
    const secs = Math.ceil(tokenData.msUntilRotation / 1000);
    setSecondsLeft(secs);
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 15 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [tokenData?.qrToken]);

  const handleOverride = async (recordId, status) => {
    try {
      await api.patch(`/sessions/${session.id}/records/${recordId}`, { status });
      toast.success('Status updated');
      refetch();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Update failed');
    }
  };

  const handleClose = async () => {
    try {
      await api.patch(`/sessions/${session.id}/close`);
      toast.success('Session closed');
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to close');
    }
  };

  const qrValue = tokenData?.qrToken || '';

  return (
    <div className="animate-fade-in space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">🔴 Live Session</h2>
          <p className="text-white/50 text-sm">Share the QR code with students</p>
        </div>
        <button id="close-session-btn" onClick={handleClose} className="btn-danger">
          ⏹ End Session
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* QR Code Panel */}
        <div className="glass-card p-8 flex flex-col items-center gap-4">
          <div className="relative">
            {/* Rotating border animation */}
            <div className="absolute inset-0 rounded-2xl animate-pulse-glow" />
            <div className="bg-white p-4 rounded-2xl relative z-10">
              {qrValue ? (
                <QRCodeSVG
                  value={qrValue}
                  size={220}
                  bgColor="#ffffff"
                  fgColor="#312e81"
                  level="H"
                  includeMargin={false}
                />
              ) : (
                <div className="w-[220px] h-[220px] flex items-center justify-center bg-white/5 rounded-xl">
                  <svg className="w-8 h-8 animate-spin text-primary-400" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                </div>
              )}
            </div>
          </div>

          {/* Countdown */}
          <div className="text-center">
            <div className="flex items-center gap-2 justify-center">
              <span className="text-white/50 text-sm">Refreshes in</span>
              <span className={`text-2xl font-bold tabular-nums ${
                secondsLeft <= 5 ? 'text-red-400' : 'text-primary-400'
              }`}>
                {secondsLeft}s
              </span>
            </div>
            <p className="text-white/30 text-xs mt-1">Token rotates every 15 seconds</p>
          </div>

          {/* Progress bar */}
          <div className="w-full bg-surface-700 rounded-full h-1.5">
            <div
              className="h-1.5 rounded-full transition-all duration-1000"
              style={{
                width: `${(secondsLeft / 15) * 100}%`,
                background: secondsLeft <= 5
                  ? 'linear-gradient(90deg, #ef4444, #f97316)'
                  : 'linear-gradient(90deg, #6366f1, #8b5cf6)',
              }}
            />
          </div>
        </div>

        {/* Live Stats */}
        <div className="space-y-4">
          {liveData && (
            <>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Present', count: liveData.present, color: 'emerald', icon: '✅' },
                  { label: 'Late', count: liveData.late, color: 'amber', icon: '⏰' },
                  { label: 'Absent', count: liveData.absent, color: 'red', icon: '❌' },
                ].map((stat) => (
                  <div key={stat.label} className={`stat-card text-center`}>
                    <span className="text-2xl">{stat.icon}</span>
                    <span className={`text-3xl font-bold text-${stat.color}-400`}>{stat.count}</span>
                    <span className="text-xs text-white/40">{stat.label}</span>
                  </div>
                ))}
              </div>

              <div className="glass-card overflow-hidden">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Live Attendance</h3>
                  <span className="text-xs text-white/40">{liveData.records?.length || 0} marked</span>
                </div>
                <div className="divide-y divide-white/5 max-h-64 overflow-y-auto">
                  {liveData.records?.length > 0 ? (
                    liveData.records.map((record) => (
                      <div key={record.id} className="flex items-center justify-between px-4 py-3">
                        <div>
                          <p className="text-sm font-medium">{record.name}</p>
                          <p className="text-xs text-white/40">{record.email}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={record.status === 'present' ? 'badge-present' : 'badge-late'}>
                            {record.status}
                          </span>
                          <select
                            className="text-xs bg-surface-700 border border-white/10 rounded-lg px-2 py-1 text-white outline-none focus:border-primary-500"
                            value={record.status}
                            onChange={(e) => handleOverride(record.id, e.target.value)}
                          >
                            <option value="present">Present</option>
                            <option value="late">Late</option>
                          </select>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="px-4 py-8 text-center text-white/40 text-sm">
                      Waiting for students to scan...
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Create Course Modal ────────────────────────────────────────────────────
function CreateCourseModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', code: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/courses', form);
      toast.success(`Course "${res.data.course.name}" created!`);
      onCreated(res.data.course);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to create course');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-card w-full max-w-md p-6 animate-slide-up">
        <h3 className="text-lg font-bold mb-5">Create New Course</h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-1.5">Course Name</label>
            <input
              id="course-name-input"
              className="input-field"
              placeholder="e.g. Data Structures & Algorithms"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-white/70 mb-1.5">Course Code</label>
            <input
              id="course-code-input"
              className="input-field"
              placeholder="e.g. CS301"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              required
            />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button id="create-course-submit" type="submit" className="btn-primary flex-1" disabled={loading}>
              {loading ? 'Creating...' : 'Create Course'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Enroll Student Modal ─────────────────────────────────────────────────
function EnrollModal({ course, onClose }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post(`/courses/${course.id}/enroll`, { studentEmail: email });
      toast.success(res.data.message);
      setEmail('');
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Enrollment failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="glass-card w-full max-w-md p-6 animate-slide-up">
        <h3 className="text-lg font-bold mb-1">Enroll Student</h3>
        <p className="text-white/40 text-sm mb-5">{course.name} ({course.code})</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-white/70 mb-1.5">Student Email</label>
            <input
              id="enroll-email-input"
              className="input-field"
              type="email"
              placeholder="student@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Close</button>
            <button id="enroll-submit" type="submit" className="btn-primary flex-1" disabled={loading}>
              {loading ? 'Enrolling...' : 'Enroll'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────
export default function TeacherDashboard() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [activeSession, setActiveSession] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [enrollModal, setEnrollModal] = useState(null);

  const fetchCourses = useCallback(async () => {
    try {
      const res = await api.get('/courses/teacher');
      setCourses(res.data.courses);
    } catch {
      toast.error('Failed to load courses');
    } finally {
      setLoadingCourses(false);
    }
  }, []);

  React.useEffect(() => { fetchCourses(); }, [fetchCourses]);

  const handleStartSession = async (courseId) => {
    try {
      const res = await api.post('/sessions', { courseId });
      setActiveSession(res.data.session);
      toast.success('Session started! Share the QR code.');
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to start session');
    }
  };

  return (
    <TeacherLayout>
      {activeSession ? (
        <LiveSessionPanel session={activeSession} onClose={() => { setActiveSession(null); fetchCourses(); }} />
      ) : (
        <div className="space-y-6 animate-fade-in">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">
                Welcome back, <span className="text-gradient">{user?.name?.split(' ')[0]}</span> 👋
              </h1>
              <p className="text-white/50 mt-1">Manage your courses and attendance sessions</p>
            </div>
            <div className="flex gap-3">
              <button id="create-course-btn" onClick={() => setShowCreateModal(true)} className="btn-primary">
                + New Course
              </button>
            </div>
          </div>

          {/* Stats row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Courses', value: courses.length, icon: '📚' },
              { label: 'Total Students', value: courses.reduce((s, c) => s + c.enrolled_count, 0), icon: '👥' },
              { label: 'Sessions Held', value: courses.reduce((s, c) => s + c.session_count, 0), icon: '📋' },
              { label: 'Active Now', value: activeSession ? 1 : 0, icon: '🔴' },
            ].map((stat) => (
              <div key={stat.label} className="stat-card">
                <span className="text-2xl">{stat.icon}</span>
                <span className="text-3xl font-bold text-white">{stat.value}</span>
                <span className="text-xs text-white/40">{stat.label}</span>
              </div>
            ))}
          </div>

          {/* Courses grid */}
          <div>
            <h2 className="text-lg font-semibold mb-4">Your Courses</h2>
            {loadingCourses ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="glass-card p-5 h-44 animate-pulse opacity-50" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <div className="glass-card p-12 text-center">
                <p className="text-4xl mb-4">📭</p>
                <h3 className="font-semibold text-white mb-2">No courses yet</h3>
                <p className="text-white/40 text-sm mb-4">Create your first course to get started</p>
                <button onClick={() => setShowCreateModal(true)} className="btn-primary mx-auto">
                  + Create Course
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {courses.map((course) => (
                  <div key={course.id} className="relative">
                    <CourseCard course={course} onStartSession={handleStartSession} />
                    <button
                      id={`enroll-btn-${course.id}`}
                      onClick={() => setEnrollModal(course)}
                      className="absolute top-4 right-4 text-xs text-white/40 hover:text-primary-400 transition-colors"
                      title="Enroll student"
                    >
                      + Enroll
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showCreateModal && (
        <CreateCourseModal
          onClose={() => setShowCreateModal(false)}
          onCreated={(c) => setCourses([c, ...courses])}
        />
      )}
      {enrollModal && (
        <EnrollModal course={enrollModal} onClose={() => setEnrollModal(null)} />
      )}
    </TeacherLayout>
  );
}
