import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Lock, Save, ShieldCheck, Trash2, User } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { ItemCard } from '../components/ItemCard';

export function ProfilePage() {
  const { user, setUser, openAuthModal } = useAuth();
  const [form, setForm] = useState({ name: '', phone: '', organization: '', privacy: {} });
  const [myItems, setMyItems] = useState([]);
  const [savedMsg, setSavedMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      phone: user.phone || '',
      organization: user.organization || '',
      privacy: user.privacy || {},
    });
    apiFetch('/items?mine=true&status=all')
      .then((d) => setMyItems(d.items || []))
      .catch(() => {});
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-soft space-y-4">
          <Lock className="w-10 h-10 text-teal mx-auto" />
          <h1 className="text-2xl font-extrabold text-navy">Sign in to view your profile</h1>
          <button onClick={() => openAuthModal('login')} className="px-6 py-2.5 rounded-xl bg-teal text-white font-semibold text-sm">
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSavedMsg('');
    const res = await apiFetch('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(form),
    });
    setUser(res.user);
    setSavedMsg('Profile & privacy settings updated successfully.');
  };

  const togglePrivacy = (key) => {
    setForm((prev) => ({
      ...prev,
      privacy: { ...prev.privacy, [key]: !prev.privacy?.[key] },
    }));
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl text-white text-xl font-extrabold flex items-center justify-center shadow-sm"
            style={{ backgroundColor: user.avatarColor || '#0D9488' }}
          >
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy">{user.name}</h1>
            <p className="text-sm text-slate-500">{user.email} · {user.organization || 'FOUNDIT! Member'}</p>
          </div>
        </div>

        <Link to="/report" className="px-5 py-2.5 rounded-xl bg-teal hover:bg-teal-hover text-white font-bold text-sm">
          + New Report
        </Link>
      </div>

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy flex items-center gap-2">
            <User className="w-5 h-5 text-teal" /> Account Details
          </h2>
          <div>
            <label className="text-xs font-semibold text-navy block mb-1">Full Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-navy block mb-1">Phone Number</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-navy block mb-1">Campus / Organisation</label>
            <input
              type="text"
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
            />
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal" /> Privacy & Notification Controls
          </h2>
          <div className="space-y-3 text-sm">
            {[
              ['shareEmail', 'Allow verified users to see my email address', 'Off by default for your privacy'],
              ['sharePhone', 'Allow verified users to see my phone number', 'Off by default — share inside chat anytime'],
              ['showApproximateLocation', 'Use approximate location on public maps', 'Protects exact home/office addresses'],
              ['matchNotifications', 'Real-time AI potential match alerts', 'Instant in-app notifications'],
              ['pushNotifications', 'Enable mobile push notifications (FCM ready)', 'Optional browser/mobile delivery'],
            ].map(([key, label, sub]) => (
              <label key={key} className="flex items-start justify-between gap-3 p-3 rounded-xl bg-slate-50 cursor-pointer">
                <div>
                  <p className="font-semibold text-navy text-xs">{label}</p>
                  <p className="text-[11px] text-slate-500">{sub}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(form.privacy?.[key])}
                  onChange={() => togglePrivacy(key)}
                  className="mt-0.5 rounded border-slate-300 text-teal focus:ring-teal"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="lg:col-span-12 flex items-center justify-between gap-4">
          {savedMsg ? (
            <span className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> {savedMsg}
            </span>
          ) : (
            <span className="text-xs text-slate-400">Your private conversations and contact info are never sold.</span>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-white font-bold text-sm transition"
          >
            <Save className="w-4 h-4" /> Save Changes
          </button>
        </div>
      </form>

      {/* My Submitted Reports */}
      <section className="space-y-4">
        <h2 className="text-xl font-extrabold text-navy">My Reports ({myItems.length})</h2>
        {myItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500">
            You haven&apos;t submitted any reports yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {myItems.map((item) => (
              <div key={item.id} className="space-y-2">
                <ItemCard item={item} />
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm(`Delete "${item.title}"? (A record stays in Admin archive for safety.)`)) return;
                    await apiFetch(`/items/${item.id}`, { method: 'DELETE' });
                    setMyItems((prev) => prev.filter((x) => x.id !== item.id));
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-xs font-semibold text-red-600 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete {item.type === 'found' ? 'Found' : 'Lost'} Item
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
