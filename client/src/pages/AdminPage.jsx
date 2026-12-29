import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  FileText,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatRelativeDate } from '../lib/constants';

export function AdminPage() {
  const { user, isAdmin } = useAuth();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [adminsData, setAdminsData] = useState({ admins: [], maxAdmins: 7 });
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState('');
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '' });

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setError('');
    try {
      const ov = await apiFetch('/admin/overview');
      setOverview(ov);
    } catch (err) {
      setError(err.message);
    }

    if (user?.role === 'super_admin' || user?.adminPermissions?.manageReports) {
      apiFetch('/admin/reports').then((d) => setReports(d.reports || [])).catch(() => {});
    }
    if (user?.role === 'super_admin' || user?.adminPermissions?.manageUsers) {
      apiFetch('/admin/users').then((d) => setUsers(d.users || [])).catch(() => {});
    }
    apiFetch('/admin/admins').then(setAdminsData).catch(() => {});
    if (user?.role === 'super_admin' || user?.adminPermissions?.viewLogs) {
      apiFetch('/admin/logs').then((d) => setLogs(d.logs || [])).catch(() => {});
    }
  }, [isAdmin, user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-soft space-y-3">
          <Lock className="w-10 h-10 text-red-500 mx-auto" />
          <h1 className="text-2xl font-extrabold text-navy">Restricted Area</h1>
          <p className="text-sm text-slate-600">
            The FOUNDIT! Administrative Dashboard is strictly restricted to authorized administrators (up to 7
            accounts).
          </p>
        </div>
      </div>
    );
  }

  const updateReportStatus = async (id, status) => {
    await apiFetch(`/admin/reports/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  const updateUserStatus = async (id, status) => {
    await apiFetch(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  const addAdmin = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          ...newAdmin,
          permissions: { manageReports: true, manageUsers: false, viewLogs: true, viewAnalytics: true },
        }),
      });
      setNewAdmin({ name: '', email: '', password: '' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleAdminPerm = async (admin, key) => {
    const perms = { ...(admin.adminPermissions || {}), [key]: !admin.adminPermissions?.[key] };
    await apiFetch(`/admin/admins/${admin.id}/permissions`, {
      method: 'PATCH',
      body: JSON.stringify(perms),
    });
    await loadAll();
  };

  const removeAdmin = async (id) => {
    if (!window.confirm('Revoke this administrator account?')) return;
    await apiFetch(`/admin/admins/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'reports', label: 'Reports Moderation', icon: FileText },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'admins', label: `Admins (${adminsData.admins.length}/${adminsData.maxAdmins})`, icon: ShieldCheck },
    { id: 'logs', label: 'Activity Logs', icon: Activity },
  ];

  const stats = overview?.stats || {};

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal">
            <ShieldCheck className="w-3.5 h-3.5" />
            {user.role === 'super_admin' ? 'Super Administrator' : 'Authorized Administrator'}
          </span>
          <h1 className="text-3xl font-extrabold text-navy mt-1">Admin Control Center</h1>
        </div>
        <span className="text-xs font-semibold bg-navy text-teal-soft px-3.5 py-1.5 rounded-full">
          Authorized Seats: {adminsData.admins.length} / {adminsData.maxAdmins}
        </span>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              tab === id ? 'bg-navy text-white shadow-sm' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              ['Registered Users', stats.totalUsers, 'text-navy'],
              ['Active Listings', stats.activeListings, 'text-teal'],
              ['Lost Reports', stats.lostReports, 'text-coral'],
              ['Found Reports', stats.foundReports, 'text-teal'],
              ['Returned Items', stats.returnedItems, 'text-emerald-600'],
              ['Potential Matches', stats.potentialMatches, 'text-sky-600'],
              ['Flagged for Review', stats.flaggedReports, 'text-amber-600'],
              ['Recovery Rate', `${stats.recoveryRate}%`, 'text-emerald-700'],
            ].map(([label, val, color]) => (
              <div key={label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className={`text-3xl font-extrabold mt-1 ${color}`}>{val ?? 0}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-card space-y-4">
              <h2 className="text-base font-bold text-navy">Reports by Category</h2>
              <div className="space-y-3">
                {(overview.categories || []).map((c) => {
                  const pct = stats.totalReports ? Math.round((c.count / stats.totalReports) * 100) : 0;
                  return (
                    <div key={c.name}>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-navy">{c.name}</span>
                        <span className="text-slate-500">{c.count} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-teal rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-card space-y-4">
              <h2 className="text-base font-bold text-navy">Reports by Area Type</h2>
              <div className="space-y-3">
                {(overview.areas || []).map((a) => {
                  const pct = stats.totalReports ? Math.round((a.count / stats.totalReports) * 100) : 0;
                  return (
                    <div key={a.name}>
                      <div className="flex justify-between text-xs font-semibold mb-1">
                        <span className="text-navy">{a.name}</span>
                        <span className="text-slate-500">{a.count} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-coral rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPORTS MODERATION */}
      {tab === 'reports' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Item</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Reporter</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reports.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-navy">
                    {r.title}
                    {r.flagReason && <p className="text-[11px] text-amber-600 font-normal">Flag: {r.flagReason}</p>}
                  </td>
                  <td className="px-4 py-3 uppercase text-xs font-bold">{r.type}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{r.reporterName}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{r.location?.name}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      r.status === 'active'
                        ? 'bg-teal-soft text-teal'
                        : r.status === 'returned'
                        ? 'bg-emerald-100 text-emerald-700'
                        : r.status === 'flagged'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    {r.status !== 'active' && (
                      <button onClick={() => updateReportStatus(r.id, 'active')} className="text-xs px-2.5 py-1 rounded-lg bg-teal-soft text-teal font-semibold">
                        Restore
                      </button>
                    )}
                    {r.status !== 'returned' && (
                      <button onClick={() => updateReportStatus(r.id, 'returned')} className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-semibold">
                        Returned
                      </button>
                    )}
                    {r.status !== 'removed' && (
                      <button onClick={() => updateReportStatus(r.id, 'removed')} className="text-xs px-2.5 py-1 rounded-lg bg-red-50 text-red-600 font-semibold">
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Organisation</th>
                <th className="px-4 py-3">Reports</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs font-bold uppercase text-slate-600">{u.role}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{u.organization || '—'}</td>
                  <td className="px-4 py-3 text-xs font-bold text-navy">{u.reportCount}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${u.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'super_admin' && (
                      <button
                        onClick={() => updateUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                        className={`text-xs px-3 py-1 rounded-lg font-semibold ${
                          u.status === 'active' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* AUTHORIZED ADMINS (max 7) */}
      {tab === 'admins' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {adminsData.admins.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-navy">{a.name}</p>
                    <p className="text-xs text-slate-500">{a.email}</p>
                    <span className="inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-navy text-teal-soft">
                      {a.role === 'super_admin' ? 'Super Admin' : 'Admin'}
                    </span>
                  </div>
                  {user.role === 'super_admin' && a.role === 'admin' && (
                    <button onClick={() => removeAdmin(a.id)} className="text-red-500 hover:bg-red-50 p-1.5 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {a.role === 'admin' && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    {['manageReports', 'manageUsers', 'viewLogs', 'viewAnalytics'].map((perm) => (
                      <button
                        key={perm}
                        disabled={user.role !== 'super_admin'}
                        onClick={() => toggleAdminPerm(a, perm)}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border transition ${
                          a.adminPermissions?.[perm]
                            ? 'bg-teal-soft text-teal border-teal/40'
                            : 'bg-slate-50 text-slate-400 border-slate-200'
                        }`}
                      >
                        {a.adminPermissions?.[perm] && <CheckCircle2 className="w-3 h-3 inline mr-1" />}
                        {perm}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {user.role === 'super_admin' && adminsData.admins.length < adminsData.maxAdmins && (
            <form onSubmit={addAdmin} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-card space-y-4">
              <h2 className="text-base font-bold text-navy flex items-center gap-2">
                <Plus className="w-4 h-4 text-teal" /> Add Authorized Administrator ({adminsData.admins.length}/{adminsData.maxAdmins} seats used)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <input
                  required
                  placeholder="Full Name"
                  value={newAdmin.name}
                  onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                  className="px-3.5 py-2 text-sm rounded-xl border border-slate-200"
                />
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={newAdmin.email}
                  onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                  className="px-3.5 py-2 text-sm rounded-xl border border-slate-200"
                />
                <input
                  required
                  type="password"
                  minLength={6}
                  placeholder="Temp password"
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                  className="px-3.5 py-2 text-sm rounded-xl border border-slate-200"
                />
                <button type="submit" className="bg-teal hover:bg-teal-hover text-white font-bold text-sm rounded-xl px-4 py-2">
                  Authorize Admin
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ACTIVITY LOGS */}
      {tab === 'logs' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-card divide-y divide-slate-100">
          {logs.map((l) => (
            <div key={l.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-navy">{l.actorName}</span>{' '}
                <span className="text-slate-400">({l.actorRole})</span>{' '}
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-teal font-bold text-[10px] mx-1">
                  {l.action}
                </span>
                <p className="text-slate-600 mt-0.5">{l.details}</p>
              </div>
              <span className="text-slate-400 shrink-0">{formatRelativeDate(l.createdAt)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
