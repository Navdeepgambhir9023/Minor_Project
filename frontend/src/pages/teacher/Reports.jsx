import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import TeacherLayout from './TeacherLayout';
import api from '../../api/axios';
import Icon from '../../components/Icon';
import { AttendanceBar, Avatar, EmptyState, PageHeader, StatCard } from '../../components/ui';

export default function Reports() {
  const [courses, setCourses] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [report, setReport] = useState(null);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingReport, setLoadingReport] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api
      .get('/courses/teacher')
      .then((r) => setCourses(r.data.courses))
      .catch(() => toast.error('Failed to load courses'))
      .finally(() => setLoadingCourses(false));
  }, []);

  const loadReport = useCallback(async (courseId) => {
    setSelectedCourse(courseId);
    setLoadingReport(true);
    try {
      const res = await api.get(`/reports/course/${courseId}`);
      setReport(res.data);
    } catch (err) {
      toast.error(err?.response?.data?.error || 'Failed to load report');
    } finally {
      setLoadingReport(false);
    }
  }, []);

  const handleExport = async () => {
    setExporting(true);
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
    } finally {
      setExporting(false);
    }
  };

  return (
    <TeacherLayout>
      <div className="space-y-6 animate-fade-in sm:space-y-8">
        <PageHeader
          eyebrow="Analytics"
          title="Attendance reports"
          subtitle="Pick a course to see how each student is doing, and export the data."
          actions={
            report && !loadingReport ? (
              <button id="export-csv-btn" onClick={handleExport} className="btn-secondary w-full sm:w-auto" disabled={exporting}>
                <Icon name="download" className="h-4 w-4" />
                {exporting ? 'Exporting…' : 'Export CSV'}
              </button>
            ) : null
          }
        />

        {/* Course selector: horizontally scrollable chips */}
        <div>
          <p className="eyebrow mb-3">Course</p>
          {loadingCourses ? (
            <div className="flex gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton h-10 w-40 rounded-xl" />
              ))}
            </div>
          ) : courses.length === 0 ? (
            <p className="text-sm text-white/40">No courses yet. Create one from the dashboard.</p>
          ) : (
            <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {courses.map((c) => {
                const active = selectedCourse === c.id;
                return (
                  <button
                    key={c.id}
                    id={`report-course-${c.id}`}
                    onClick={() => loadReport(c.id)}
                    className={`flex flex-shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                      active
                        ? 'border-primary-400/40 bg-primary-500/10 text-white shadow-glow'
                        : 'border-white/10 text-white/60 hover:border-white/20 hover:bg-white/[0.03] hover:text-white'
                    }`}
                  >
                    <span className="font-mono text-[11px] font-semibold tracking-wider text-primary-300">{c.code}</span>
                    <span className="max-w-[14rem] truncate">{c.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {loadingReport && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="skeleton h-[116px]" />
              ))}
            </div>
            <div className="skeleton h-72" />
          </div>
        )}

        {!report && !loadingReport && courses.length > 0 && (
          <EmptyState icon="chart" title="Select a course" description="Choose a course above to load its attendance report." />
        )}

        {report && !loadingReport && (
          <div className="space-y-5 animate-slide-up">
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard icon="clipboard" label="Sessions" value={report.totalSessions} />
              <StatCard icon="users" label="Students" value={report.summary.totalEnrolled} />
              <StatCard
                icon="trend"
                label="Average"
                value={`${report.summary.avgAttendance}%`}
                tone={Number(report.summary.avgAttendance) >= 75 || report.summary.totalEnrolled === 0 ? 'success' : 'warning'}
              />
              <StatCard
                icon="alert"
                label="At risk"
                value={report.summary.atRiskCount}
                tone={report.summary.atRiskCount > 0 ? 'danger' : 'default'}
                hint="Below 75%"
              />
            </div>

            {report.lowAttendanceStudents.length > 0 && (
              <div className="glass-card border-red-500/20 bg-red-500/[0.04] p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-xl bg-red-500/10 text-red-300 ring-1 ring-inset ring-red-400/25">
                    <Icon name="alert" className="h-[18px] w-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-red-200">
                      {report.lowAttendanceStudents.length} student{report.lowAttendanceStudents.length === 1 ? '' : 's'} below the 75% threshold
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {report.lowAttendanceStudents.map((s) => (
                        <span key={s.id} className="badge-absent">
                          {s.name} · {s.attendance_percentage}%
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="glass-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4">
                <div className="min-w-0">
                  <h3 className="truncate font-semibold">{report.course.name}</h3>
                  <p className="text-xs text-white/40">{report.students.length} students</p>
                </div>
                <span className="course-code">{report.course.code}</span>
              </div>

              {report.students.length === 0 ? (
                <p className="px-5 py-12 text-center text-sm text-white/40">No students enrolled yet.</p>
              ) : (
                <>
                  {/* Table on md+ */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-white/[0.06]">
                          {['Student', 'Present', 'Late', 'Sessions', 'Attendance'].map((h) => (
                            <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-white/40">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.05]">
                        {report.students.map((s) => (
                          <tr key={s.id} className="transition-colors hover:bg-white/[0.02]">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <Avatar name={s.name} className="h-8 w-8 text-xs" />
                                <div className="min-w-0">
                                  <p className="truncate font-medium">{s.name}</p>
                                  <p className="truncate text-xs text-white/40">{s.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3.5"><span className="badge-present tabular">{s.present_count}</span></td>
                            <td className="px-5 py-3.5"><span className="badge-late tabular">{s.late_count}</span></td>
                            <td className="px-5 py-3.5 text-white/60 tabular">{report.totalSessions}</td>
                            <td className="w-56 px-5 py-3.5"><AttendanceBar percentage={Number(s.attendance_percentage)} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Cards on mobile */}
                  <div className="divide-y divide-white/[0.05] md:hidden">
                    {report.students.map((s) => (
                      <div key={s.id} className="space-y-3 px-4 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar name={s.name} className="h-9 w-9 text-xs" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{s.name}</p>
                            <p className="truncate text-xs text-white/40">{s.email}</p>
                          </div>
                        </div>
                        <AttendanceBar percentage={Number(s.attendance_percentage)} />
                        <div className="flex items-center gap-2 text-xs">
                          <span className="badge-present tabular">{s.present_count} present</span>
                          <span className="badge-late tabular">{s.late_count} late</span>
                          <span className="ml-auto text-white/40 tabular">of {report.totalSessions}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </TeacherLayout>
  );
}
