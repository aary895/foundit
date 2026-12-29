import React, { useState } from 'react';
import { X, Lock, Mail, User, Phone, Building2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, authModalMode, setAuthModalMode, login, register } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', organization: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const isLogin = authModalMode === 'login';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isLogin) {
        await login(form.email, form.password);
      } else {
        await register(form);
      }
      setForm({ name: '', email: '', password: '', phone: '', organization: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email, password) => {
    setAuthModalMode('login');
    setForm((prev) => ({ ...prev, email, password }));
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-dark/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 relative">
        <button
          onClick={() => setAuthModalOpen(false)}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-slate-500"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-7">
          <div className="mb-5">
            <BrandLogo size="sm" />
            <h2 className="text-2xl font-extrabold text-navy mt-4">
              {isLogin ? 'Welcome back' : 'Create your free account'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {isLogin
                ? 'Sign in to track reports, AI matches, and private chats.'
                : 'Your phone number & email remain private by default.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {!isLogin && (
              <>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    required
                    type="text"
                    placeholder="Full Name"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                    <input
                      type="text"
                      placeholder="Phone (optional)"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                    />
                  </div>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                    <input
                      type="text"
                      placeholder="Campus / Org"
                      value={form.organization}
                      onChange={(e) => setForm({ ...form, organization: e.target.value })}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                required
                type="email"
                placeholder="Email address"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                required
                type="password"
                minLength={6}
                placeholder="Password (min 6 characters)"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-teal hover:bg-teal-hover text-white font-semibold py-2.5 rounded-xl text-sm shadow-sm transition disabled:opacity-60"
            >
              {submitting ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Free Account'}
            </button>
          </form>

          {/* Quick Demo Accounts */}
          <div className="mt-5 pt-4 border-t border-slate-100">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Quick Demo Credentials
            </p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => fillDemo('riya@foundit.app', 'Foundit@123')}
                className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-soft/50 text-slate-700 font-medium transition"
              >
                User (Riya)
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@foundit.app', 'Admin@2026')}
                className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-teal-soft/50 text-slate-700 font-medium transition"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillDemo('superadmin@foundit.app', 'SuperAdmin@2026')}
                className="text-xs px-2.5 py-1 rounded-lg bg-navy/10 hover:bg-navy/20 text-navy font-medium transition"
              >
                Super Admin
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 mt-5">
            {isLogin ? "Don't have an account? " : 'Already registered? '}
            <button
              type="button"
              onClick={() => {
                setAuthModalMode(isLogin ? 'register' : 'login');
                setError('');
              }}
              className="text-teal font-semibold hover:underline"
            >
              {isLogin ? 'Join Free' : 'Sign In'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
