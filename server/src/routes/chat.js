import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDb } from '../db/index.js';
import { getAdminDb } from '../db/adminStore.js';
import { requireAuth } from '../middleware/auth.js';
import { sendUserNotification } from '../services/fcmAdapter.js';

const router = express.Router();

// List all conversations for current user
router.get('/conversations', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const [convs, users, items, messages] = await Promise.all([
      db.find('conversations'),
      db.find('users'),
      db.find('items'),
      db.find('messages'),
    ]);

    const allAdmins = getAdminDb().getAdmins();
    const userMap = Object.fromEntries([...allAdmins, ...users].map((u) => [u.id, u]));
    const itemMap = Object.fromEntries(items.map((i) => [i.id, i]));

    const mine = convs
      .filter((c) => c.participants.includes(req.user.id))
      .map((c) => {
        const otherId = c.participants.find((id) => id !== req.user.id) || req.user.id;
        const other = userMap[otherId];
        const convMsgs = messages
          .filter((m) => m.conversationId === c.id)
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        const lastMsg = convMsgs[convMsgs.length - 1] || null;
        const unread = convMsgs.filter((m) => m.senderId !== req.user.id && !(m.readBy || []).includes(req.user.id)).length;
        const item = itemMap[c.itemId] || null;
        const otherSharedContact = c.contactSharedBy?.includes(otherId);
        return {
          ...c,
          otherUser: other
            ? {
                id: other.id,
                name: other.name,
                avatarColor: other.avatarColor,
                organization: other.organization || '',
                email: otherSharedContact || other.privacy?.shareEmail ? other.email : null,
                phone: otherSharedContact || other.privacy?.sharePhone ? other.phone : null,
                contactShared: Boolean(otherSharedContact),
              }
            : { id: otherId, name: 'FOUNDIT! User', avatarColor: '#64748B', contactShared: false },
          item: item
            ? {
                id: item.id,
                title: item.title,
                type: item.type,
                status: item.status,
                userId: item.userId,
                imageUrl: item.imageUrl,
                verificationQuestion: item.verificationQuestion,
                sensitive: item.sensitive,
              }
            : null,
          lastMessage: lastMsg,
          unreadCount: unread,
          iSharedContact: Boolean(c.contactSharedBy?.includes(req.user.id)),
        };
      })
      .sort((a, b) => new Date(b.lastMessageAt) - new Date(a.lastMessageAt));

    return res.json({ conversations: mine });
  } catch (err) {
    console.error('[Chat] Conversations error:', err);
    return res.status(500).json({ error: 'Failed to load conversations.' });
  }
});

// Start or retrieve an existing 1-to-1 conversation
router.post('/conversations', requireAuth, async (req, res) => {
  try {
    const { recipientId, itemId = null, matchId = null, initialMessage = '' } = req.body || {};
    if (!recipientId) return res.status(400).json({ error: 'recipientId is required.' });
    if (recipientId === req.user.id) {
      return res.status(400).json({ error: 'You cannot start a conversation with yourself.' });
    }

    const db = getDb();
    const convs = await db.find('conversations');
    let conv = convs.find(
      (c) =>
        c.participants.includes(req.user.id) &&
        c.participants.includes(recipientId) &&
        (itemId ? c.itemId === itemId : true)
    );

    if (!conv) {
      conv = {
        id: `conv-${uuidv4().slice(0, 8)}`,
        participants: [req.user.id, recipientId],
        itemId,
        matchId,
        contactSharedBy: [],
        claimStatus: 'none',
        claimAnswer: '',
        lastMessageAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      await db.insert('conversations', conv);
    }

    if (initialMessage.trim()) {
      const msg = {
        id: `msg-${uuidv4().slice(0, 8)}`,
        conversationId: conv.id,
        senderId: req.user.id,
        text: initialMessage.trim(),
        kind: 'text',
        readBy: [req.user.id],
        createdAt: new Date().toISOString(),
      };
      await db.insert('messages', msg);
      await db.updateOne('conversations', { id: conv.id }, { lastMessageAt: msg.createdAt });
      req.app.get('io')?.to(`conv:${conv.id}`).emit('message:new', msg);
      await sendUserNotification({
        userId: recipientId,
        type: 'message',
        title: `New message from ${req.user.name}`,
        body: msg.text.slice(0, 120),
        link: `/chat?conversation=${conv.id}`,
      });
    }

    return res.status(201).json({ conversation: conv });
  } catch (err) {
    console.error('[Chat] Create conv error:', err);
    return res.status(500).json({ error: 'Failed to start conversation.' });
  }
});

// Get messages inside a conversation & mark read
router.get('/conversations/:id/messages', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const conv = await db.findOne('conversations', { id: req.params.id });
    if (!conv || !conv.participants.includes(req.user.id)) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const messages = (await db.find('messages', { conversationId: conv.id })).sort(
      (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
    );

    for (const m of messages) {
      if (m.senderId !== req.user.id && !(m.readBy || []).includes(req.user.id)) {
        await db.updateOne('messages', { id: m.id }, { readBy: [...(m.readBy || []), req.user.id] });
      }
    }

    return res.json({ messages });
  } catch (err) {
    console.error('[Chat] Messages error:', err);
    return res.status(500).json({ error: 'Failed to load messages.' });
  }
});

// Send a message
router.post('/conversations/:id/messages', requireAuth, async (req, res) => {
  try {
    const { text, kind = 'text' } = req.body || {};
    if (!text?.trim()) return res.status(400).json({ error: 'Message text is required.' });

    const db = getDb();
    const conv = await db.findOne('conversations', { id: req.params.id });
    if (!conv || !conv.participants.includes(req.user.id)) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const msg = {
      id: `msg-${uuidv4().slice(0, 8)}`,
      conversationId: conv.id,
      senderId: req.user.id,
      text: text.trim(),
      kind,
      readBy: [req.user.id],
      createdAt: new Date().toISOString(),
    };

    await db.insert('messages', msg);
    await db.updateOne('conversations', { id: conv.id }, { lastMessageAt: msg.createdAt });

    const io = req.app.get('io');
    io?.to(`conv:${conv.id}`).emit('message:new', msg);

    const otherId = conv.participants.find((id) => id !== req.user.id);
    if (otherId) {
      io?.to(`user:${otherId}`).emit('conversation:updated', { conversationId: conv.id, lastMessage: msg });
      await sendUserNotification({
        userId: otherId,
        type: 'message',
        title: `Message from ${req.user.name}`,
        body: msg.text.slice(0, 120),
        link: `/chat?conversation=${conv.id}`,
      });
    }

    return res.status(201).json({ message: msg });
  } catch (err) {
    console.error('[Chat] Send error:', err);
    return res.status(500).json({ error: 'Failed to send message.' });
  }
});

// Submit ownership claim verification answer
router.post('/conversations/:id/claim', requireAuth, async (req, res) => {
  try {
    const { answer } = req.body || {};
    if (!answer?.trim()) return res.status(400).json({ error: 'Verification answer is required.' });

    const db = getDb();
    const conv = await db.findOne('conversations', { id: req.params.id });
    if (!conv || !conv.participants.includes(req.user.id)) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    const updatedConv = await db.updateOne(
      'conversations',
      { id: conv.id },
      { claimStatus: 'pending', claimAnswer: answer.trim(), lastMessageAt: new Date().toISOString() }
    );

    const msg = {
      id: `msg-${uuidv4().slice(0, 8)}`,
      conversationId: conv.id,
      senderId: req.user.id,
      text: `Claim verification submitted: "${answer.trim()}"`,
      kind: 'claim',
      readBy: [req.user.id],
      createdAt: new Date().toISOString(),
    };
    await db.insert('messages', msg);
    req.app.get('io')?.to(`conv:${conv.id}`).emit('message:new', msg);

    const otherId = conv.participants.find((id) => id !== req.user.id);
    if (otherId) {
      await sendUserNotification({
        userId: otherId,
        type: 'claim',
        title: 'Ownership Verification Submitted',
        body: `${req.user.name} answered your verification question.`,
        link: `/chat?conversation=${conv.id}`,
      });
    }

    return res.json({ conversation: updatedConv, message: msg });
  } catch (err) {
    console.error('[Chat] Claim error:', err);
    return res.status(500).json({ error: 'Failed to submit verification.' });
  }
});

// Toggle private contact detail sharing with the other person in this chat
router.post('/conversations/:id/share-contact', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const conv = await db.findOne('conversations', { id: req.params.id });
    if (!conv || !conv.participants.includes(req.user.id)) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    const existing = new Set(conv.contactSharedBy || []);
    const willShare = !existing.has(req.user.id);
    if (willShare) existing.add(req.user.id);
    else existing.delete(req.user.id);

    const updated = await db.updateOne(
      'conversations',
      { id: conv.id },
      { contactSharedBy: Array.from(existing) }
    );

    const sysMsg = {
      id: `msg-${uuidv4().slice(0, 8)}`,
      conversationId: conv.id,
      senderId: req.user.id,
      text: willShare
        ? `${req.user.name} chose to share their contact details privately for pickup coordination.`
        : `${req.user.name} revoked private contact detail sharing.`,
      kind: 'contact',
      readBy: [req.user.id],
      createdAt: new Date().toISOString(),
    };
    await db.insert('messages', sysMsg);
    req.app.get('io')?.to(`conv:${conv.id}`).emit('message:new', sysMsg);

    return res.json({ conversation: updated, shared: willShare });
  } catch (err) {
    console.error('[Chat] Share contact error:', err);
    return res.status(500).json({ error: 'Failed to update contact sharing.' });
  }
});

export default router;
