const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleGuard');
const {
  scanAttendance,
  getMyAttendance,
  getCourseAttendanceHistory,
} = require('../controllers/attendanceController');

router.post('/scan', authenticate, requireRole('student'), scanAttendance);
router.get('/my', authenticate, requireRole('student'), getMyAttendance);
router.get('/course/:courseId/history', authenticate, requireRole('student'), getCourseAttendanceHistory);

module.exports = router;
