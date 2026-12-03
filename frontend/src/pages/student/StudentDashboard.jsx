import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import StudentLayout, { useScanner } from './StudentLayout';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Icon from '../../components/Icon';
import { EmptyState, ProgressRing, StatCard, firstName } from '../../components/ui';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── Hero with scan call-to-action ─────────────────────────────────────────
function ScanHero({ name }) {
  const { openScanner } = useScanner();
  return (
    <section className="glass-card relative overflow-hidden p-5 sm:p-7">
      <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-primary-500/25 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-24 h-48 w-48 rounded-full bg-fuchsia-500/15 blur-3xl" />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="eyebrow mb-2">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="page-title">
            {greeting()}, <span className="text-gradient">{name}</span>
          </h1>
          <p className="page-subtitle">In class? Scan your teacher’s QR code to mark yourself present.</p>
        </div>
        <button id="open-scanner-btn" onClick={openScanner} className="btn-primary w-full py-3.5 sm:w-auto sm:px-6">
          <Icon name="scan" className="h-5 w-5" />
          Scan QR code
        </button>
      </div>
    </section>
  );
}

// ── Course Card ───────────────────────────────────────────────────────────
function StudentCourseCard({ course }) {
  const pct = Number(course.attendance_percentage);
  const atRisk = pct < 75;
  return (
    <div className="glass-card glass-card-hover flex items-center gap-4 p-4 sm:gap-5 sm:p-5">
      <ProgressRing percentage={pct} size={68} />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2">
          <span className="course-code">{course.course_code}</span>
          {atRisk && (
            <span className="badge-absent">
              <Icon name="alert" className="h-3 w-3" />
              At risk
            </span>
          )}
        </div>
        <h3 className="truncate font-semibold text-white">{course.name}</h3>
        <p className="mt-0.5 truncate text-xs text-white/40">{course.teacher_name}</p>
        <div className="mt-2.5 flex items-center gap-3 text-xs text-white/50">
          <span className="inline-flex items-center gap-1">
            <Icon name="checkCircle" className="h-3.5 w-3.5 text-emerald-400/80" />
            {course.attended_sessions} attended
          </span>
          <span className="h-1 w-1 rounded-full bg-white/20" />
          <span>{course.total_sessions} sessions</span>
        </div>
      </div>
    </div>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────
export default function StudentDashboard() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchCourses = useCallback(() => {
    return api
      .get('/courses/enrolled')
      .then((r) => setCourses(r.data.courses))
      .catch(() => toast.error('Failed to load courses'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses]);

  const avgAttendance =
    courses.length > 0
      ? (courses.reduce((s, c) => s + Number(c.attendance_percentage), 0) / courses.length).toFixed(1)
      : 0;
  const atRisk = courses.filter((c) => Number(c.attendance_percentage) < 75).length;

  return (
    <StudentLayout onScanComplete={fetchCourses}>
      <div className="space-y-6 animate-fade-in sm:space-y-8">
        <ScanHero name={firstName(user?.name)} />

        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          <StatCard icon="book" label="Courses" value={courses.length} />
          <StatCard
            icon="trend"
            label="Average"
            value={`${avgAttendance}%`}
            tone={Number(avgAttendance) >= 75 || courses.length === 0 ? 'default' : 'warning'}
          />
          <div className="col-span-2 md:col-span-1">
            <StatCard
              icon="alert"
              label="At risk"
              value={atRisk}
              tone={atRisk > 0 ? 'danger' : 'default'}
              hint={atRisk > 0 ? 'Below the 75% threshold' : 'All courses above 75%'}
            />
          </div>
        </div>

        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold">My courses</h2>
            {!loading && courses.length > 0 && <span className="text-xs text-white/40">{courses.length} enrolled</span>}
          </div>
          {loading ? (
            <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-[108px]" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <EmptyState icon="book" title="No courses yet" description="Ask your teacher to enroll you using your account email." />
          ) : (
            <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
              {courses.map((course) => (
                <StudentCourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </section>
      </div>
    </StudentLayout>
  );
}
