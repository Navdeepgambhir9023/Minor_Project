const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleGuard');
const {
  createSession,
  getSessionToken,
  getLiveAttendance,
  closeSession,
  overrideRecord,
  getCourseSessions,
} = require('../controllers/sessionController');

router.post('/', authenticate, requireRole('teacher'), createSession);
router.get('/course/:courseId', authenticate, requireRole('teacher'), getCourseSessions);
router.get('/:id/token', authenticate, requireRole('teacher'), getSessionToken);
router.get('/:id/live', authenticate, requireRole('teacher'), getLiveAttendance);
router.patch('/:id/close', authenticate, requireRole('teacher'), closeSession);
router.patch('/:id/records/:recordId', authenticate, requireRole('teacher'), overrideRecord);

module.exports = router;
