# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Smart Attendance System** — A full-stack web application for attendance tracking with QR code scanning for educational institutions.

- **Backend**: `smart-attendance-backend` (Express.js, PostgreSQL, JWT auth)
- **Frontend**: `smart-attendance-frontend` (React with TypeScript, Tailwind CSS, Vite)
- **Database**: PostgreSQL with UUID extension
- **Testing**: Jest for backend API
- **Architecture**: Role-based access (teacher/student), real-time updates with polling

## High-Level Code Architecture

### Backend Structure (`smart-attendance-backend`)

**Core Components:**
- `src/config/db.js` - PostgreSQL connection pool with query helper and logging
- `src/config/jwt.js` - JWT token generation/validation (15min access, 7d refresh)
- `src/controllers/` - Business logic:
  - `authController.js` - Registration, login, logout, profile
  - `attendanceController.js` - QR scanning, history, course reports
  - `courseController.js` - Course CRUD, enrollment management
  - `sessionController.js` - Live session management with token rotation
  - `reportController.js` - Analytics and CSV exports
- `src/routes/` - Express routers with role-based protection
- `src/middleware/` - Auth, error handling, role guards

**Key Features:**
- JWT authentication with refresh tokens
- Token rotation for sessions (15min intervals)
- Duplicate scan prevention via database constraints
- Real-time attendance status (present/late)
- Teacher controls for session management and manual overrides

### Frontend Structure (`smart-attendance-frontend`)

**Core Components:**
- `src/context/AuthContext.jsx` - Auth state with localStorage persistence
- `src/hooks/usePolling.js` - Custom polling hook for real-time updates
- `src/pages/` - Role-specific interfaces:
  - Teacher: Dashboard, course management, live sessions, reports
  - Student: Dashboard, QR scanner, attendance history
- `src/api/axios.js` - API client with auth interceptors
- `src/components/` - Reusable UI components with Tailwind CSS

**Design System:**
- Tailwind CSS with custom design tokens
- Glassmorphism-inspired UI with gradient backgrounds
- Responsive layouts with sidebar navigation
- Real-time status indicators and progress rings

### Database Schema (`schema.sql`)

**Tables:**
- `users` - UUID primary keys, role-based access
- `courses` - Teacher relationship, unique course codes
- `enrollments` - Many-to-many student-course relationships
- `attendance_sessions` - QR tokens with rotation tracking
- `attendance_records` - Duplicate prevention, status tracking

**Indexes:** Optimized for role-based queries and session lookups

## Development Commands

### Backend (`d:/projects/minor project/backend`)
```bash
# Start development server with auto-restart
npm run dev

# Start production server
npm start

# Run Jest tests
npm test

# Load initial demo data
npm run seed

# Apply database schema
npm run migrate
```

### Frontend (`d:/projects/minor project/frontend`)
```bash
# Start Vite development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### Testing
- **Backend**: `npm test` runs Jest tests in test directory
- **Test coverage**: Auth endpoints, attendance scanning, session management
- **Demo accounts**: Provided in `seed.js` for manual testing

## API Structure

### Authentication
- POST `/api/auth/register` - Create new user
- POST `/api/auth/login` - Obtain tokens
- POST `/api/auth/logout` - Clear session
- GET `/api/auth/me` - Get current user

### Courses
- POST `/api/courses` - Create course (teacher only)
- GET `/api/courses/teacher` - List teacher's courses
- GET `/api/courses/enrolled` - Student's enrolled courses
- POST `/api/courses/:id/enroll` - Enroll student by email (teacher)
- DELETE `/api/courses/:id/unenroll/:studentId` - Remove student (teacher)

### Sessions
- POST `/api/sessions` - Start live session (teacher)
- GET `/api/sessions/:id/token` - Get current QR token (teacher)
- GET `/api/sessions/:id/live` - Real-time attendance stats (teacher)
- PATCH `/api/sessions/:id/close` - End session (teacher)
- PATCH `/api/sessions/:id/records/:recordId` - Override attendance (teacher)

### Attendance
- POST `/api/attendance/scan` - Student QR scan
- GET `/api/attendance/my` - Student's attendance history
- GET `/api/attendance/course/:id/history` - Course-specific history

### Reports
- GET `/api/reports/course/:id` - Course analytics (teacher)
- GET `/api/reports/course/:id/export` - CSV export (teacher)

## Code Patterns & Conventions

### Backend
- **Error handling**: Centralized errorHandler middleware
- **Validation**: Express-validator for request validation
- **Security**: HTTP-only cookies, secure flag in production
- **Transactions**: Database client for complex operations
- **Testing**: Jest with supertest, beforeAll/afterAll for isolation

### Frontend
- **State management**: React hooks + custom polling hook
- **Auth flow**: Token stored in localStorage, auto-refresh via `/auth/me`
- **Real-time**: 5-second polling intervals for updates
- **Styling**: Tailwind CSS with custom component classes
- **Navigation**: Role-based route protection

### Database Design
- **UUID primary keys** throughout for security
- **Composite unique constraints** for business rules
- **Index optimization** for role-based queries
- **Referential integrity** with ON DELETE CASCADE

## Common Development Tasks

### For New Backend Features
1. Add new database table/column (update `schema.sql`)
2. Implement controller function in `src/controllers/`
3. Add route in `src/routes/` with appropriate role guards
4. Write tests in `tests/` directory
5. Update `package.json` scripts if needed

### For Frontend Features
1. Add new component in `src/pages/` or create reusable component
2. Implement API calls in component using existing patterns
3. Add route in `App.jsx` with proper auth guards
4. Follow existing styling patterns (Tailwind classes)
5. Use existing polling hooks for real-time data

## Important Files

### Backend Critical Files
- `src/index.js` - Express app setup
- `src/config/db.js` - Database connection
- `src/config/jwt.js` - Authentication
- `schema.sql` - Database schema
- `seed.js` - Demo data
- `package.json` - Scripts and dependencies

### Frontend Critical Files
- `src/main.jsx` - React entry point
- `src/App.jsx` - Route definitions with auth guards
- `src/context/AuthContext.jsx` - Authentication state
- `src/api/axios.js` - HTTP client
- `tailwind.config.js` - Design tokens
- `package.json` - Scripts and dependencies

## Testing Strategy

### Backend Tests (`tests/`)
- **Auth tests**: Registration, login, duplicate prevention
- **Attendance tests**: QR scanning, duplicate prevention, expired tokens
- **Session tests**: Creation, token rotation, closing, live updates
- **Test isolation**: beforeAll/afterAll cleanup of test data

### Test Data
- Uses timestamped emails to avoid conflicts
- Manual cleanup in afterAll hooks
- Demo accounts available in `seed.js` for manual testing

## Best Practices

### Backend
- Use parameterized queries to prevent SQL injection
- Implement proper error handling with status codes
- Use role-based access control consistently
- Write tests for all public endpoints
- Log errors without exposing sensitive information

### Frontend
- Use the custom `usePolling` hook for real-time data
- Leverage the auth context for user state
- Follow existing component patterns and styling
- Handle API errors consistently with toast notifications
- Implement proper loading states for async operations

### General
- Follow existing code style and naming conventions
- Use TypeScript types in frontend code
- Keep related files together (controllers, routes, middleware)
- Write comprehensive tests for business logic
- Use environment variables for configuration