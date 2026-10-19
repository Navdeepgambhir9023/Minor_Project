const { query } = require('../config/db');

/**
 * POST /api/attendance/scan — Student scans QR token
 */
const scanAttendance = async (req, res, next) => {
  try {
    const { token } = req.body;

    if (!token) {
      return res.status(400).json({ error: 'QR token is required.' });
    }

    // 1. Find session by token
    const sessionRes = await query(
      `SELECT s.*, c.id AS course_id
       FROM attendance_sessions s
       JOIN courses c ON c.id = s.course_id
       WHERE s.qr_token = $1`,
      [token]
    );

    if (sessionRes.rows.length === 0) {
      return res.status(404).json({ error: 'Invalid QR code. No active session found.' });
    }

    const session = sessionRes.rows[0];

    // 2. Check session is active
    if (!session.is_active) {
      return res.status(410).json({ error: 'This session has been closed by the teacher.' });
    }

    // 3. Check token expiry
    if (new Date() > new Date(session.token_expires_at)) {
      return res.status(410).json({
        error: 'QR code has expired. Please wait for the teacher to refresh it.',
        code: 'TOKEN_EXPIRED',
      });
    }

    // 4. Check student is enrolled in this course
    const enrollmentRes = await query(
      'SELECT id FROM enrollments WHERE student_id = $1 AND course_id = $2',
      [req.user.id, session.course_id]
    );

    if (enrollmentRes.rows.length === 0) {
      return res.status(403).json({ error: 'You are not enrolled in this course.' });
    }

    // 5. Check for duplicate scan
    const duplicateRes = await query(
      'SELECT id, status FROM attendance_records WHERE session_id = $1 AND student_id = $2',
      [session.id, req.user.id]
    );

    if (duplicateRes.rows.length > 0) {
      return res.status(409).json({
        error: 'You have already been marked for this session.',
        code: 'ALREADY_MARKED',
        status: duplicateRes.rows[0].status,
      });
    }

    // 6. Determine status: "late" if more than 15 minutes after session started
    const minutesElapsed = (Date.now() - new Date(session.created_at).getTime()) / 1000 / 60;
    const status = minutesElapsed > 15 ? 'late' : 'present';

    // 7. Insert attendance record
    const recordRes = await query(
      'INSERT INTO attendance_records (session_id, student_id, status) VALUES ($1, $2, $3) RETURNING *',
      [session.id, req.user.id, status]
    );

    res.status(201).json({
      message: status === 'present' ? 'Attendance marked successfully!' : 'Marked as Late.',
      record: recordRes.rows[0],
      status,
      code: 'SUCCESS',
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/attendance/my — Student views own attendance records
 */
const getMyAttendance = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT 
        ar.id, ar.status, ar.timestamp,
        s.id AS session_id, s.created_at AS session_date,
        c.id AS course_id, c.name AS course_name, c.code AS course_code
       FROM attendance_records ar
       JOIN attendance_sessions s ON s.id = ar.session_id
       JOIN courses c ON c.id = s.course_id
       WHERE ar.student_id = $1
       ORDER BY ar.timestamp DESC`,
      [req.user.id]
    );
    res.json({ records: result.rows });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/attendance/course/:courseId/history — Student's history for one course
 */
const getCourseAttendanceHistory = async (req, res, next) => {
  try {
    const { courseId } = req.params;

    // Ensure student is enrolled
    const enrollRes = await query(
      'SELECT id FROM enrollments WHERE student_id = $1 AND course_id = $2',
      [req.user.id, courseId]
    );
    if (enrollRes.rows.length === 0) {
      return res.status(403).json({ error: 'Not enrolled in this course.' });
    }

    const result = await query(
      `SELECT 
        s.id AS session_id, s.created_at AS session_date, s.is_active,
        ar.status, ar.timestamp AS marked_at
       FROM attendance_sessions s
       LEFT JOIN attendance_records ar ON ar.session_id = s.id AND ar.student_id = $1
       WHERE s.course_id = $2
       ORDER BY s.created_at DESC`,
      [req.user.id, courseId]
    );

    res.json({ history: result.rows });
  } catch (err) {
    next(err);
  }
};

module.exports = { scanAttendance, getMyAttendance, getCourseAttendanceHistory };
