import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  KeyRound,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  MapPin,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { PasswordInput } from '../components/PasswordInput';

export function AuthPage() {
  const { login, register, publicSettings } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'reset'
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Login form
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Signup & Reset shared OTP state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpToken, setOtpToken] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const resetMessages = () => {
    setError('');
    setInfo('');
  };

  const switchMode = (next) => {
    setMode(next);
    resetMessages();
    setOtpCode('');
    setOtpSent(false);
    setOtpVerified(false);
    setOtpToken('');
    setPassword('');
    setConfirmPassword('');
  };

  const handleSendOtp = async (purpose) => {
    resetMessages();
    if (!phone.trim() || phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid 10-digit mobile number first.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await apiFetch('/auth/send-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), purpose }),
      });
      setOtpSent(true);
      setOtpVerified(false);
      setOtpToken('');
      setResendIn(60);
      setInfo(res.message || `OTP sent via SMS to ${res.phone}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (purpose) => {
    resetMessages();
    if (!/^\d{6}$/.test(otpCode.trim())) {
      setError('Enter the 6-digit OTP received on your mobile phone.');
      return;
    }
    setOtpBusy(true);
    try {
      const res = await apiFetch('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), otp: otpCode.trim(), purpose }),
      });
      setOtpVerified(true);
      setOtpToken(res.otpVerificationToken);
      setInfo('Mobile number verified! Now create your password below.');
    } catch (err) {
      setError(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    resetMessages();
    setSubmitting(true);
    try {
      await login(loginId.trim(), loginPassword);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    resetMessages();
    if (publicSettings?.requireOtpOnSignup && !otpVerified) {
      setError('Please verify your mobile number with SMS OTP first.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        organization: organization.trim(),
        password,
        confirmPassword,
        otpVerificationToken: otpToken,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    resetMessages();
    if (!otpVerified) {
      setError('Please verify your mobile number with SMS OTP first.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          phone: phone.trim(),
          newPassword: password,
          confirmPassword,
          otpVerificationToken: otpToken,
        }),
      });
      setInfo(res.message || 'Password updated! Please sign in.');
      setMode('login');
      setLoginId(phone.trim());
      setPassword('');
      setConfirmPassword('');
      setOtpCode('');
      setOtpSent(false);
      setOtpVerified(false);
      setOtpToken('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const requireOtp = publicSettings?.requireOtpOnSignup !== false;
  const allowReg = publicSettings?.allowRegistrations !== false;

  return (
    <div className="min-h-screen bg-[#F6F8FA] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-navy text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-0 opacity-25 pointer-events-none bg-[radial-gradient(circle_at_15%_15%,#0D9488_0%,transparent_48%),radial-gradient(circle_at_85%_85%,#EA580C_0%,transparent_42%)]" />
        <div className="relative z-10">
          <BrandLogo light />
        </div>

        <div className="relative z-10 space-y-5">
          <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 px-3 py-1 rounded-full text-xs font-semibold text-teal-soft">
            <ShieldCheck className="w-3.5 h-3.5" />
            Verified Accounts · Privacy First
          </span>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Reunite lost belongings <span className="text-teal-300">faster and safer.</span>
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-md">
            Sign in with your verified account to report lost or found items, check AI matches with or
            without uploading a photo, and coordinate safe returns privately.
          </p>

          <div className="space-y-3 pt-2 text-xs text-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-teal-300" />
              </div>
              AI matching — check found items with or without photos
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
                <MapPin className="w-4 h-4 text-amber-300" />
              </div>
              Location-aware search across campuses, malls, and transit
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-white/10 flex items-center justify-center">
                <Phone className="w-4 h-4 text-emerald-300" />
              </div>
              Mobile OTP verification &amp; hidden contact info by default
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          © 2026 FOUNDIT! · Free Smart Lost &amp; Found Platform
        </p>
      </div>

      {/* Right Auth Card */}
      <div className="lg:col-span-7 flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/90 shadow-soft p-6 sm:p-8 space-y-5">
          <div className="lg:hidden flex justify-center mb-2">
            <BrandLogo />
          </div>

          {publicSettings?.platformAnnouncement && (
            <div className="p-3 rounded-xl bg-teal-soft/40 border border-teal/30 text-xs font-medium text-navy">
              {publicSettings.platformAnnouncement}
            </div>
          )}

          <div>
            <h2 className="text-2xl font-extrabold text-navy">
              {mode === 'login' && 'Sign in to FOUNDIT!'}
              {mode === 'register' && 'Create your account'}
              {mode === 'reset' && 'Reset your password'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {mode === 'login' && 'Enter your registered mobile number or email and password.'}
              {mode === 'register' && 'Verify your mobile number via SMS OTP and create a strong password.'}
              {mode === 'reset' && 'Verify your registered mobile number via OTP to set a new password.'}
            </p>
          </div>

          {/* Tabs */}
          {mode !== 'reset' && (
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 text-xs font-bold rounded-xl transition ${
                  mode === 'login' ? 'bg-white text-navy shadow-sm' : 'text-slate-500 hover:text-navy'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                disabled={!allowReg}
                onClick={() => switchMode('register')}
                className={`py-2 text-xs font-bold rounded-xl transition disabled:opacity-40 ${
                  mode === 'register' ? 'bg-white text-navy shadow-sm' : 'text-slate-500 hover:text-navy'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          {/* SIGN IN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-navy block mb-1">Mobile Number or Email</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    placeholder="+91 9876543210 or email"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-navy">Password</label>
                  <button
                    type="button"
                    onClick={() => switchMode('reset')}
                    className="text-[11px] font-semibold text-teal hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <PasswordInput
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-teal hover:bg-teal-hover text-white font-bold py-3 rounded-xl text-sm shadow-sm transition disabled:opacity-60"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}

          {/* REGISTER FORM WITH MOBILE SMS OTP + PASSWORD CREATION */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-navy block mb-1">Full Name *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    required
                    type="text"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                  />
                </div>
              </div>

              {/* Mobile Number + Send OTP */}
              <div>
                <label className="text-xs font-semibold text-navy block mb-1">
                  Mobile Number * {requireOtp && '(SMS OTP Verification)'}
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      required
                      type="tel"
                      disabled={otpVerified}
                      placeholder="10-digit mobile (+91 default)"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm disabled:bg-emerald-50 disabled:text-emerald-800 focus:outline-none focus:ring-2 focus:ring-teal"
                    />
                  </div>
                  {requireOtp && !otpVerified && (
                    <button
                      type="button"
                      disabled={otpBusy || resendIn > 0}
                      onClick={() => handleSendOtp('signup')}
                      className="shrink-0 px-3.5 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-white text-xs font-bold transition disabled:opacity-50"
                    >
                      {otpBusy ? 'Sending...' : resendIn > 0 ? `Resend (${resendIn}s)` : otpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  )}
                  {otpVerified && (
                    <span className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-100 text-emerald-700 text-xs font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                    </span>
                  )}
                </div>
                {requireOtp && publicSettings && !publicSettings.smsConfigured && (
                  <p className="text-[11px] text-amber-700 mt-1">
                    Note: Real SMS OTP gateway is not configured on the server yet. Admin must add Twilio,
                    Fast2SMS, or MSG91 keys in Render settings for live SMS delivery.
                  </p>
                )}
              </div>

              {/* 6-digit OTP Input */}
              {requireOtp && otpSent && !otpVerified && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="text-xs font-bold text-navy flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-teal" /> Enter 6-Digit SMS OTP
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      placeholder="6-digit code"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm tracking-[0.25em] font-bold text-center focus:outline-none focus:ring-2 focus:ring-teal"
                    />
                    <button
                      type="button"
                      disabled={otpBusy || otpCode.length !== 6}
                      onClick={() => handleVerifyOtp('signup')}
                      className="px-4 py-2 rounded-xl bg-teal hover:bg-teal-hover text-white text-xs font-bold disabled:opacity-50"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="email"
                    placeholder="Email (optional)"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                  />
                </div>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    placeholder="Campus / Org"
                    value={organization}
                    onChange={(e) => setOrganization(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                  />
                </div>
              </div>

              {/* Password Creation with Eye Icon + Strength Meter */}
              <div>
                <label className="text-xs font-semibold text-navy block mb-1">Create Password *</label>
                <PasswordInput
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars (letters + number)"
                  minLength={8}
                  showStrength
                  autoComplete="new-password"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-navy block mb-1">Confirm Password *</label>
                <PasswordInput
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  minLength={8}
                  autoComplete="new-password"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || (requireOtp && !otpVerified)}
                className="w-full bg-teal hover:bg-teal-hover text-white font-bold py-3 rounded-xl text-sm shadow-sm transition disabled:opacity-50"
              >
                {submitting ? 'Creating account...' : 'Create Free Account'}
              </button>
            </form>
          )}

          {/* RESET PASSWORD VIA MOBILE OTP */}
          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-navy block mb-1">Registered Mobile Number *</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      required
                      type="tel"
                      disabled={otpVerified}
                      placeholder="10-digit mobile number"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal"
                    />
                  </div>
                  {!otpVerified && (
                    <button
                      type="button"
                      disabled={otpBusy || resendIn > 0}
                      onClick={() => handleSendOtp('reset')}
                      className="shrink-0 px-3.5 py-2.5 rounded-xl bg-navy text-white text-xs font-bold disabled:opacity-50"
                    >
                      {otpBusy ? 'Sending...' : resendIn > 0 ? `${resendIn}s` : 'Send OTP'}
                    </button>
                  )}
                </div>
              </div>

              {otpSent && !otpVerified && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="6-digit OTP"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="flex-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-bold text-center tracking-[0.25em]"
                  />
                  <button
                    type="button"
                    disabled={otpBusy || otpCode.length !== 6}
                    onClick={() => handleVerifyOtp('reset')}
                    className="px-4 py-2 rounded-xl bg-teal text-white text-xs font-bold disabled:opacity-50"
                  >
                    Verify
                  </button>
                </div>
              )}

              {otpVerified && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-navy block mb-1">New Password *</label>
                    <PasswordInput
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong new password"
                      minLength={8}
                      showStrength
                      autoComplete="new-password"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-navy block mb-1">Confirm New Password *</label>
                    <PasswordInput
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      minLength={8}
                      autoComplete="new-password"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full bg-teal hover:bg-teal-hover text-white font-bold py-3 rounded-xl text-sm"
                  >
                    {submitting ? 'Updating...' : 'Save New Password'}
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full text-xs font-semibold text-slate-500 hover:text-navy pt-1"
              >
                ← Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
