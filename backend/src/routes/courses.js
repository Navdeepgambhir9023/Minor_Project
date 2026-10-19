const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleGuard');
const {
  createCourse,
  getTeacherCourses,
  enrollStudent,
  getCourseStudents,
  getEnrolledCourses,
  unenrollStudent,
} = require('../controllers/courseController');

// Teacher routes
router.post('/', authenticate, requireRole('teacher'), createCourse);
router.get('/teacher', authenticate, requireRole('teacher'), getTeacherCourses);
router.post('/:courseId/enroll', authenticate, requireRole('teacher'), enrollStudent);
router.get('/:courseId/students', authenticate, requireRole('teacher'), getCourseStudents);
router.delete('/:courseId/unenroll/:studentId', authenticate, requireRole('teacher'), unenrollStudent);

// Student routes
router.get('/enrolled', authenticate, requireRole('student'), getEnrolledCourses);

module.exports = router;
