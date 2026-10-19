const { query } = require('../config/db');

/**
 * POST /api/courses — Teacher creates a course
 */
const createCourse = async (req, res, next) => {
  try {
    const { name, code } = req.body;
    if (!name || !code) {
      return res.status(400).json({ error: 'Course name and code are required.' });
    }

    const result = await query(
      'INSERT INTO courses (name, code, teacher_id) VALUES ($1, $2, $3) RETURNING *',
      [name.trim(), code.trim().toUpperCase(), req.user.id]
    );
    res.status(201).json({ course: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'A course with this code already exists.' });
    }
    next(err);
  }
};

/**
 * GET /api/courses — Teacher lists own courses
 */
const getTeacherCourses = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT c.*, 
        COUNT(DISTINCT e.student_id)::int AS enrolled_count,
        COUNT(DISTINCT s.id)::int AS session_count
       FROM courses c
       LEFT JOIN enrollments e ON e.course_id = c.id
       LEFT JOIN attendance_sessions s ON s.course_id = c.id
       WHERE c.teacher_id = $1
       GROUP BY c.id
       ORDER BY c.created_at DESC`,
      [req.user.id]
    );
    res.json({ courses: result.rows });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/courses/:id/enroll — Teacher enrolls a student by email
 */
const enrollStudent = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    const { studentEmail } = req.body;

    if (!studentEmail) {
      return res.status(400).json({ error: 'Student email is required.' });
    }

    // Verify course belongs to this teacher
    const courseRes = await query(
      'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
      [courseId, req.user.id]
    );
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    // Find student
    const studentRes = await query(
      "SELECT id, name, email FROM users WHERE email = $1 AND role = 'student'",
      [studentEmail.toLowerCase()]
    );
    if (studentRes.rows.length === 0) {
      return res.status(404).json({ error: 'No student account found with this email.' });
    }

    const student = studentRes.rows[0];
    await query(
      'INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2)',
      [student.id, courseId]
    );

    res.status(201).json({ message: `${student.name} enrolled successfully.`, student });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Student is already enrolled in this course.' });
    }
    next(err);
  }
};

/**
 * GET /api/courses/:courseId/students — Teacher views enrolled students
 */
const getCourseStudents = async (req, res, next) => {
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
      `SELECT u.id, u.name, u.email, e.enrolled_at,
        COUNT(ar.id)::int AS sessions_attended
       FROM enrollments e
       JOIN users u ON u.id = e.student_id
       LEFT JOIN attendance_records ar ON ar.student_id = u.id
       LEFT JOIN attendance_sessions s ON s.id = ar.session_id AND s.course_id = $1
       WHERE e.course_id = $1
       GROUP BY u.id, u.name, u.email, e.enrolled_at
       ORDER BY u.name`,
      [courseId]
    );
    res.json({ students: result.rows });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/courses/enrolled — Student views enrolled courses with attendance %
 */
const getEnrolledCourses = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT 
        c.id, c.name, c.code,
        u.name AS teacher_name,
        COUNT(DISTINCT s.id)::int AS total_sessions,
        COUNT(DISTINCT ar.session_id)::int AS attended_sessions,
        CASE 
          WHEN COUNT(DISTINCT s.id) = 0 THEN 0
          ELSE ROUND((COUNT(DISTINCT ar.session_id)::numeric / COUNT(DISTINCT s.id)::numeric) * 100, 1)
        END AS attendance_percentage
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       JOIN users u ON u.id = c.teacher_id
       LEFT JOIN attendance_sessions s ON s.course_id = c.id
       LEFT JOIN attendance_records ar ON ar.session_id = s.id AND ar.student_id = $1
       WHERE e.student_id = $1
       GROUP BY c.id, c.name, c.code, u.name
       ORDER BY c.name`,
      [req.user.id]
    );
    res.json({ courses: result.rows });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/courses/:id/unenroll/:studentId — Teacher removes a student
 */
const unenrollStudent = async (req, res, next) => {
  try {
    const { courseId, studentId } = req.params;

    const courseRes = await query(
      'SELECT id FROM courses WHERE id = $1 AND teacher_id = $2',
      [courseId, req.user.id]
    );
    if (courseRes.rows.length === 0) {
      return res.status(404).json({ error: 'Course not found.' });
    }

    await query(
      'DELETE FROM enrollments WHERE student_id = $1 AND course_id = $2',
      [studentId, courseId]
    );

    res.json({ message: 'Student unenrolled successfully.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createCourse,
  getTeacherCourses,
  enrollStudent,
  getCourseStudents,
  getEnrolledCourses,
  unenrollStudent,
};
