const crypto = require('crypto');
const { query } = require('../config/db');

const ROTATION_INTERVAL_MS = parseInt(process.env.TOKEN_ROTATION_INTERVAL_MS || '15000', 10);
const SESSION_DURATION_MS = 2 * 60 * 60 * 1000; // 2 hours

// In-memory store: sessionId -> intervalId
const activeRotators = new Map();

/**
 * Generate a secure cryptographic token
 */
const generateToken = () => crypto.randomBytes(32).toString('hex');

/**
 * Rotate the QR token for a given session (updates DB)
 */
const rotateToken = async (sessionId) => {
  const newToken = generateToken();
  const tokenExpiresAt = new Date(Date.now() + ROTATION_INTERVAL_MS + 5000); // 5s grace

  try {
    await query(
      'UPDATE attendance_sessions SET qr_token = $1, token_expires_at = $2 WHERE id = $3 AND is_active = TRUE',
      [newToken, tokenExpiresAt.toISOString(), sessionId]
    );
    return newToken;
  } catch (err) {
    console.error(`[TokenRotator] Failed to rotate token for session ${sessionId}:`, err.message);
  }
};

/**
 * Start rotating the token for a session
 */
const startRotator = (sessionId) => {
  if (activeRotators.has(sessionId)) return;

  const intervalId = setInterval(() => rotateToken(sessionId), ROTATION_INTERVAL_MS);
  activeRotators.set(sessionId, intervalId);
  console.log(`[TokenRotator] Started for session ${sessionId} (every ${ROTATION_INTERVAL_MS / 1000}s)`);
};

/**
 * Stop rotating the token for a session
 */
const stopRotator = (sessionId) => {
  const intervalId = activeRotators.get(sessionId);
  if (intervalId) {
    clearInterval(intervalId);
    activeRotators.delete(sessionId);
    console.log(`[TokenRotator] Stopped for session ${sessionId}`);
  }
};

/**
 * POST /api/sessions — Teacher creates a live session
 */
const createSession = async (req, res, next) => {
  try {
    const { courseId } = req.body;
    if (!courseId) {
      return res.status(400).json({ error: 'courseId is required.' });
    }

    // Verify course belongs to this teacher
    const courseRes = await query(
      'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
      [courseId, req.user.id]
    );
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    // Close any existing active session for this course
    const existingSession = await query(
      'SELECT id FROM attendance_sessions WHERE course_id = $1 AND is_active = TRUE',
      [courseId]
    );
    if (existingSession.rows.length > 0) {
      const oldId = existingSession.rows[0].id;
      stopRotator(oldId);
      await query('UPDATE attendance_sessions SET is_active = FALSE WHERE id = $1', [oldId]);
    }

    const initialToken = generateToken();
    const tokenExpiresAt = new Date(Date.now() + ROTATION_INTERVAL_MS + 5000);
    const sessionExpiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    const result = await query(
      `INSERT INTO attendance_sessions 
       (course_id, qr_token, token_expires_at, session_expires_at, is_active)
       VALUES ($1, $2, $3, $4, TRUE) 
       RETURNING *`,
      [courseId, initialToken, tokenExpiresAt.toISOString(), sessionExpiresAt.toISOString()]
    );

    const session = result.rows[0];
    startRotator(session.id);

    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/sessions/:id/token — Teacher gets current QR token (polls every 5s)
 */
const getSessionToken = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await query(
      `SELECT s.*, c.teacher_id, c.name AS course_name
       FROM attendance_sessions s
       JOIN courses c ON c.id = s.course_id
       WHERE s.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }

    const session = result.rows[0];

    if (session.teacher_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    if (!session.is_active) {
      return res.status(410).json({ error: 'Session has been closed.' });
    }

    const nextRotationAt = new Date(session.token_expires_at).getTime() - 5000;
    const msUntilRotation = Math.max(0, nextRotationAt - Date.now());

    res.json({
      sessionId: session.id,
      qrToken: session.qr_token,
      tokenExpiresAt: session.token_expires_at,
      sessionExpiresAt: session.session_expires_at,
      msUntilRotation,
      isActive: session.is_active,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/sessions/:id/live — Live attendance counts
 */
const getLiveAttendance = async (req, res, next) => {
  try {
    const { id } = req.params;

    const sessionRes = await query(
      'SELECT s.*, c.teacher_id FROM attendance_sessions s JOIN courses c ON c.id = s.course_id WHERE s.id = $1',
      [id]
    );
    if (sessionRes.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    const session = sessionRes.rows[0];
    if (session.teacher_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    // Total enrolled
    const enrolledRes = await query(
      'SELECT COUNT(*)::int AS total FROM enrollments WHERE course_id = $1',
      [session.course_id]
    );
    const total = enrolledRes.rows[0].total;

    // Present/Late
    const recordsRes = await query(
      `SELECT u.id, u.name, u.email, ar.status, ar.timestamp
       FROM attendance_records ar
       JOIN users u ON u.id = ar.student_id
       WHERE ar.session_id = $1
       ORDER BY ar.timestamp ASC`,
      [id]
    );
    const records = recordsRes.rows;
    const presentCount = records.filter((r) => r.status === 'present').length;
    const lateCount = records.filter((r) => r.status === 'late').length;
    const absentCount = total - presentCount - lateCount;

    res.json({
      total,
      present: presentCount,
      late: lateCount,
      absent: Math.max(0, absentCount),
      records,
      isActive: session.is_active,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/sessions/:id/close — Teacher closes session
 */
const closeSession = async (req, res, next) => {
  try {
    const { id } = req.params;

    const sessionRes = await query(
      'SELECT s.*, c.teacher_id FROM attendance_sessions s JOIN courses c ON c.id = s.course_id WHERE s.id = $1',
      [id]
    );
    if (sessionRes.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    if (sessionRes.rows[0].teacher_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    stopRotator(id);
    await query('UPDATE attendance_sessions SET is_active = FALSE WHERE id = $1', [id]);

    res.json({ message: 'Session closed successfully.' });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/sessions/:id/records/:recordId — Manual status override
 */
const overrideRecord = async (req, res, next) => {
  try {
    const { id, recordId } = req.params;
    const { status } = req.body;

    if (!['present', 'late'].includes(status)) {
      return res.status(400).json({ error: "Status must be 'present' or 'late'." });
    }

    const sessionRes = await query(
      'SELECT s.*, c.teacher_id FROM attendance_sessions s JOIN courses c ON c.id = s.course_id WHERE s.id = $1',
      [id]
    );
    if (sessionRes.rows.length === 0) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    if (sessionRes.rows[0].teacher_id !== req.user.id) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const result = await query(
      'UPDATE attendance_records SET status = $1 WHERE id = $2 AND session_id = $3 RETURNING *',
      [status, recordId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Record not found.' });
    }

    res.json({ record: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/sessions/course/:courseId — Teacher views all sessions for a course
 */
const getCourseSessions = async (req, res, next) => {
  try {
    const { courseId } = req.params;

    const courseRes = await query(
      'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
      [courseId, req.user.id]
    );
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    const result = await query(
      `SELECT s.*, 
        COUNT(ar.id)::int AS marked_count
       FROM attendance_sessions s
       LEFT JOIN attendance_records ar ON ar.session_id = s.id
       WHERE s.course_id = $1
       GROUP BY s.id
       ORDER BY s.created_at DESC`,
      [courseId]
    );

    res.json({ sessions: result.rows });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createSession,
  getSessionToken,
  getLiveAttendance,
  closeSession,
  overrideRecord,
  getCourseSessions,
  startRotator,
};
