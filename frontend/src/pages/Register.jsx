import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../api/axios';
import AuthLayout, { InputWithIcon } from '../components/AuthLayout';
import Icon from '../components/Icon';
import { Spinner } from '../components/ui';

const ROLES = {
  student: { label: 'Student', icon: 'book', text: 'Scan QR codes in class and keep track of your attendance.' },
  teacher: { label: 'Teacher', icon: 'graduation', text: 'Create courses, run live sessions and view reports.' },
};

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student' });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      const user = await register(form.name, form.email, form.password, form.role);
      toast.success(`Account created! Welcome, ${user.name}!`);
      navigate(user.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It only takes a minute to get started."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary-300 transition-colors hover:text-primary-200">
            Sign in
          </Link>
        </>
      }
    >
      <div className="glass-card p-5 sm:p-7">
        <p className="field-label">I am a</p>
        <div className="mb-2 grid grid-cols-2 gap-3">
          {Object.entries(ROLES).map(([role, r]) => {
            const active = form.role === role;
            return (
              <button
                key={role}
                type="button"
                id={`role-${role}`}
                onClick={() => setForm({ ...form, role })}
                aria-pressed={active}
                className={`relative flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition-all duration-200 ${
                  active
                    ? 'border-primary-400/50 bg-primary-500/10 shadow-glow'
                    : 'border-white/10 hover:border-white/20 hover:bg-white/[0.03]'
                }`}
              >
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${active ? 'bg-primary-500/20 text-primary-200' : 'bg-white/[0.05] text-white/50'}`}>
                  <Icon name={r.icon} className="h-4 w-4" />
                </span>
                <span className={`text-sm font-semibold ${active ? 'text-white' : 'text-white/70'}`}>{r.label}</span>
                {active && (
                  <span className="absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full bg-primary-500 text-white">
                    <Icon name="check" className="h-3 w-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mb-5 text-xs text-white/40">{ROLES[form.role].text}</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="register-name" className="field-label">Full name</label>
            <InputWithIcon icon="user">
              <input
                id="register-name"
                type="text"
                name="name"
                autoComplete="name"
                value={form.name}
                onChange={handleChange}
                placeholder="Your full name"
                className="input-field input-with-icon"
                required
              />
            </InputWithIcon>
          </div>
          <div>
            <label htmlFor="register-email" className="field-label">Email</label>
            <InputWithIcon icon="mail">
              <input
                id="register-email"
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
            <label htmlFor="register-password" className="field-label">Password</label>
            <InputWithIcon icon="lock">
              <input
                id="register-password"
                type="password"
                name="password"
                autoComplete="new-password"
                value={form.password}
                onChange={handleChange}
                placeholder="At least 6 characters"
                className="input-field input-with-icon"
                minLength={6}
                required
              />
            </InputWithIcon>
          </div>

          <button id="register-submit" type="submit" className="btn-primary mt-2 w-full py-3" disabled={loading}>
            {loading ? (
              <>
                <Spinner className="h-4 w-4" />
                Creating account…
              </>
            ) : (
              <>
                Create {ROLES[form.role].label.toLowerCase()} account
                <Icon name="arrowRight" className="h-4 w-4" />
              </>
            )}
          </button>
        </form>
      </div>
    </AuthLayout>
  );
}
