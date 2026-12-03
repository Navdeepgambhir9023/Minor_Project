import React, { useState, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import TeacherLayout from './TeacherLayout';
import usePolling from '../../hooks/usePolling';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Icon from '../../components/Icon';
import { Avatar, EmptyState, Modal, PageHeader, Spinner, StatCard, firstName } from '../../components/ui';

const ROTATION_SECONDS = 15;

// ── Sub-component: Course Card ─────────────────────────────────────────────
function CourseCard({ course, onStartSession, onEnroll }) {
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
    <div className="glass-card glass-card-hover flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="course-code">{course.code}</span>
          <h3 className="mt-2.5 line-clamp-2 font-semibold leading-snug text-white">{course.name}</h3>
        </div>
        <button
          id={`enroll-btn-${course.id}`}
          onClick={() => onEnroll(course)}
          className="btn-icon -mr-2 -mt-1 h-9 w-9 flex-shrink-0"
          title="Enroll student"
          aria-label={`Enroll a student in ${course.name}`}
        >
          <Icon name="userPlus" className="h-[18px] w-[18px]" />
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-white/[0.05]">
          <p className="font-display text-xl font-bold tabular">{course.enrolled_count}</p>
          <p className="text-[11px] text-white/45">Students</p>
        </div>
        <div className="rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-white/[0.05]">
          <p className="font-display text-xl font-bold tabular">{course.session_count}</p>
          <p className="text-[11px] text-white/45">Sessions held</p>
        </div>
      </div>

      <button
        id={`start-session-${course.id}`}
        className="btn-primary mt-5 w-full"
        onClick={handleStart}
        disabled={loading}
      >
        {loading ? <Spinner className="h-4 w-4" /> : <Icon name="play" className="h-3.5 w-3.5" />}
        {loading ? 'Starting…' : 'Start live session'}
      </button>
    </div>
  );
}

// ── Countdown ring around the rotation timer ───────────────────────────────
function CountdownRing({ seconds, total = ROTATION_SECONDS }) {
  const size = 56;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const urgent = seconds <= 5;
  const color = urgent ? '#f87171' : '#818cf8';
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg className="-rotate-90" width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (Math.max(0, seconds) / total) * c}
          style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s' }}
        />
      </svg>
      <span className="progress-text font-display text-base font-bold tabular" style={{ color }}>
        {seconds}
      </span>
    </div>
  );
}

// ── Sub-component: Live Session Panel ──────────────────────────────────────
function LiveSessionPanel({ session, course, onClose }) {
  const [secondsLeft, setSecondsLeft] = useState(ROTATION_SECONDS);
  const [closing, setClosing] = useState(false);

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
      setSecondsLeft((s) => (s <= 1 ? ROTATION_SECONDS : s - 1));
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
    setClosing(true);
    try {
      await api.patch(`/sessions/${session.id}/close`);
      toast.success('Session closed');
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to close');
      setClosing(false);
    }
  };

  const qrValue = tokenData?.qrToken || '';
  const total = liveData?.total ?? 0;
  const checkedIn = (liveData?.present ?? 0) + (liveData?.late ?? 0);
  const pct = total > 0 ? Math.round((checkedIn / total) * 100) : 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-2 text-red-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-red-400 animate-live-dot" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-red-400" />
            </span>
            Live session
          </span>
        }
        title={course ? course.name : 'Live session'}
        subtitle="Show this QR code on the projector. Students scan it from the app to check in."
        actions={
          <button id="close-session-btn" onClick={handleClose} className="btn-danger w-full sm:w-auto" disabled={closing}>
            {closing ? <Spinner className="h-4 w-4" /> : <Icon name="stop" className="h-3.5 w-3.5" />}
            End session
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* QR Code Panel */}
        <div className="glass-card flex flex-col items-center gap-6 p-6 sm:p-8">
          <div className="w-full max-w-[320px] rounded-3xl bg-white p-4 shadow-[0_20px_60px_-20px_rgba(99,102,241,0.6)] animate-pulse-glow sm:p-5">
            {qrValue ? (
              <QRCodeSVG
                value={qrValue}
                size={512}
                bgColor="#ffffff"
                fgColor="#1e1b4b"
                level="H"
                includeMargin={false}
                style={{ width: '100%', height: 'auto', display: 'block' }}
              />
            ) : (
              <div className="grid aspect-square w-full place-items-center rounded-xl bg-slate-100 text-primary-500">
                <Spinner className="h-8 w-8" />
              </div>
            )}
          </div>

          <div className="flex w-full max-w-[320px] items-center gap-4 rounded-2xl bg-white/[0.03] p-3 ring-1 ring-inset ring-white/[0.06]">
            <CountdownRing seconds={secondsLeft} />
            <div>
              <p className="text-sm font-semibold">New code in {secondsLeft}s</p>
              <p className="text-xs text-white/45">Codes rotate every {ROTATION_SECONDS} seconds to stop sharing</p>
            </div>
          </div>
        </div>

        {/* Live Stats */}
        <div className="space-y-4">
          <div className="glass-card p-5">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[13px] font-medium text-white/50">Checked in</p>
                <p className="mt-1 font-display text-3xl font-bold tabular">
                  {checkedIn}
                  <span className="text-lg text-white/35"> / {total}</span>
                </p>
              </div>
              <span className="font-display text-2xl font-bold text-primary-300 tabular">{pct}%</span>
            </div>
            <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full bg-emerald-400 transition-all duration-700" style={{ width: `${total ? ((liveData?.present ?? 0) / total) * 100 : 0}%` }} />
              <div className="h-full bg-amber-400 transition-all duration-700" style={{ width: `${total ? ((liveData?.late ?? 0) / total) * 100 : 0}%` }} />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {[
                { label: 'Present', count: liveData?.present ?? 0, dot: 'bg-emerald-400', text: 'text-emerald-300' },
                { label: 'Late', count: liveData?.late ?? 0, dot: 'bg-amber-400', text: 'text-amber-300' },
                { label: 'Absent', count: liveData?.absent ?? 0, dot: 'bg-white/25', text: 'text-white/70' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl bg-white/[0.03] px-3 py-2.5 ring-1 ring-inset ring-white/[0.05]">
                  <p className={`font-display text-xl font-bold tabular ${s.text}`}>{s.count}</p>
                  <p className="flex items-center gap-1.5 text-[11px] text-white/45">
                    <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
                    {s.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
              <h3 className="text-sm font-semibold">Roll call</h3>
              <span className="badge-neutral">{liveData?.records?.length || 0} checked in</span>
            </div>
            <div className="max-h-[22rem] divide-y divide-white/[0.05] overflow-y-auto">
              {liveData?.records?.length > 0 ? (
                liveData.records.map((record) => (
                  <div key={record.id} className="flex items-center gap-3 px-5 py-3 animate-fade-in">
                    <Avatar name={record.name} className="h-8 w-8 text-xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{record.name}</p>
                      <p className="truncate text-xs text-white/40">{record.email}</p>
                    </div>
                    <select
                      aria-label={`Status for ${record.name}`}
                      className={`cursor-pointer rounded-lg border-0 py-1 pl-2.5 pr-7 text-xs font-semibold capitalize ring-1 ring-inset focus:ring-2 focus:ring-primary-400 ${
                        record.status === 'present'
                          ? 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/25'
                          : 'bg-amber-500/10 text-amber-300 ring-amber-500/25'
                      }`}
                      value={record.status}
                      onChange={(e) => handleOverride(record.id, e.target.value)}
                    >
                      <option value="present">Present</option>
                      <option value="late">Late</option>
                    </select>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center px-5 py-12 text-center">
                  <Spinner className="mb-3 h-5 w-5 text-primary-300" />
                  <p className="text-sm text-white/50">Waiting for students to scan…</p>
                </div>
              )}
            </div>
          </div>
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
    <Modal title="New course" subtitle="Students can be enrolled once it’s created." onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="course-name-input" className="field-label">Course name</label>
          <input
            id="course-name-input"
            className="input-field"
            placeholder="e.g. Data Structures & Algorithms"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoFocus
            required
          />
        </div>
        <div>
          <label htmlFor="course-code-input" className="field-label">Course code</label>
          <input
            id="course-code-input"
            className="input-field font-mono uppercase tracking-wider"
            placeholder="e.g. CS301"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            required
          />
        </div>
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
          <button id="create-course-submit" type="submit" className="btn-primary flex-1" disabled={loading}>
            {loading && <Spinner className="h-4 w-4" />}
            {loading ? 'Creating…' : 'Create course'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Enroll Student Modal ─────────────────────────────────────────────────
function EnrollModal({ course, onClose, onEnrolled }) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post(`/courses/${course.id}/enroll`, { studentEmail: email });
      toast.success(res.data.message);
      setEmail('');
      onEnrolled?.();
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Enrollment failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title="Enroll a student" subtitle={`${course.code} · ${course.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="enroll-email-input" className="field-label">Student email</label>
          <input
            id="enroll-email-input"
            className="input-field"
            type="email"
            placeholder="student@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoFocus
            required
          />
          <p className="mt-2 text-xs text-white/40">The student needs an account with this email first. You can add several in a row.</p>
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <button type="button" onClick={onClose} className="btn-secondary flex-1">Done</button>
          <button id="enroll-submit" type="submit" className="btn-primary flex-1" disabled={loading}>
            {loading && <Spinner className="h-4 w-4" />}
            {loading ? 'Enrolling…' : 'Enroll'}
          </button>
        </div>
      </form>
    </Modal>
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

  const totalStudents = courses.reduce((s, c) => s + Number(c.enrolled_count || 0), 0);
  const totalSessions = courses.reduce((s, c) => s + Number(c.session_count || 0), 0);
  const activeCourse = activeSession ? courses.find((c) => c.id === activeSession.course_id) : null;

  return (
    <TeacherLayout>
      {activeSession ? (
        <LiveSessionPanel
          session={activeSession}
          course={activeCourse}
          onClose={() => { setActiveSession(null); fetchCourses(); }}
        />
      ) : (
        <div className="space-y-6 animate-fade-in sm:space-y-8">
          <PageHeader
            eyebrow="Dashboard"
            title={<>Welcome back, <span className="text-gradient">{firstName(user?.name)}</span></>}
            subtitle="Start a session to take attendance, or manage your courses below."
            actions={
              <button id="create-course-btn" onClick={() => setShowCreateModal(true)} className="btn-primary w-full sm:w-auto">
                <Icon name="plus" className="h-4 w-4" strokeWidth={2.2} />
                New course
              </button>
            }
          />

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard icon="book" label="Courses" value={courses.length} />
            <StatCard icon="users" label="Students" value={totalStudents} />
            <StatCard icon="clipboard" label="Sessions held" value={totalSessions} />
            <StatCard icon="live" label="Live now" value={activeSession ? 1 : 0} tone={activeSession ? 'danger' : 'default'} />
          </div>

          <section>
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-display text-lg font-bold">Your courses</h2>
              {!loadingCourses && courses.length > 0 && <span className="text-xs text-white/40">{courses.length} total</span>}
            </div>
            {loadingCourses ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-[228px]" />
                ))}
              </div>
            ) : courses.length === 0 ? (
              <EmptyState
                icon="book"
                title="No courses yet"
                description="Create your first course, enroll students, then start a live session to take attendance."
                action={
                  <button onClick={() => setShowCreateModal(true)} className="btn-primary">
                    <Icon name="plus" className="h-4 w-4" strokeWidth={2.2} />
                    Create course
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {courses.map((course) => (
                  <CourseCard
                    key={course.id}
                    course={course}
                    onStartSession={handleStartSession}
                    onEnroll={setEnrollModal}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {showCreateModal && (
        <CreateCourseModal
          onClose={() => setShowCreateModal(false)}
          onCreated={(c) => setCourses([{ enrolled_count: 0, session_count: 0, ...c }, ...courses])}
        />
      )}
      {enrollModal && (
        <EnrollModal course={enrollModal} onClose={() => setEnrollModal(null)} onEnrolled={fetchCourses} />
      )}
    </TeacherLayout>
  );
}
