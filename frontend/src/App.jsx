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

// ── Route Guards ───────────────────────────────────────────────────────────
function RequireAuth({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl animate-pulse-glow"
               style={{ background: 'linear-gradient(135deg, #6366f1, #8b5cf6)' }} />
          <p className="text-white/50 text-sm">Loading...</p>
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
          position="top-right"
          toastOptions={{
            style: {
              background: '#1a1828',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '12px',
              fontSize: '14px',
            },
            success: { iconTheme: { primary: '#10b981', secondary: '#fff' } },
            error: { iconTheme: { primary: '#ef4444', secondary: '#fff' } },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  );
}
