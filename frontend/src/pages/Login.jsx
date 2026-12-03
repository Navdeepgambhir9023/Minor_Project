import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AuthLayout from '../components/AuthLayout'
import { InputWithIcon } from '../components/AuthLayout';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';
const DEMO = {
  teacher: { email: 'teacher1@demo.com', password: 'Teacher@123', label: 'Teacher', icon: 'graduation' },
  student: { email: 'student1@demo.com', password: 'Student@123', label: 'Student', icon: 'book' },
};

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(form.email, form.password);
      toast.success(`Welcome back, ${user.name}!`);
      navigate(user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (role) => setForm({ email: DEMO[role].email, password: DEMO[role].password });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to continue to your dashboard."
      footer={
        <>
          Don’t have an account?{' '}
          <Link to="/register" className="font-semibold text-primary-300 transition-colors hover:text-primary-200">
            Create one
          </Link>
        </>
      }
    >
      <div className="glass-card p-5 sm:p-7">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="field-label">Email</label>
            <InputWithIcon icon="mail">
              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="email"
                value={form.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className="input-field input-with-icon"
                required
              />
            </InputWithIcon>
          </div>

          <div>
            <label htmlFor="login-password" className="field-label">Password</label>
            <InputWithIcon icon="lock">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                className="input-field input-with-icon pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-white/35 transition-colors hover:text-white/80"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} className="h-[18px] w-[18px]" />
              </button>
            </InputWithIcon>
          </div>

          <button id="login-submit" type="submit" className="btn-primary mt-2 w-full py-3" disabled={loading}>
            {loading ? (
              <>
                <Spinner className="h-4 w-4" />
                Signing in…
              </>
            ) : (
              <>
                Sign in
                <Icon name="arrowRight" className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-white/[0.07]" />
          <span className="eyebrow">or try a demo</span>
          <div className="h-px flex-1 bg-white/[0.07]" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          {Object.entries(DEMO).map(([role, d]) => {
            const active = form.email === d.email;
            return (
              <button
                key={role}
                type="button"
                onClick={() => fillDemo(role)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                  active
                    ? 'border-primary-400/40 bg-primary-500/10 text-primary-200'
                    : 'border-white/10 text-white/60 hover:border-white/20 hover:bg-white/[0.03] hover:text-white'
                }`}
              >
                <Icon name={d.icon} className="h-4 w-4" />
                {d.label}
              </button>
            );
          })}
        </div>
      </div>
    </AuthLayout>
  );
}
