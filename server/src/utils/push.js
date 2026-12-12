/**
 * Web Push notification utility.
 * Uses dynamic import for web-push (ESM-compatible with any version).
 */
const prisma = require('../db');

let webPushPromise = null;

function getWebPush() {
  if (!webPushPromise) {
    webPushPromise = import('web-push').then(m => {
      const wp = m.default || m;
      wp.setVapidDetails(
        process.env.VAPID_SUBJECT || 'mailto:admin@playzone.ug',
        process.env.VAPID_PUBLIC_KEY,
        process.env.VAPID_PRIVATE_KEY
      );
      return wp;
    });
  }
  return webPushPromise;
}

async function pushToUser(userId, payload) {
  const subs = await prisma.pushSubscription.findMany({ where: { userId } });
  if (!subs.length) return;

  const webPush = await getWebPush();

  const message = JSON.stringify({
    title: payload.title,
    body:  payload.body  || '',
    icon:  payload.icon  || '/favicon.svg',
    badge: '/favicon.svg',
    data:  payload.data  || {},
  });

  const dead = [];
  await Promise.all(
    subs.map(async sub => {
      try {
        await webPush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          message
        );
      } catch (err) {
        if (err.statusCode === 410 || err.statusCode === 404) dead.push(sub.id);
      }
    })
  );

  if (dead.length) {
    await prisma.pushSubscription.deleteMany({ where: { id: { in: dead } } });
  }
}

const notify = {
  friendRequest: (userId, fromUsername) =>
    pushToUser(userId, {
      title: '👥 New Friend Request',
      body:  `${fromUsername} wants to be your friend`,
      data:  { url: '/friends' },
    }),

  friendAccepted: (userId, fromUsername) =>
    pushToUser(userId, {
      title: '✅ Friend Request Accepted',
      body:  `${fromUsername} accepted your friend request`,
      data:  { url: '/friends' },
    }),

  gameInvite: (userId, fromUsername, gameType, roomCode) =>
    pushToUser(userId, {
      title: `🎮 Game Invite — ${gameType}`,
      body:  `${fromUsername} invited you to a ${gameType} game`,
      data:  { url: `/room/${roomCode}` },
    }),

  tournamentMatch: (userId, tournamentName, roomCode) =>
    pushToUser(userId, {
      title: '🏆 Your Tournament Match is Ready',
      body:  `${tournamentName} — enter your room now`,
      data:  { url: `/room/${roomCode}` },
    }),

  gameOver: (userId, result, gameType) =>
    pushToUser(userId, {
      title: result === 'win' ? '🏆 You Won!' : '😔 Game Over',
      body:  `Your ${gameType} match has ended`,
      data:  { url: '/dashboard' },
    }),
};

module.exports = { pushToUser, notify };
