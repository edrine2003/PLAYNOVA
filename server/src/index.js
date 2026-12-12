require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { initSockets } = require('./sockets');

// Ensure the SQLite data directory exists (needed on Render persistent disk)
const dbUrl = process.env.DATABASE_URL || 'file:./dev.db';
const dbMatch = dbUrl.match(/^file:(.+)$/);
if (dbMatch) {
  const dbPath = path.resolve(dbMatch[1]);
  const dbDir  = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }
}
const authRoutes        = require('./routes/auth.routes');
const userRoutes        = require('./routes/user.routes');
const friendRoutes      = require('./routes/friend.routes');
const roomRoutes        = require('./routes/room.routes');
const leaderboardRoutes = require('./routes/leaderboard.routes');
const walletRoutes      = require('./routes/wallet.routes');
const tournamentRoutes  = require('./routes/tournament.routes');
const historyRoutes     = require('./routes/history.routes');
const pushRoutes        = require('./routes/push.routes');
const adminRoutes       = require('./routes/admin.routes');
const guestRoutes        = require('./routes/guest.routes');
const achievementsRoutes = require('./routes/achievements.routes');
const passwordResetRoutes= require('./routes/passwordReset.routes');
const blockRoutes        = require('./routes/block.routes');
const reportRoutes       = require('./routes/report.routes');
const dmRoutes           = require('./routes/dm.routes');
const challengesRoutes   = require('./routes/challenges.routes');

const app = express();
const server = http.createServer(app);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// Accept requests from configured origin AND Cloudflare/Render preview domains
const allowedOrigins = [
  config.clientOrigin,
  /https:\/\/.*\.onrender\.com$/,
  /https:\/\/.*\.pages\.dev$/,
  /https:\/\/.*\.workers\.dev$/,
];
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    const ok = allowedOrigins.some(o =>
      typeof o === 'string' ? o === origin : o.test(origin)
    );
    cb(ok ? null : new Error('CORS blocked'), ok);
  },
  credentials: true,
}));
app.use(express.json());

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000, max: 300,
  standardHeaders: true, legacyHeaders: false,
}));
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000, max: 20,
  message: { error: 'Too many attempts, please try again later' },
}));

app.use('/api/auth',        authRoutes);
app.use('/api/users',       userRoutes);
app.use('/api/friends',     friendRoutes);
app.use('/api/rooms',       roomRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/wallet',      walletRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/history',     historyRoutes);
app.use('/api/push',        pushRoutes);
app.use('/api/admin',       adminRoutes);
app.use('/api/guest',        guestRoutes);
app.use('/api/achievements', achievementsRoutes);
app.use('/api/auth/password',passwordResetRoutes);
app.use('/api/blocks',       blockRoutes);
app.use('/api/reports',      reportRoutes);
app.use('/api/dm',           dmRoutes);
app.use('/api/challenges',   challengesRoutes);

app.get('/api/health', (_req, res) => res.json({ status: 'ok', ts: Date.now() }));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

initSockets(server, config.clientOrigin);

// Seed achievements table
const { seedAchievements } = require('./utils/progression');
seedAchievements().catch(err => console.error('Achievement seed error:', err));

// Seed daily/weekly challenges
const { seedChallenges } = require('./utils/challenges');
seedChallenges().catch(err => console.error('Challenge seed error:', err));

server.listen(config.port, () => {
  console.log(`\n🎮 PlayZone Uganda API ready on http://localhost:${config.port}`);
});

module.exports = app;
