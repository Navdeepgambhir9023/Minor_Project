const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { requireRole } = require('../middleware/roleGuard');
const { getCourseReport, exportCourseReport } = require('../controllers/reportController');

router.get('/course/:id', authenticate, requireRole('teacher'), getCourseReport);
router.get('/course/:id/export', authenticate, requireRole('teacher'), exportCourseReport);

module.exports = router;
