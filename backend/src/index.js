require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/auth');
const courseRoutes = require('./routes/courses');
const sessionRoutes = require('./routes/sessions');
const attendanceRoutes = require('./routes/attendance');
const reportRoutes = require('./routes/reports');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();
// Not 5000: macOS reserves that port for AirPlay Receiver, which answers API calls with 403.
const PORT = process.env.PORT || 5050;

// =============================================
// Middleware
// =============================================
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://192.168.1.13:5173',
  'http://192.168.1.13',
  'https://7j19nnwt-5173.inc1.devtunnels.ms',
  'https://7j19nnwt-5000.inc1.devtunnels.ms',
  'https://minor-project-tan-eight.vercel.app',
];

// Allow any private LAN IP for mobile testing (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
const lanIpRegex = /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+)(:\d+)?$/;

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (lanIpRegex.test(origin)) return callback(null, true);
      callback(new Error(`CORS: Origin ${origin} not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// =============================================
// Health check
// =============================================
app.get('/health', (req, res) => {
  res.json({ status: 'ok', env: process.env.NODE_ENV, timestamp: new Date().toISOString() });
});

// =============================================
// API Routes
// =============================================
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/reports', reportRoutes);

// 404 catch-all
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found.` });
});

// =============================================
// Global Error Handler
// =============================================
app.use(errorHandler);

// =============================================
// Start Server
// =============================================
app.listen(PORT, () => {
  console.log(`\n🚀 Smart Attendance API running on http://localhost:${PORT}`);
  console.log(`📦 Environment: ${process.env.NODE_ENV}`);
  console.log(`🔗 Frontend allowed: ${process.env.FRONTEND_URL}\n`);
});

module.exports = app; // for testing
