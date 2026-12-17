/**
 * Admin API — strictly restricted to authorised administrators.
 * Access controlled by ADMIN_USERNAMES env var or first user in dev.
 */
const express = require('express');
const prisma   = require('../db');
const { requireAuth } = require('../utils/auth');
const { requireAdmin } = require('../utils/adminAuth');
const { avatarFor } = require('../utils/serialize');

const router = express.Router();

// All admin routes require both auth + admin role
router.use(requireAuth, requireAdmin);

// ── Platform stats ────────────────────────────────────────────────────────────
router.get('/stats', async (req, res) => {
  const [
    totalUsers, totalMatches, activeMatches,
    totalTournaments, activeTournaments,
    last24hUsers, last24hMatches,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.match.count(),
    prisma.match.count({ where: { status: 'in_progress' } }),
    prisma.tournament.count(),
    prisma.tournament.count({ where: { status: 'active' } }),
    prisma.user.count({ where: { createdAt: { gte: new Date(Date.now() - 86400000) } } }),
    prisma.match.count({ where: { startedAt: { gte: new Date(Date.now() - 86400000) } } }),
  ]);

  const gameBreakdown = await prisma.match.groupBy({
    by: ['gameType'],
    _count: { id: true },
  });

  res.json({
    users: { total: totalUsers, last24h: last24hUsers },
    matches: { total: totalMatches, active: activeMatches, last24h: last24hMatches },
    tournaments: { total: totalTournaments, active: activeTournaments },
    gameBreakdown: gameBreakdown.map(g => ({ game: g.gameType, count: g._count.id })),
  });
});

// ── User management ───────────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(100, parseInt(req.query.limit) || 30);
  const q     = (req.query.q || '').trim();

  const where = q
    ? { OR: [{ username: { contains: q } }, { email: { contains: q } }, { phone: { contains: q } }] }
    : {};

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      include: { stats: true, wallet: true, _count: { select: { matchParticipations: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  res.json({
    users: users.map(u => ({
      id:           u.id,
      username:     u.username,
      email:        u.email,
      phone:        u.phone,
      avatar:       avatarFor(u.avatarIndex),
      createdAt:    u.createdAt,
      rating:       u.stats?.rating     ?? 1000,
      level:        u.stats?.level      ?? 1,
      xp:           u.stats?.xp         ?? 0,
      totalMatches: u._count.matchParticipations,
      demoBalance:  u.wallet?.demoBalance ?? 0,
    })),
    total,
    page,
    pages: Math.ceil(total / limit),
  });
});

// Adjust a user's demo balance (admin only)
router.patch('/users/:id/balance', async (req, res) => {
  const { amount, reason } = req.body;
  if (typeof amount !== 'number') return res.status(400).json({ error: 'amount must be a number' });

  const wallet = await prisma.wallet.findUnique({ where: { userId: req.params.id } });
  if (!wallet) return res.status(404).json({ error: 'Wallet not found' });

  const newBalance = Math.max(0, wallet.demoBalance + amount);
  await prisma.wallet.update({
    where: { userId: req.params.id },
    data: {
      demoBalance: newBalance,
      transactions: {
        create: {
          type:        amount >= 0 ? 'credit' : 'debit',
          amount:      Math.abs(amount),
          description: `Admin adjustment: ${reason || 'manual'}`,
        },
      },
    },
  });

  res.json({ success: true, newBalance });
});

// ── Match management ──────────────────────────────────────────────────────────
router.get('/matches', async (req, res) => {
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.min(50, parseInt(req.query.limit) || 20);
  const status = req.query.status;

  const [matches, total] = await Promise.all([
    prisma.match.findMany({
      where: status ? { status } : {},
      include: { players: { include: { user: true } }, room: true },
      orderBy: { startedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.match.count({ where: status ? { status } : {} }),
  ]);

  res.json({
    matches: matches.map(m => ({
      id:         m.id,
      gameType:   m.gameType,
      status:     m.status,
      startedAt:  m.startedAt,
      finishedAt: m.finishedAt,
      roomCode:   m.room?.code,
      players:    m.players.map(p => ({ username: p.user.username, isWinner: p.isWinner })),
    })),
    total,
    page,
    pages: Math.ceil(total / limit),
  });
});

// Force-abandon a stuck match
router.post('/matches/:matchId/abandon', async (req, res) => {
  const match = await prisma.match.findUnique({ where: { id: req.params.matchId } });
  if (!match) return res.status(404).json({ error: 'Match not found' });
  if (match.status !== 'in_progress') return res.status(400).json({ error: 'Match is not in progress' });

  await prisma.match.update({
    where: { id: match.id },
    data: { status: 'abandoned', finishedAt: new Date() },
  });
  if (match.roomId) {
    await prisma.gameRoom.update({ where: { id: match.roomId }, data: { status: 'finished' } }).catch(() => {});
  }

  ['matatu','ludo','chess'].forEach(game => {
    try { require(`../games/${game}/manager`).sessions.delete(match.roomId); } catch {}
  });

  global._io?.to(`room:${match.roomId}`).emit(`${match.gameType}:gameover`, {
    reason: 'abandoned', winnerId: null, newRatings: {},
  });

  res.json({ success: true });
});

// ── Live sessions ─────────────────────────────────────────────────────────────
router.get('/sessions', async (req, res) => {
  const sessions = [];
  for (const game of ['matatu','ludo','chess']) {
    try {
      const mgr = require(`../games/${game}/manager`);
      for (const [roomId, sess] of mgr.sessions.entries()) {
        sessions.push({ game, roomId, roomCode: sess.roomCode, matchId: sess.matchId, players: sess.playerIds.length });
      }
    } catch {}
  }
  res.json({ sessions, onlinePlayers: global._io ? global._io.sockets.sockets.size : 0 });
});

// ── Dispute management ────────────────────────────────────────────────────────
// List recent reports / disputes
router.get('/disputes', async (req, res) => {
  // We'll store disputes in a simple table once the schema is updated.
  // For now return recent abandoned matches as "disputed" candidates.
  const matches = await prisma.match.findMany({
    where: { status: 'abandoned' },
    include: { players: { include: { user: true } }, room: true },
    orderBy: { finishedAt: 'desc' },
    take: 20,
  });
  res.json({ disputes: matches.map(m => ({
    id:        m.id,
    gameType:  m.gameType,
    roomCode:  m.room?.code,
    finishedAt: m.finishedAt,
    players:   m.players.map(p => p.user.username),
  }))});
});

// Award a win to a specific player in a disputed match
router.post('/disputes/:matchId/resolve', async (req, res) => {
  const { winnerId, reason } = req.body;
  if (!winnerId) return res.status(400).json({ error: 'winnerId required' });

  const match = await prisma.match.findUnique({
    where: { id: req.params.matchId },
    include: { players: true },
  });
  if (!match) return res.status(404).json({ error: 'Match not found' });

  const isParticipant = match.players.some(p => p.userId === winnerId);
  if (!isParticipant) return res.status(400).json({ error: 'winnerId is not a participant' });

  await prisma.match.update({
    where: { id: match.id },
    data: { status: 'finished', finishedAt: new Date() },
  });
  await prisma.matchPlayer.updateMany({
    where: { matchId: match.id, userId: winnerId },
    data: { isWinner: true, rank: 1 },
  });
  await prisma.matchPlayer.updateMany({
    where: { matchId: match.id, userId: { not: winnerId } },
    data: { isWinner: false, rank: 2 },
  });

  // Log the admin action
  console.log(`[Admin] Dispute resolved by ${req.user.username}: match ${match.id} → winner ${winnerId}. Reason: ${reason || 'manual'}`);

  res.json({ success: true });
});

// ── Activity feed ─────────────────────────────────────────────────────────────
router.get('/activity', async (req, res) => {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [matches, newUsers] = await Promise.all([
    prisma.match.findMany({
      where: { startedAt: { gte: since } },
      include: { players: { include: { user: true } } },
      orderBy: { startedAt: 'desc' },
      take: 50,
    }),
    prisma.user.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
  ]);

  const events = [
    ...matches.map(m => ({
      type: 'match', ts: m.startedAt,
      game: m.gameType, status: m.status,
      players: m.players.map(p => p.user.username),
    })),
    ...newUsers.map(u => ({
      type: 'register', ts: u.createdAt,
      username: u.username,
    })),
  ].sort((a, b) => new Date(b.ts) - new Date(a.ts)).slice(0, 60);

  res.json({ events });
});

// ── Reset a player's ELO rating ───────────────────────────────────────────────
router.post('/users/:userId/reset-rating', async (req, res) => {
  try {
    await prisma.playerStats.upsert({
      where:  { userId: req.params.userId },
      update: { rating: 1000 },
      create: { userId: req.params.userId, rating: 1000 },
    });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
