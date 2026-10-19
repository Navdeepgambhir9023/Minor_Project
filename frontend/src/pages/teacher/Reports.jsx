import React, { useState, useEffect, useCallback } from 'react';
import TeacherLayout from './TeacherLayout';
import api from '../../api/axios';
import toast from 'react-hot-toast';

function AttendanceBar({ percentage }) {
  const color =
    percentage >= 75 ? '#10b981' : percentage >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 bg-surface-700 rounded-full h-2">
        <div
          className="h-2 rounded-full transition-all duration-700"
          style={{ width: `${percentage}%`, backgroundColor: color }}
        />
      </div>
      <span
        className="text-sm font-bold tabular-nums w-12 text-right"
        style={{ color }}
      >
        {percentage}%
      </span>
    </div>
  );
}

export default function Reports() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [report, setReport] = useState(null);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);

  useEffect(() => {
    api.get('/courses/teacher').then((r) => {
      setCourses(r.data.courses);
      setLoadingCourses(false);
    });
  }, []);

  const loadReport = useCallback(async (courseId) => {
    setLoadingReport(true);
    try {
      const res = await api.get(`/reports/course/${courseId}`);
      setReport(res.data);
      setSelectedCourse(courseId);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to load report');
    } finally {
      setLoadingReport(false);
    }
  }, []);

  const handleExport = async () => {
    try {
      const res = await api.get(`/reports/course/${selectedCourse}/export`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report?.course?.code}_attendance_report.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('Report downloaded!');
    } catch {
      toast.error('Export failed');
    }
  };

  return (
    <TeacherLayout>
      <div className="space-y-6 animate-fade-in">
        <div>
          <h1 className="text-2xl font-bold">📊 Attendance Reports</h1>
          <p className="text-white/50 mt-1">View analytics and export reports per course</p>
        </div>

        {/* Course Selector */}
        <div className="glass-card p-4">
          <label className="block text-sm font-medium text-white/70 mb-2">Select Course</label>
          {loadingCourses ? (
            <div className="h-10 bg-surface-700 rounded-xl animate-pulse" />
          ) : (
            <div className="flex gap-3 flex-wrap">
              {courses.map((c) => (
                <button
                  key={c.id}
                  id={`report-course-${c.id}`}
                  onClick={() => loadReport(c.id)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all border ${
                    selectedCourse === c.id
                      ? 'text-white border-primary-500/50'
                      : 'text-white/50 border-white/10 hover:border-white/20 hover:text-white/70'
                  }`}
                  style={selectedCourse === c.id ? { background: 'linear-gradient(135deg, rgba(99,102,241,0.2), rgba(139,92,246,0.15))' } : {}}
                >
                  {c.code} — {c.name}
                </button>
              ))}
              {courses.length === 0 && (
                <p className="text-white/30 text-sm">No courses found</p>
              )}
            </div>
          )}
        </div>

        {/* Report Panel */}
        {loadingReport && (
          <div className="glass-card p-12 text-center">
            <svg className="w-8 h-8 animate-spin text-primary-400 mx-auto" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          </div>
        )}

        {report && !loadingReport && (
          <div className="space-y-5 animate-slide-up">
            {/* Summary cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Total Sessions', value: report.totalSessions, icon: '📋' },
                { label: 'Enrolled Students', value: report.summary.totalEnrolled, icon: '👥' },
                { label: 'Avg Attendance', value: `${report.summary.avgAttendance}%`, icon: '📈' },
                { label: 'At Risk (<75%)', value: report.summary.atRiskCount, icon: '⚠️', danger: true },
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

            {/* At-risk alert */}
            {report.lowAttendanceStudents.length > 0 && (
              <div className="glass-card p-4 border-red-500/30 border bg-red-500/5">
                <p className="text-red-400 font-semibold text-sm mb-2">
                  ⚠️ {report.lowAttendanceStudents.length} student(s) below 75% attendance threshold
                </p>
                <div className="flex flex-wrap gap-2">
                  {report.lowAttendanceStudents.map((s) => (
                    <span key={s.id} className="badge-absent">{s.name} ({s.attendance_percentage}%)</span>
                  ))}
                </div>
              </div>
            )}

            {/* Student table */}
            <div className="glass-card overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                <h3 className="font-semibold">{report.course.name} — Student Report</h3>
                <button id="export-csv-btn" onClick={handleExport} className="btn-secondary text-sm py-2">
                  ⬇ Export CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      {['Student', 'Email', 'Present', 'Late', 'Total Sessions', 'Attendance'].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-white/50 uppercase tracking-wider">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {report.students.map((s) => (
                      <tr key={s.id} className="hover:bg-white/3 transition-colors">
                        <td className="px-4 py-3 font-medium">{s.name}</td>
                        <td className="px-4 py-3 text-white/50">{s.email}</td>
                        <td className="px-4 py-3">
                          <span className="badge-present">{s.present_count}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="badge-late">{s.late_count}</span>
                        </td>
                        <td className="px-4 py-3 text-white/60">{report.totalSessions}</td>
                        <td className="px-4 py-3 w-48">
                          <AttendanceBar percentage={Number(s.attendance_percentage)} />
                        </td>
                      </tr>
                    ))}
                    {report.students.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-white/30">No students enrolled</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </TeacherLayout>
  );
}
