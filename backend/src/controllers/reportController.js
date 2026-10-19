const { query } = require('../config/db');

const toCSV = (rows) => {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.map(escape).join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))];
  return lines.join('\n');
};

/**
 * GET /api/reports/course/:id — Summary analytics for a course
 */
const getCourseReport = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify course belongs to teacher
    const courseRes = await query(
      'SELECT * FROM courses WHERE id = $1 AND teacher_id = $2',
      [id, req.user.id]
    );
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    const course = courseRes.rows[0];

    // Total sessions
    const sessionsRes = await query(
      'SELECT COUNT(*)::int AS total FROM attendance_sessions WHERE course_id = $1',
      [id]
    );
    const totalSessions = sessionsRes.rows[0].total;

    // Per-student report
    const studentReport = await query(
      `SELECT 
        u.id, u.name, u.email,
        COUNT(ar.id)::int AS sessions_attended,
        COUNT(ar.id) FILTER (WHERE ar.status = 'present')::int AS present_count,
        COUNT(ar.id) FILTER (WHERE ar.status = 'late')::int AS late_count,
        CASE
          WHEN $2 = 0 THEN 0
          ELSE ROUND((COUNT(ar.id)::numeric / $2::numeric) * 100, 1)
        END AS attendance_percentage
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       LEFT JOIN attendance_records ar ON ar.student_id = u.id
         AND ar.session_id IN (SELECT id FROM attendance_sessions WHERE course_id = $1)
       WHERE e.course_id = $1
       GROUP BY u.id, u.name, u.email
       ORDER BY attendance_percentage ASC`,
      [id, totalSessions]
    );

    // Low attendance threshold (< 75%)
    const lowAttendance = studentReport.rows.filter((s) => s.attendance_percentage < 75);

    res.json({
      course,
      totalSessions,
      students: studentReport.rows,
      lowAttendanceStudents: lowAttendance,
      summary: {
        totalEnrolled: studentReport.rows.length,
        avgAttendance:
          studentReport.rows.length > 0
            ? (
                studentReport.rows.reduce((sum, s) => sum + Number(s.attendance_percentage), 0) /
                studentReport.rows.length
              ).toFixed(1)
            : 0,
        atRiskCount: lowAttendance.length,
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/reports/course/:id/export — CSV export
 */
const exportCourseReport = async (req, res, next) => {
  try {
    const { id } = req.params;

    const courseRes = await query(
      'SELECT * FROM courses WHERE id = $1 AND teacher_id = $2',
      [id, req.user.id]
    );
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found.' });
    }
    const course = courseRes.rows[0];

    const sessionsRes = await query(
      'SELECT COUNT(*)::int AS total FROM attendance_sessions WHERE course_id = $1',
      [id]
    );
    const totalSessions = sessionsRes.rows[0].total;

    const reportData = await query(
      `SELECT 
        u.name AS "Student Name",
        u.email AS "Email",
        COUNT(ar.id)::int AS "Sessions Attended",
        COUNT(ar.id) FILTER (WHERE ar.status = 'present')::int AS "Present",
        COUNT(ar.id) FILTER (WHERE ar.status = 'late')::int AS "Late",
        $2::int AS "Total Sessions",
        CASE
          WHEN $2 = 0 THEN 0
          ELSE ROUND((COUNT(ar.id)::numeric / $2::numeric) * 100, 1)
        END AS "Attendance %"
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       LEFT JOIN attendance_records ar ON ar.student_id = u.id
         AND ar.session_id IN (SELECT id FROM attendance_sessions WHERE course_id = $1)
       WHERE e.course_id = $1
       GROUP BY u.id, u.name, u.email
       ORDER BY u.name`,
      [id, totalSessions]
    );

    const csv = toCSV(reportData.rows);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${course.code}_attendance_report.csv"`
    );
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

module.exports = { getCourseReport, exportCourseReport };
