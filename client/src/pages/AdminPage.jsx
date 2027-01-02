import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  FileText,
  Lock,
  Plus,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatRelativeDate } from '../lib/constants';
import { PasswordInput } from '../components/PasswordInput';

export function AdminPage() {
  const { user, isAdmin, loadPublicSettings } = useAuth();
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [reports, setReports] = useState([]);
  const [reportFilter, setReportFilter] = useState('all');
  const [users, setUsers] = useState([]);
  const [adminsData, setAdminsData] = useState({ admins: [], maxAdmins: 4 });
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState(null);
  const [smsStatus, setSmsStatus] = useState(null);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', phone: '', password: '' });

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setError('');
    try {
      const ov = await apiFetch('/admin/overview');
      setOverview(ov);
      setSmsStatus(ov.smsStatus || null);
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
    apiFetch('/admin/settings')
      .then((d) => {
        setSettings(d.settings);
        setSmsStatus(d.smsStatus);
      })
      .catch(() => {});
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
            The FOUNDIT! Administrative Database is restricted strictly to authorized admins (4 accounts max:
            1 Super Admin + 3 added by the owner).
          </p>
        </div>
      </div>
    );
  }

  const updateReportStatus = async (id, status) => {
    setError('');
    try {
      await apiFetch(`/admin/reports/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateUserStatus = async (id, status) => {
    const reason = status === 'suspended' ? window.prompt('Optional reason for suspension:', '') || '' : '';
    await apiFetch(`/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    await loadAll();
  };

  const warnUser = async (id, name) => {
    const message = window.prompt(`Send warning message to ${name}:`);
    if (!message?.trim()) return;
    await apiFetch(`/admin/users/${id}/warn`, {
      method: 'POST',
      body: JSON.stringify({ message: message.trim() }),
    });
    setSavedMsg(`Warning sent to ${name} and logged in Admin DB.`);
    await loadAll();
  };

  const deleteUser = async (id, name) => {
    if (!window.confirm(`Permanently delete user account "${name}"? This action is logged in Admin DB.`)) return;
    await apiFetch(`/admin/users/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const addAdmin = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    try {
      await apiFetch('/admin/admins', {
        method: 'POST',
        body: JSON.stringify({
          ...newAdmin,
          permissions: {
            manageReports: true,
            manageUsers: true,
            viewLogs: true,
            viewAnalytics: true,
            manageSettings: false,
          },
        }),
      });
      setNewAdmin({ name: '', email: '', phone: '', password: '' });
      setSavedMsg('New administrator authorized.');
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

  const saveGlobalSettings = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    try {
      const res = await apiFetch('/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      });
      setSettings(res.settings);
      await loadPublicSettings();
      setSavedMsg('Global platform settings saved and applied live!');
    } catch (err) {
      setError(err.message);
    }
  };

  const stats = overview?.stats || {};
  const filteredReports = reports.filter((r) => {
    if (reportFilter === 'all') return true;
    if (reportFilter === 'lost') return r.type === 'lost';
    if (reportFilter === 'found') return r.type === 'found';
    return r.status === reportFilter;
  });

  const tabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'reports', label: `Item Archive (${reports.length})`, icon: FileText },
    { id: 'users', label: `Users (${users.length})`, icon: Users },
    { id: 'admins', label: `Admins (${adminsData.admins.length}/${adminsData.maxAdmins})`, icon: ShieldCheck },
    { id: 'settings', label: 'Global Settings', icon: Settings },
    { id: 'logs', label: 'Activity Logs', icon: Activity },
  ];

  const canManageSettings = user?.role === 'super_admin' || user?.adminPermissions?.manageSettings;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal">
            <Database className="w-3.5 h-3.5" />
            Separate Admin Database · {user.role === 'super_admin' ? 'Super Administrator' : 'Authorized Admin'}
          </span>
          <h1 className="text-3xl font-extrabold text-navy mt-1">Admin Control Center</h1>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          {smsStatus && (
            <span
              className={`text-xs font-bold px-3 py-1.5 rounded-full ${
                smsStatus.configured
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              SMS OTP: {smsStatus.configured ? smsStatus.provider : 'Not Configured'}
            </span>
          )}
          <span className="text-xs font-semibold bg-navy text-teal-soft px-3.5 py-1.5 rounded-full">
            Admin Seats: {adminsData.admins.length} / {adminsData.maxAdmins}
          </span>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
      )}
      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" /> {savedMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              setSavedMsg('');
              setError('');
            }}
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
              ['Total Users', stats.totalUsers, 'text-navy'],
              ['Total Items Lost', stats.lostReports, 'text-coral'],
              ['Total Items Found', stats.foundReports, 'text-teal'],
              ['Active Public Listings', stats.activeListings, 'text-sky-600'],
              ['Returned / Resolved', stats.returnedItems, 'text-emerald-600'],
              ['Deleted by Users', stats.deletedByUsers, 'text-slate-600'],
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
              <h2 className="text-base font-bold text-navy">All Archived Items by Category</h2>
              {(overview.categories || []).length === 0 ? (
                <p className="text-xs text-slate-400">No items reported yet.</p>
              ) : (
                <div className="space-y-3">
                  {overview.categories.map((c) => {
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
              )}
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-card space-y-4">
              <h2 className="text-base font-bold text-navy">All Archived Items by Area Type</h2>
              {(overview.areas || []).length === 0 ? (
                <p className="text-xs text-slate-400">No items reported yet.</p>
              ) : (
                <div className="space-y-3">
                  {overview.areas.map((a) => {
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
              )}
            </div>
          </div>
        </div>
      )}

      {/* ITEM ARCHIVE (EVERY ITEM EVER SUBMITTED, INCLUDING USER-DELETED & FOUND) */}
      {tab === 'reports' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              ['all', 'All'],
              ['lost', 'Lost'],
              ['found', 'Found'],
              ['active', 'Active'],
              ['found_resolved', 'Marked Found'],
              ['returned', 'Returned'],
              ['deleted_by_user', 'Deleted by User'],
              ['flagged', 'Flagged'],
              ['removed', 'Removed by Admin'],
            ].map(([val, lbl]) => (
              <button
                key={val}
                onClick={() => setReportFilter(val)}
                className={`px-3 py-1.5 rounded-full font-semibold border transition ${
                  reportFilter === val ? 'bg-navy text-white border-navy' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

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
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                      No items found in this filter.
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-navy">
                        {r.title}
                        <p className="text-[11px] text-slate-400 font-normal">{r.category} · {r.color || 'No colour'}</p>
                        {r.archiveReason && <p className="text-[11px] text-amber-700 font-normal">{r.archiveReason}</p>}
                      </td>
                      <td className="px-4 py-3 uppercase text-xs font-bold">{r.type}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {r.reporterName}
                        {r.reporterPhone && <p className="text-[11px] text-slate-400">{r.reporterPhone}</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{r.location?.name}</td>
                      <td className="px-4 py-3">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          r.status === 'active'
                            ? 'bg-teal-soft text-teal'
                            : ['returned', 'found_resolved'].includes(r.status)
                            ? 'bg-emerald-100 text-emerald-700'
                            : r.status === 'flagged'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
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
                        {!['returned', 'found_resolved'].includes(r.status) && (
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* USERS & MODERATION ACTIONS */}
      {tab === 'users' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">User Details</th>
                <th className="px-4 py-3">Mobile / Email</th>
                <th className="px-4 py-3">Lost / Found</th>
                <th className="px-4 py-3">Warnings</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-xs text-slate-400">
                    No regular users have registered yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-navy">{u.name}</p>
                      <p className="text-[11px] text-slate-400">{u.organization || 'No org'} · Last login {formatRelativeDate(u.lastLoginAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-navy">{u.phone || '—'} {u.phoneVerified && <span className="text-emerald-600">✓</span>}</p>
                      <p className="text-slate-400">{u.email || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold">
                      <span className="text-coral">{u.lostCount} L</span> / <span className="text-teal">{u.foundCount} F</span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {u.warnings?.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                          <AlertTriangle className="w-3.5 h-3.5" /> {u.warnings.length}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${u.status === 'active' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => warnUser(u.id, u.name)}
                        className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold"
                      >
                        Warn
                      </button>
                      <button
                        onClick={() => updateUserStatus(u.id, u.status === 'active' ? 'suspended' : 'active')}
                        className={`text-xs px-2.5 py-1 rounded-lg font-semibold ${
                          u.status === 'active' ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {u.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        onClick={() => deleteUser(u.id, u.name)}
                        className="text-xs px-2.5 py-1 rounded-lg border border-red-200 text-red-600 font-semibold hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* AUTHORIZED ADMINS (STRICT MAX 4: 1 SUPER ADMIN + 3 ADDED BY OWNER ONLY) */}
      {tab === 'admins' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {adminsData.admins.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-card space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-bold text-navy">{a.name}</p>
                    <p className="text-xs text-slate-500">{a.email || 'No email'} · {a.phone || 'No phone'}</p>
                    <span className="inline-block mt-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-navy text-teal-soft">
                      {a.role === 'super_admin' ? 'Super Admin (Owner)' : 'Admin'}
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
                    {['manageReports', 'manageUsers', 'viewLogs', 'viewAnalytics', 'manageSettings'].map((perm) => (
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

          {user.role === 'super_admin' ? (
            adminsData.admins.length < adminsData.maxAdmins ? (
              <form onSubmit={addAdmin} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-card space-y-4">
                <h2 className="text-base font-bold text-navy flex items-center gap-2">
                  <Plus className="w-4 h-4 text-teal" /> Add Authorized Admin ({adminsData.admins.length}/{adminsData.maxAdmins} seats used — you can add {adminsData.maxAdmins - adminsData.admins.length} more)
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    required
                    placeholder="Full Name"
                    value={newAdmin.name}
                    onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                    className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
                  />
                  <input
                    placeholder="Email address"
                    type="email"
                    value={newAdmin.email}
                    onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })}
                    className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
                  />
                  <input
                    placeholder="Mobile number (+91...)"
                    type="tel"
                    value={newAdmin.phone}
                    onChange={(e) => setNewAdmin({ ...newAdmin, phone: e.target.value })}
                    className="px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
                  />
                  <PasswordInput
                    value={newAdmin.password}
                    onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                    placeholder="Password (8+ chars)"
                    minLength={8}
                    autoComplete="new-password"
                  />
                </div>
                <button type="submit" className="bg-teal hover:bg-teal-hover text-white font-bold text-sm rounded-xl px-5 py-2.5">
                  Authorize Admin
                </button>
              </form>
            ) : (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800 font-semibold">
                All 4 authorized admin seats (1 Super Admin + 3 added admins) are filled. Remove an admin to add a new one.
              </div>
            )
          ) : (
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Only the Super Administrator (owner) can add, modify, or remove admin accounts.
            </div>
          )}
        </div>
      )}

      {/* GLOBAL PLATFORM SETTINGS */}
      {tab === 'settings' && settings && (
        <form onSubmit={saveGlobalSettings} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-card space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-navy">Global Platform Settings</h2>
              <p className="text-xs text-slate-500">
                Changes save inside the separate Admin Database and apply immediately for all users.
              </p>
            </div>
          </div>

          {smsStatus && !smsStatus.configured && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-bold">SMS OTP Gateway Not Connected Yet</p>
              <p>{smsStatus.requiredEnvHint}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              ['allowRegistrations', 'Allow new user sign-ups', 'Toggle public account creation'],
              ['requireOtpOnSignup', 'Require real mobile SMS OTP on sign-up', 'No demo/test OTPs allowed'],
              ['allowPhotoFreeLostSearch', 'Allow checking found items without photo', 'AI text matching for lost reports'],
              ['autoBlurSensitiveItems', 'Auto-blur sensitive item photos', 'Protects ID cards, wallets & docs'],
              ['maintenanceMode', 'Maintenance Mode', 'Locks regular users out temporarily (Admins bypass)'],
              ['showAds', 'Enable non-intrusive ad slots', 'Free-platform sustainability toggle'],
            ].map(([key, title, desc]) => (
              <label key={key} className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-navy">{title}</p>
                  <p className="text-[11px] text-slate-500">{desc}</p>
                </div>
                <input
                  type="checkbox"
                  disabled={!canManageSettings}
                  checked={Boolean(settings[key])}
                  onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  className="mt-1 rounded border-slate-300 text-teal focus:ring-teal"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="md:col-span-3">
              <label className="text-xs font-semibold text-navy block mb-1">Global Announcement Banner (shown to all users)</label>
              <input
                disabled={!canManageSettings}
                placeholder="Optional notice banner across the app..."
                value={settings.platformAnnouncement || ''}
                onChange={(e) => setSettings({ ...settings, platformAnnouncement: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-navy block mb-1">Support Contact Email</label>
              <input
                disabled={!canManageSettings}
                type="email"
                value={settings.contactEmail || ''}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-navy block mb-1">Max Photo Upload (MB)</label>
              <input
                disabled={!canManageSettings}
                type="number"
                min={1}
                max={20}
                value={settings.maxUploadSizeMb || 6}
                onChange={(e) => setSettings({ ...settings, maxUploadSizeMb: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-navy block mb-1">OTP Expiry (Minutes)</label>
              <input
                disabled={!canManageSettings}
                type="number"
                min={2}
                max={30}
                value={settings.otpExpiryMinutes || 10}
                onChange={(e) => setSettings({ ...settings, otpExpiryMinutes: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200"
              />
            </div>
          </div>

          {canManageSettings && (
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-white font-bold text-sm"
              >
                <Save className="w-4 h-4" /> Save Global Settings
              </button>
            </div>
          )}
        </form>
      )}

      {/* ACTIVITY LOGS */}
      {tab === 'logs' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-card divide-y divide-slate-100">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No admin activity recorded yet.</div>
          ) : (
            logs.map((l) => (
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
            ))
          )}
        </div>
      )}
    </div>
  );
}
