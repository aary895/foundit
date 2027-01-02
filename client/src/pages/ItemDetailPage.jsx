import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Eye,
  EyeOff,
  Flag,
  Lock,
  MapPin,
  MessageSquare,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../lib/api';
import { formatShortDate } from '../lib/constants';
import { useAuth } from '../context/AuthContext';

export function ItemDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, isAdmin, openAuthModal } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revealImage, setRevealImage] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  const justCreated = searchParams.get('justCreated') === 'true';
  const matchCount = Number(searchParams.get('matches') || 0);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/items/${id}`);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="bg-white rounded-3xl h-96 animate-pulse border border-slate-200" />
      </div>
    );
  }

  if (error || !data?.item) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10">
          <h2 className="text-xl font-bold text-navy">{error || 'Report not found'}</h2>
          <Link to="/browse" className="inline-block mt-4 text-teal font-semibold hover:underline">
            Back to Browse
          </Link>
        </div>
      </div>
    );
  }

  const { item, reporter, matches } = data;
  const isOwner = user?.id === item.userId;
  const isLost = item.type === 'lost';
  const isReturned = ['returned', 'found_resolved'].includes(item.status);

  const startChat = async (targetUserId = item.userId, targetItemId = item.id, matchId = null) => {
    if (!user) return openAuthModal('login');
    try {
      const res = await apiFetch('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({
          recipientId: targetUserId,
          itemId: targetItemId,
          matchId,
          initialMessage: `Hi! I saw your ${item.type} report "${item.title}" on FOUNDIT! and would like to coordinate ownership verification.`,
        }),
      });
      navigate(`/chat?conversation=${res.conversation.id}`);
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  const handleMarkFound = async () => {
    const note = window.prompt('Optional note for the owner (e.g., where to collect it):', '');
    if (note === null) return;
    try {
      await apiFetch(`/items/${item.id}/mark-found`, {
        method: 'POST',
        body: JSON.stringify({ note }),
      });
      setActionMsg('Item marked as FOUND! It has been removed from active listings and saved in Admin records.');
      await load();
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  const handleMarkReturned = async () => {
    if (!window.confirm('Mark this item as "Returned to Owner"? It will move out of active listings into historical records.')) return;
    try {
      await apiFetch(`/items/${item.id}/return`, { method: 'POST', body: JSON.stringify({}) });
      setActionMsg('Awesome! This item has been marked as Returned to Owner.');
      await load();
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  const handleFlag = async () => {
    if (!user) return openAuthModal('login');
    const reason = window.prompt('Why are you flagging this listing? (e.g., spam, sensitive info, suspicious claim)');
    if (!reason) return;
    try {
      await apiFetch(`/items/${item.id}/flag`, { method: 'POST', body: JSON.stringify({ reason }) });
      setActionMsg('Thank you. Our administrators have been notified to review this report.');
      await load();
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Permanently delete this report?')) return;
    try {
      await apiFetch(`/items/${item.id}`, { method: 'DELETE' });
      navigate('/browse');
    } catch (err) {
      setActionMsg(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link to="/browse" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-navy">
        <ArrowLeft className="w-4 h-4" /> Back to reports
      </Link>

      {justCreated && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3 text-sm text-emerald-900">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <strong>Report published!</strong>{' '}
            {matchCount > 0
              ? `Our AI engine found ${matchCount} potential match(es) right away — check below!`
              : 'We will alert you instantly if a matching item is posted.'}
          </div>
        </div>
      )}

      {actionMsg && (
        <div className="p-3.5 rounded-2xl bg-teal-soft/40 border border-teal/30 text-sm text-navy font-medium">
          {actionMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Photo + Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card overflow-hidden">
            <div className="relative aspect-[4/3] bg-slate-100">
              {item.imageUrl ? (
                <img
                  src={resolveMediaUrl(item.imageUrl)}
                  alt={item.title}
                  className={`w-full h-full object-contain bg-slate-50 transition duration-300 ${
                    item.sensitive && !revealImage ? 'blur-xl scale-105' : ''
                  }`}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">
                  No photograph uploaded (text-based report)
                </div>
              )}

              <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                {isReturned ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 text-white">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Returned to Owner
                  </span>
                ) : (
                  <span className={`px-3 py-1 rounded-full text-xs font-bold text-white ${isLost ? 'bg-coral' : 'bg-teal'}`}>
                    {isLost ? 'LOST ITEM' : 'FOUND ITEM'}
                  </span>
                )}
                {item.status === 'flagged' && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-white">
                    Under Review
                  </span>
                )}
              </div>

              {item.sensitive && item.imageUrl && (
                <button
                  onClick={() => setRevealImage((r) => !r)}
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 bg-navy/90 hover:bg-navy text-white text-xs font-semibold px-3.5 py-2 rounded-xl shadow-lg"
                >
                  {revealImage ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {revealImage ? 'Blur Image' : 'Reveal Sensitive Photo'}
                </button>
              )}
            </div>

            <div className="p-6 space-y-4">
              {item.sensitive && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Privacy-protected listing: this report involves a sensitive belonging (e.g., ID, wallet, or
                    document). Personal details must be verified privately before handover.
                  </span>
                </div>
              )}

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-teal">{item.category}</p>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-navy mt-1">{item.title}</h1>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">{item.description}</p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase">Colour</p>
                  <p className="text-sm font-bold text-navy mt-0.5">{item.color || 'Not specified'}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase">Brand</p>
                  <p className="text-sm font-bold text-navy mt-0.5">{item.brand || 'Not specified'}</p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 col-span-2 sm:col-span-1">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase">Date</p>
                  <p className="text-sm font-bold text-navy mt-0.5 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-teal" /> {formatShortDate(item.dateOccurred)}
                  </p>
                </div>
              </div>

              {item.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {item.tags.map((t) => (
                    <span key={t} className="inline-flex items-center gap-1 text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
                      <Tag className="w-3 h-3" /> {t}
                    </span>
                  ))}
                </div>
              )}

              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-coral" />
                  <strong className="text-navy">{item.location?.name}</strong>
                  {item.location?.address ? ` · ${item.location.address}` : ''}
                </span>
                <span>{item.views} views</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Actions, Reporter Privacy Card & AI Matches */}
        <div className="lg:col-span-5 space-y-5">
          {/* Reporter & Action Card */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div
                className="w-11 h-11 rounded-2xl text-white font-bold flex items-center justify-center text-base"
                style={{ backgroundColor: reporter?.avatarColor || '#0D9488' }}
              >
                {(reporter?.name || 'U').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-navy truncate">{reporter?.name || item.reporterName}</p>
                <p className="text-xs text-slate-500 truncate">{reporter?.organization || 'FOUNDIT! Community Member'}</p>
              </div>
            </div>

            {reporter?.contactPrivate ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
                <Lock className="w-4 h-4 text-teal shrink-0 mt-0.5" />
                <span>
                  Contact details are private by default. Use the secure in-app chat to verify ownership and
                  coordinate safe return.
                </span>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-teal-soft/30 border border-teal/20 text-xs text-navy space-y-1">
                {reporter?.email && <p><strong>Email:</strong> {reporter.email}</p>}
                {reporter?.phone && <p><strong>Phone:</strong> {reporter.phone}</p>}
              </div>
            )}

            {item.verificationQuestion && (
              <div className="p-3.5 rounded-xl bg-navy/5 border border-navy/10 text-xs">
                <p className="font-bold text-navy mb-0.5">Ownership Verification Question</p>
                <p className="text-slate-600">{item.verificationQuestion}</p>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              {!isOwner && !isReturned && (
                <button
                  onClick={() => startChat()}
                  className="w-full flex items-center justify-center gap-2 bg-teal hover:bg-teal-hover text-white font-bold py-3 rounded-2xl text-sm shadow-sm transition"
                >
                  <MessageSquare className="w-4 h-4" />
                  Message {isLost ? 'Owner' : 'Finder'} Privately
                </button>
              )}

              {isLost && !isReturned && (
                <button
                  onClick={handleMarkFound}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-2xl text-sm shadow-sm transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {isOwner ? 'My Item Is Found!' : 'I Found This Item!'}
                </button>
              )}

              {(isOwner || isAdmin) && !isReturned && !isLost && (
                <button
                  onClick={handleMarkReturned}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-2xl text-sm shadow-sm transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Mark as &quot;Returned to Owner&quot;
                </button>
              )}

              <div className="flex gap-2">
                {!isOwner && (
                  <button
                    onClick={handleFlag}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 hover:bg-amber-50 hover:border-amber-300 text-xs font-semibold text-slate-600 transition"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report Suspicious
                  </button>
                )}
                {(isOwner || isAdmin) && (
                  <button
                    onClick={handleDelete}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-600 transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Report
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* AI Suggested Matches */}
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-navy flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-teal" />
                AI Potential Matches
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">Suggestions only</span>
            </div>

            {matches?.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                No strong opposite-type matches yet. As new reports arrive, FOUNDIT! automatically scores
                similarity and notifies both parties.
              </p>
            ) : (
              <div className="space-y-3">
                {matches.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-2xl border border-slate-200 hover:border-teal/50 transition space-y-2.5"
                  >
                    <Link to={`/items/${m.otherItem.id}`} className="flex items-center gap-3">
                      <img
                        src={resolveMediaUrl(m.otherItem.imageUrl)}
                        alt={m.otherItem.title}
                        className="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase text-teal">
                            {m.confidence} · {m.score}%
                          </span>
                          {m.distanceKm !== null && m.distanceKm !== undefined && (
                            <span className="text-[10px] text-slate-400">{m.distanceKm} km away</span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-navy truncate">{m.otherItem.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{m.otherItem.location?.name}</p>
                      </div>
                    </Link>

                    {/* Compact Factor Bars */}
                    <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-500">
                      {[
                        ['Visual', m.breakdown?.visual],
                        ['Text', m.breakdown?.text],
                        ['Location', m.breakdown?.location],
                      ].map(([label, val]) => (
                        <div key={label}>
                          <div className="flex justify-between mb-0.5">
                            <span>{label}</span>
                            <span className="font-bold text-navy">{val === null || val === undefined ? '—' : `${val}%`}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-teal rounded-full"
                              style={{ width: `${val || 0}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
