import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  UserCheck,
  Eye,
  EyeOff,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAuth } from '../context/AuthContext';
import { formatRelativeDate } from '../lib/constants';

export function ChatPage() {
  const { user, openAuthModal } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeIdParam = searchParams.get('conversation');

  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(activeIdParam || '');
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [claimAnswer, setClaimAnswer] = useState('');
  const [showClaimBox, setShowClaimBox] = useState(false);
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  const loadConversations = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch('/chat/conversations');
      const list = data.conversations || [];
      setConversations(list);
      if (!activeId && list.length > 0) {
        setActiveId(activeIdParam || list[0].id);
      }
    } catch {
      setConversations([]);
    }
  }, [user, activeId, activeIdParam]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (activeIdParam) setActiveId(activeIdParam);
  }, [activeIdParam]);

  const loadMessages = useCallback(async (convId) => {
    if (!convId || !user) return;
    try {
      const data = await apiFetch(`/chat/conversations/${convId}/messages`);
      setMessages(data.messages || []);
    } catch {
      setMessages([]);
    }
  }, [user]);

  useEffect(() => {
    if (!activeId || !user) return;
    loadMessages(activeId);
    const socket = getSocket();
    socket.emit('conversation:join', activeId);

    const onNewMsg = (msg) => {
      if (msg.conversationId === activeId) {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      loadConversations();
    };
    socket.on('message:new', onNewMsg);

    return () => {
      socket.emit('conversation:leave', activeId);
      socket.off('message:new', onNewMsg);
    };
  }, [activeId, user, loadMessages, loadConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 shadow-soft space-y-4">
          <Lock className="w-10 h-10 text-teal mx-auto" />
          <h1 className="text-2xl font-extrabold text-navy">Sign in to access private messages</h1>
          <p className="text-sm text-slate-600">
            Communicate directly with owners or finders without exposing your phone number publicly.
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

  const activeConv = conversations.find((c) => c.id === activeId);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!draft.trim() || !activeId) return;
    setSending(true);
    try {
      const res = await apiFetch(`/chat/conversations/${activeId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ text: draft }),
      });
      setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      setDraft('');
      loadConversations();
    } finally {
      setSending(false);
    }
  };

  const handleClaim = async (e) => {
    e.preventDefault();
    if (!claimAnswer.trim() || !activeId) return;
    await apiFetch(`/chat/conversations/${activeId}/claim`, {
      method: 'POST',
      body: JSON.stringify({ answer: claimAnswer }),
    });
    setClaimAnswer('');
    setShowClaimBox(false);
    await loadConversations();
  };

  const handleToggleShareContact = async () => {
    if (!activeId) return;
    await apiFetch(`/chat/conversations/${activeId}/share-contact`, { method: 'POST' });
    await loadConversations();
  };

  const handleMarkReturned = async () => {
    if (!activeConv?.item?.id) return;
    if (!window.confirm('Confirm this item has been safely returned to its rightful owner?')) return;
    await apiFetch(`/items/${activeConv.item.id}/return`, {
      method: 'POST',
      body: JSON.stringify({ returnedToUserId: activeConv.otherUser?.id }),
    });
    await loadConversations();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-soft overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-140px)] min-h-[540px]">
        {/* Left: Conversation List */}
        <aside className="md:col-span-4 border-r border-slate-200 flex flex-col">
          <div className="p-4 border-b border-slate-100">
            <h1 className="text-lg font-extrabold text-navy flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-teal" />
              Secure Messages
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">Real-time private Socket.IO chat</p>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {conversations.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No conversations yet. Open an item report or AI match to message someone privately.
              </div>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setActiveId(c.id);
                    setSearchParams({ conversation: c.id });
                  }}
                  className={`w-full text-left p-4 hover:bg-slate-50 transition flex gap-3 ${
                    c.id === activeId ? 'bg-teal-soft/25 border-l-4 border-teal' : ''
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-xl text-white font-bold text-sm flex items-center justify-center shrink-0"
                    style={{ backgroundColor: c.otherUser?.avatarColor || '#0D9488' }}
                  >
                    {(c.otherUser?.name || 'U').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-navy truncate">{c.otherUser?.name}</span>
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatRelativeDate(c.lastMessageAt)}
                      </span>
                    </div>
                    {c.item && (
                      <p className="text-[11px] font-semibold text-teal truncate">{c.item.title}</p>
                    )}
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {c.lastMessage?.text || 'Start the conversation...'}
                    </p>
                  </div>
                  {c.unreadCount > 0 && (
                    <span className="w-5 h-5 rounded-full bg-coral text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {c.unreadCount}
                    </span>
                  )}
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Right: Active Thread */}
        <section className="md:col-span-8 flex flex-col bg-[#F8FAFC]">
          {!activeConv ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-6">
              <MessageSquare className="w-12 h-12 opacity-40 mb-2" />
              <p className="text-sm font-medium">Select a conversation to begin chatting</p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="bg-white border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-bold text-navy text-sm flex items-center gap-2">
                    {activeConv.otherUser?.name}
                    {activeConv.otherUser?.contactShared && (
                      <span className="text-[10px] bg-teal-soft text-teal font-bold px-2 py-0.5 rounded-full">
                        Contact Shared
                      </span>
                    )}
                  </h2>
                  {activeConv.item && (
                    <Link
                      to={`/items/${activeConv.item.id}`}
                      className="text-xs text-teal hover:underline truncate block"
                    >
                      Re: {activeConv.item.title} ({activeConv.item.status})
                    </Link>
                  )}
                  {(activeConv.otherUser?.email || activeConv.otherUser?.phone) && (
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {activeConv.otherUser.email && <span>Email: {activeConv.otherUser.email} </span>}
                      {activeConv.otherUser.phone && <span>· Phone: {activeConv.otherUser.phone}</span>}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleToggleShareContact}
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition ${
                      activeConv.iSharedContact
                        ? 'bg-teal text-white border-teal'
                        : 'bg-white border-slate-200 text-navy hover:bg-slate-50'
                    }`}
                  >
                    {activeConv.iSharedContact ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {activeConv.iSharedContact ? 'Hide Contact' : 'Share Contact'}
                  </button>

                  {activeConv.item && activeConv.item.userId === user.id && activeConv.item.status !== 'returned' && (
                    <button
                      onClick={handleMarkReturned}
                      className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Returned
                    </button>
                  )}
                </div>
              </div>

              {/* Ownership verification helper banner */}
              {activeConv.item?.verificationQuestion && (
                <div className="bg-navy/5 border-b border-navy/10 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-navy">
                    <ShieldCheck className="w-4 h-4 text-teal shrink-0" />
                    <span>
                      <strong>Verification Question:</strong> {activeConv.item.verificationQuestion}
                    </span>
                  </div>
                  <button
                    onClick={() => setShowClaimBox((s) => !s)}
                    className="inline-flex items-center gap-1 font-bold text-teal hover:underline"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {showClaimBox ? 'Cancel' : 'Submit Verification Answer'}
                  </button>
                </div>
              )}

              {showClaimBox && (
                <form onSubmit={handleClaim} className="bg-white border-b border-slate-200 px-5 py-3 flex gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Answer the ownership question privately..."
                    value={claimAnswer}
                    onChange={(e) => setClaimAnswer(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
                  />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-navy text-white text-xs font-bold">
                    Submit
                  </button>
                </form>
              )}

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {messages.map((m) => {
                  const isMine = m.senderId === user.id;
                  if (m.kind === 'contact' || m.kind === 'system') {
                    return (
                      <div key={m.id} className="text-center">
                        <span className="inline-block text-[11px] bg-slate-200/80 text-slate-600 px-3 py-1 rounded-full">
                          {m.text}
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          m.kind === 'claim'
                            ? 'bg-amber-50 border border-amber-300 text-amber-950'
                            : isMine
                            ? 'bg-navy text-white rounded-br-md'
                            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-md'
                        }`}
                      >
                        <p className="leading-relaxed">{m.text}</p>
                        <p className={`text-[10px] mt-1 ${isMine && m.kind !== 'claim' ? 'text-slate-300' : 'text-slate-400'}`}>
                          {formatRelativeDate(m.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* Composer */}
              <form onSubmit={handleSend} className="bg-white border-t border-slate-200 p-4 flex gap-2.5">
                <input
                  type="text"
                  placeholder="Write a message to verify details or coordinate pickup..."
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  className="flex-1 px-4 py-2.5 text-sm rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="px-5 py-2.5 rounded-2xl bg-teal hover:bg-teal-hover text-white font-bold text-sm inline-flex items-center gap-1.5 transition disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
