import React, { useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

export function getPasswordStrength(pwd = '') {
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
  if (!pwd) return { score: 0, label: '', color: 'bg-slate-200' };
  if (score <= 1) return { score, label: 'Weak', color: 'bg-red-500' };
  if (score === 2) return { score, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score, label: 'Good', color: 'bg-teal' };
  return { score, label: 'Strong', color: 'bg-emerald-600' };
}

export function PasswordInput({
  value,
  onChange,
  placeholder = 'Enter password',
  required = true,
  minLength,
  showStrength = false,
  autoComplete = 'current-password',
}) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : null;

  return (
    <div className="space-y-1.5">
      <div className="relative">
        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
        <input
          type={visible ? 'text' : 'password'}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={onChange}
          className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute right-2.5 top-2 p-1.5 rounded-lg text-slate-500 hover:text-navy hover:bg-slate-100 transition"
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {showStrength && value && (
        <div className="space-y-1 px-0.5">
          <div className="grid grid-cols-4 gap-1">
            {[1, 2, 3, 4].map((lvl) => (
              <div
                key={lvl}
                className={`h-1 rounded-full transition ${
                  strength.score >= lvl ? strength.color : 'bg-slate-200'
                }`}
              />
            ))}
          </div>
          <p className="text-[11px] text-slate-500 flex justify-between">
            <span>Use 8+ chars with letters &amp; a number</span>
            <span className="font-bold text-navy">{strength.label}</span>
          </p>
        </div>
      )}
    </div>
  );
}
