import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import Reports from './pages/teacher/Reports';
import StudentDashboard from './pages/student/StudentDashboard';
import History from './pages/student/History';
import Icon from './components/Icon';

// ── Route Guards ───────────────────────────────────────────────────────────
function RequireAuth({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4 animate-fade-in">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-gradient animate-pulse-glow">
            <Icon name="qr" className="h-6 w-6 text-white" strokeWidth={2.2} />
          </div>
          <p className="text-sm text-white/45">Loading your workspace…</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (role && user.role !== role) {
    return <Navigate to={user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard'} replace />;
  }

  return children;
}

function RedirectIfAuthed({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard'} replace />;
  }
  return children;
}

// ── App ────────────────────────────────────────────────────────────────────
function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/login" replace />} />

      <Route path="/login" element={
        <RedirectIfAuthed><Login /></RedirectIfAuthed>
      } />
      <Route path="/register" element={
        <RedirectIfAuthed><Register /></RedirectIfAuthed>
      } />

      {/* Teacher Routes */}
      <Route path="/teacher/dashboard" element={
        <RequireAuth role="teacher"><TeacherDashboard /></RequireAuth>
      } />
      <Route path="/teacher/reports" element={
        <RequireAuth role="teacher"><Reports /></RequireAuth>
      } />

      {/* Student Routes */}
      <Route path="/student/dashboard" element={
        <RequireAuth role="student"><StudentDashboard /></RequireAuth>
      } />
      <Route path="/student/history" element={
        <RequireAuth role="student"><History /></RequireAuth>
      } />

      {/* Catch all */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster
          position="top-center"
          gutter={10}
          containerStyle={{ top: 'calc(16px + env(safe-area-inset-top))' }}
          toastOptions={{
            duration: 3500,
            style: {
              background: 'rgba(24, 24, 34, 0.92)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '14px',
              fontSize: '14px',
              fontWeight: 500,
              padding: '10px 14px',
              backdropFilter: 'blur(16px)',
              boxShadow: '0 12px 32px -12px rgba(0,0,0,0.7)',
            },
            success: { iconTheme: { primary: '#34d399', secondary: '#0b0b12' } },
            error: { iconTheme: { primary: '#f87171', secondary: '#0b0b12' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}
