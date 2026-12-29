import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Lock,
  MessageSquare,
  RefreshCw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { apiFetch, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export function MatchesPage() {
  const { user, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recomputing, setRecomputing] = useState(false);

  const loadMatches = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const data = await apiFetch('/matches/mine');
      setMatches(data.matches || []);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const handleRecompute = async () => {
    setRecomputing(true);
    try {
      await apiFetch('/matches/recompute', { method: 'POST' });
      await loadMatches();
    } finally {
      setRecomputing(false);
    }
  };

  const handleFeedback = async (matchId, decision) => {
    await apiFetch(`/matches/${matchId}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    setMatches((prev) => prev.map((m) => (m.id === matchId ? { ...m, status: decision } : m)));
  };

  const startChat = async (match) => {
    const otherItem = match.myRole === 'lost_owner' ? match.foundItem : match.lostItem;
    const res = await apiFetch('/chat/conversations', {
      method: 'POST',
      body: JSON.stringify({
        recipientId: otherItem.userId,
        itemId: match.foundItem.id,
        matchId: match.id,
        initialMessage: `Hi! FOUNDIT! suggested a ${match.score}% match between "${match.lostItem.title}" and "${match.foundItem.title}". Let's verify ownership details!`,
      }),
    });
    navigate(`/chat?conversation=${res.conversation.id}`);
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-soft space-y-4">
          <Lock className="w-10 h-10 text-teal mx-auto" />
          <h1 className="text-2xl font-extrabold text-navy">Sign in to view your AI Matches</h1>
          <p className="text-sm text-slate-600">
            FOUNDIT! continuously compares your lost and found reports to suggest ranked visual and
            location-aware matches.
          </p>
          <button
            onClick={() => openAuthModal('login')}
            className="px-6 py-2.5 rounded-xl bg-teal text-white font-semibold text-sm hover:bg-teal-hover"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal">
            <Sparkles className="w-3.5 h-3.5" /> Multi-Factor AI Engine
          </span>
          <h1 className="text-3xl font-extrabold text-navy mt-1">Your Potential Matches</h1>
          <p className="text-sm text-slate-500 mt-1">
            AI matches are suggestions, not guarantees. Always verify ownership before handing over items.
          </p>
        </div>

        <button
          onClick={handleRecompute}
          disabled={recomputing}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-navy hover:bg-navy-light text-white text-sm font-semibold transition disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${recomputing ? 'animate-spin' : ''}`} />
          {recomputing ? 'Scanning Reports...' : 'Re-run AI Matcher'}
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="bg-white rounded-3xl h-56 animate-pulse border border-slate-200" />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-12 text-center space-y-3">
          <Sparkles className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-navy">No AI matches yet</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Submit a Lost or Found report and our system will automatically score similarities across all active
            community reports.
          </p>
          <Link to="/report" className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-teal text-white font-semibold text-sm">
            Submit a Report
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((m) => (
            <div
              key={m.id}
              className={`bg-white rounded-3xl border shadow-card p-5 sm:p-6 space-y-5 ${
                m.status === 'dismissed' ? 'opacity-60 border-slate-200' : 'border-slate-200/90'
              }`}
            >
              {/* Header */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-extrabold text-white ${
                      m.confidence === 'High'
                        ? 'bg-emerald-600'
                        : m.confidence === 'Medium'
                        ? 'bg-teal'
                        : 'bg-slate-500'
                    }`}
                  >
                    {m.score}% · {m.confidence} Match
                  </span>
                  <span className="text-[11px] font-medium text-slate-400">
                    Engine: {m.engine}
                    {m.distanceKm !== null && m.distanceKm !== undefined ? ` · ${m.distanceKm} km apart` : ''}
                  </span>
                </div>

                {m.status === 'confirmed' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed by you
                  </span>
                )}
              </div>

              {/* Side-by-side comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { label: 'LOST REPORT', badge: 'bg-coral', item: m.lostItem },
                  { label: 'FOUND REPORT', badge: 'bg-teal', item: m.foundItem },
                ].map(({ label, badge, item }) => (
                  <Link
                    key={item.id}
                    to={`/items/${item.id}`}
                    className="flex gap-3.5 p-3 rounded-2xl bg-slate-50 border border-slate-100 hover:border-teal/40 transition"
                  >
                    <img
                      src={resolveMediaUrl(item.imageUrl)}
                      alt={item.title}
                      className="w-20 h-20 rounded-xl object-cover bg-slate-200 shrink-0"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                    <div className="min-w-0">
                      <span className={`inline-block text-[10px] font-bold text-white px-2 py-0.5 rounded-full ${badge}`}>
                        {label}
                      </span>
                      <h3 className="text-sm font-bold text-navy mt-1 truncate">{item.title}</h3>
                      <p className="text-xs text-slate-500 truncate">{item.location?.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {item.color} · {item.brand || item.category}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>

              {/* 7-Factor Breakdown */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-2 border-t border-slate-100">
                {[
                  ['Visual', m.breakdown?.visual],
                  ['Text', m.breakdown?.text],
                  ['Category', m.breakdown?.category],
                  ['Colour', m.breakdown?.color],
                  ['Brand', m.breakdown?.brand],
                  ['Location', m.breakdown?.location],
                  ['Date', m.breakdown?.date],
                ].map(([label, val]) => (
                  <div key={label} className="bg-slate-50 rounded-xl px-2.5 py-2">
                    <div className="flex justify-between text-[10px] font-semibold text-slate-500 mb-1">
                      <span>{label}</span>
                      <span className="text-navy">{val === null || val === undefined ? 'N/A' : `${val}%`}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div className="h-full bg-teal rounded-full" style={{ width: `${val || 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleFeedback(m.id, 'confirmed')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      m.status === 'confirmed'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" /> Looks Like a Match
                  </button>
                  <button
                    onClick={() => handleFeedback(m.id, 'dismissed')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                      m.status === 'dismissed'
                        ? 'bg-slate-600 text-white border-slate-600'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" /> Not a Match
                  </button>
                </div>

                <button
                  onClick={() => startChat(m)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal hover:bg-teal-hover text-white text-xs font-bold shadow-sm transition"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Chat & Verify Ownership
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
