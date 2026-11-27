import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OWNER_EMAIL = 'shaikhalialiali528@gmail.com';
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'accounts.json');

// Path confinement guard
if (!STORE_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid store path');
}

interface StoredFriend {
  id: string;
  username: string;
  avatarId: string;
  bio: string;
  favoriteGenre: string;
  role?: 'owner' | 'player';
  isNpc?: boolean;
}

interface FriendRequestRecord {
  id: string;
  username: string;
  avatarId: string;
  bio: string;
  role: 'owner' | 'player';
  createdAt: string;
}

interface StoredGame {
  id: string;
  title: string;
  genre: 'Tycoon' | 'Horror' | 'Simulation' | 'Roleplay';
  releaseInfo: string;
  platforms: string;
  status: 'Playable Now' | 'Open Beta' | 'Released' | 'Playtest Open';
  tagline: string;
  description: string;
  mechanics: string[];
  specs: {
    frameTarget: string;
    sessionLength: string;
    controls: string;
  };
  artVariant: 'tycoon' | 'horror' | 'simulation' | 'roleplay' | 'shootout';
  playable?: boolean;
  creatorName?: string;
  creatorRole?: 'owner' | 'player';
  config?: {
    theme: 'Cosmic Blue' | 'Crimson Dusk' | 'Emerald Wilds' | 'Royal Violet';
    pace: 'Relaxed' | 'Balanced' | 'Intense';
    modifier: string;
  };
}

interface AccountProgress {
  bio: string;
  superbs: number;
  equippedAvatarId: string;
  unlockedAvatarIds: string[];
  favoriteGameIds: string[];
  friends: StoredFriend[];
  redeemedCodes: string[];
  createdGames: StoredGame[];
  shootoutCash: number;
  shootoutOwnedWeapons: string[];
  shootoutEquippedWeapon: string;
  starlightBest: number;
}

interface AccountRecord {
  id: string;
  username: string;
  usernameLower: string;
  emailLower: string;
  passwordHash: string;
  salt: string;
  role: 'owner' | 'player';
  createdAt: string;
  incomingFriendRequests?: FriendRequestRecord[];
  outgoingFriendRequests?: FriendRequestRecord[];
  progress: AccountProgress;
}

interface StoreData {
  accounts: AccountRecord[];
}

const DEFAULT_PROGRESS: AccountProgress = {
  bio: 'Playing games and creating new experiences on SuperStudios.',
  superbs: 500,
  equippedAvatarId: 'rookie-striker',
  unlockedAvatarIds: ['rookie-striker'],
  favoriteGameIds: ['shootout'],
  friends: [],
  redeemedCodes: [],
  createdGames: [],
  shootoutCash: 250,
  shootoutOwnedWeapons: ['pistol'],
  shootoutEquippedWeapon: 'pistol',
  starlightBest: 0,
};

function readStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    if (!fs.existsSync(STORE_PATH)) {
      return {accounts: []};
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
    };
  } catch {
    return {accounts: []};
  }
}

function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signToken(accountId: string): string {
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({sub: accountId, exp})).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): {sub: string} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      exp?: number;
    };
    if (!decoded.sub || !decoded.exp || decoded.exp < Date.now()) {
      return null;
    }
    return {sub: decoded.sub};
  } catch {
    return null;
  }
}

function getEffectiveRole(acc: AccountRecord): 'owner' | 'player' {
  return acc.emailLower === OWNER_EMAIL ? 'owner' : 'player';
}

function toFriendEntry(acc: AccountRecord): StoredFriend {
  return {
    id: acc.id,
    username: acc.username,
    avatarId: acc.progress.equippedAvatarId,
    bio: acc.progress.bio,
    favoriteGenre: 'Simulation',
    role: getEffectiveRole(acc),
  };
}

function toRequestEntry(acc: AccountRecord): FriendRequestRecord {
  return {
    id: acc.id,
    username: acc.username,
    avatarId: acc.progress.equippedAvatarId,
    bio: acc.progress.bio,
    role: getEffectiveRole(acc),
    createdAt: new Date().toISOString(),
  };
}

function sanitizeAccountResponse(acc: AccountRecord) {
  return {
    id: acc.id,
    username: acc.username,
    email: acc.emailLower || null,
    role: getEffectiveRole(acc),
    incomingFriendRequests: Array.isArray(acc.incomingFriendRequests)
      ? acc.incomingFriendRequests
      : [],
    outgoingFriendRequests: Array.isArray(acc.outgoingFriendRequests)
      ? acc.outgoingFriendRequests
      : [],
    progress: acc.progress,
  };
}

function sanitizeProgress(raw: unknown, existing: AccountProgress): AccountProgress {
  if (!raw || typeof raw !== 'object') return existing;
  const p = raw as Partial<AccountProgress>;

  return {
    bio: typeof p.bio === 'string' ? p.bio.slice(0, 240) : existing.bio,
    superbs:
      typeof p.superbs === 'number' && Number.isFinite(p.superbs) && p.superbs >= 0
        ? Math.min(10_000_000, Math.floor(p.superbs))
        : existing.superbs,
    equippedAvatarId:
      typeof p.equippedAvatarId === 'string' && p.equippedAvatarId.length <= 64
        ? p.equippedAvatarId
        : existing.equippedAvatarId,
    unlockedAvatarIds: Array.isArray(p.unlockedAvatarIds)
      ? p.unlockedAvatarIds.filter((x): x is string => typeof x === 'string').slice(0, 32)
      : existing.unlockedAvatarIds,
    favoriteGameIds: Array.isArray(p.favoriteGameIds)
      ? p.favoriteGameIds.filter((x): x is string => typeof x === 'string').slice(0, 64)
      : existing.favoriteGameIds,
    friends: Array.isArray(p.friends)
      ? p.friends
          .filter((f): f is StoredFriend => Boolean(f && typeof f.username === 'string'))
          .slice(0, 100)
      : existing.friends,
    redeemedCodes: Array.isArray(p.redeemedCodes)
      ? p.redeemedCodes.filter((x): x is string => typeof x === 'string').slice(0, 32)
      : existing.redeemedCodes,
    createdGames: Array.isArray(p.createdGames)
      ? p.createdGames
          .filter((g): g is StoredGame => Boolean(g && typeof g.title === 'string'))
          .slice(0, 50)
      : existing.createdGames,
    shootoutCash:
      typeof p.shootoutCash === 'number' && Number.isFinite(p.shootoutCash) && p.shootoutCash >= 0
        ? Math.min(10_000_000, Math.floor(p.shootoutCash))
        : existing.shootoutCash,
    shootoutOwnedWeapons: Array.isArray(p.shootoutOwnedWeapons)
      ? p.shootoutOwnedWeapons.filter((x): x is string => typeof x === 'string').slice(0, 20)
      : existing.shootoutOwnedWeapons,
    shootoutEquippedWeapon:
      typeof p.shootoutEquippedWeapon === 'string' && p.shootoutEquippedWeapon.length <= 32
        ? p.shootoutEquippedWeapon
        : existing.shootoutEquippedWeapon,
    starlightBest:
      typeof p.starlightBest === 'number' && Number.isFinite(p.starlightBest) && p.starlightBest >= 0
        ? Math.floor(p.starlightBest)
        : existing.starlightBest,
  };
}

interface AuthedRequest extends Request {
  accountId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifyToken(token);
  if (!verified) {
    res.status(401).json({error: 'Session expired or invalid. Please log in again.'});
    return;
  }
  req.accountId = verified.sub;
  next();
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '512kb'}));

  // Public status without leaking owner email
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const store = readStore();
    const ownerClaimed = store.accounts.some((a) => a.emailLower === OWNER_EMAIL);
    res.json({
      ownerClaimed,
      totalAccounts: store.accounts.length,
    });
  });

  // Register new account with password (strictly locks owner role to OWNER_EMAIL)
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const body = req.body as {
      username?: string;
      email?: string;
      password?: string;
      ownerPasscode?: string;
      initialProgress?: unknown;
    };

    const rawUsername = typeof body.username === 'string' ? body.username.trim() : '';
    const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (rawUsername.length < 2 || rawUsername.length > 20) {
      res.status(400).json({error: 'Username must be between 2 and 20 characters.'});
      return;
    }
    if (!/^[a-zA-Z0-9_ .-]+$/.test(rawUsername)) {
      res.status(400).json({error: 'Username can only contain letters, numbers, spaces, _ or -.'});
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({error: 'Password must be at least 6 characters.'});
      return;
    }

    const store = readStore();
    const usernameLower = rawUsername.toLowerCase();

    if (store.accounts.some((a) => a.usernameLower === usernameLower)) {
      res.status(409).json({error: 'That username is already taken. Try logging in instead.'});
      return;
    }
    if (rawEmail && store.accounts.some((a) => a.emailLower === rawEmail)) {
      res.status(409).json({error: 'An account with that email already exists.'});
      return;
    }

    const ownerExists = store.accounts.some((a) => a.emailLower === OWNER_EMAIL);
    const configuredPasscode = process.env.OWNER_PASSCODE?.trim();

    let assignedRole: 'owner' | 'player' = 'player';

    if (rawEmail === OWNER_EMAIL) {
      if (ownerExists) {
        res.status(403).json({error: 'That email is already registered. Please log in.'});
        return;
      }
      if (configuredPasscode) {
        const provided = typeof body.ownerPasscode === 'string' ? body.ownerPasscode : '';
        const a = Buffer.from(provided);
        const b = Buffer.from(configuredPasscode);
        if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
          res.status(403).json({
            error: 'Owner verification passcode is required for this account.',
            requireOwnerPasscode: true,
          });
          return;
        }
      }
      assignedRole = 'owner';
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);

    const newAccount: AccountRecord = {
      id: `acc_${crypto.randomBytes(10).toString('hex')}`,
      username: rawUsername,
      usernameLower,
      emailLower: rawEmail,
      passwordHash,
      salt,
      role: assignedRole,
      createdAt: new Date().toISOString(),
      incomingFriendRequests: [],
      outgoingFriendRequests: [],
      progress: sanitizeProgress(body.initialProgress, {...DEFAULT_PROGRESS}),
    };

    store.accounts.push(newAccount);
    writeStore(store);

    const token = signToken(newAccount.id);
    res.status(201).json({
      token,
      account: sanitizeAccountResponse(newAccount),
    });
  });

  // Log in with username or email + password
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as {identifier?: string; password?: string};
    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password) {
      res.status(400).json({error: 'Please enter your username/email and password.'});
      return;
    }

    const store = readStore();
    const account = store.accounts.find(
      (a) => a.usernameLower === identifier || (a.emailLower && a.emailLower === identifier)
    );

    if (!account || !verifyPassword(password, account.salt, account.passwordHash)) {
      res.status(401).json({error: 'Incorrect username/email or password.'});
      return;
    }

    // Always bind role strictly from verified owner email
    account.role = getEffectiveRole(account);

    const token = signToken(account.id);
    res.json({
      token,
      account: sanitizeAccountResponse(account),
    });
  });

  // Fetch authenticated account + saved progress
  app.get('/api/account/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const account = store.accounts.find((a) => a.id === req.accountId);
    if (!account) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }
    res.json({account: sanitizeAccountResponse(account)});
  });

  // Save account progress & optional username update
  app.put('/api/account/progress', requireAuth, (req: AuthedRequest, res: Response) => {
    const store = readStore();
    const idx = store.accounts.findIndex((a) => a.id === req.accountId);
    if (idx === -1) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }

    const body = req.body as {username?: string; progress?: unknown};
    const account = store.accounts[idx];

    if (typeof body.username === 'string') {
      const nextName = body.username.trim();
      if (nextName.length < 2 || nextName.length > 20) {
        res.status(400).json({error: 'Username must be between 2 and 20 characters.'});
        return;
      }
      if (!/^[a-zA-Z0-9_ .-]+$/.test(nextName)) {
        res.status(400).json({error: 'Username can only contain letters, numbers, spaces, _ or -.'});
        return;
      }
      const nextLower = nextName.toLowerCase();
      const taken = store.accounts.some(
        (a) => a.id !== account.id && a.usernameLower === nextLower
      );
      if (taken) {
        res.status(409).json({error: 'That username is already taken by another account.'});
        return;
      }
      account.username = nextName;
      account.usernameLower = nextLower;
    }

    if (body.progress) {
      account.progress = sanitizeProgress(body.progress, account.progress);
    }

    account.role = getEffectiveRole(account);
    store.accounts[idx] = account;
    writeStore(store);
    res.json({account: sanitizeAccountResponse(account)});
  });

  // Public community created games feed
  app.get('/api/games/community', (_req: Request, res: Response) => {
    const store = readStore();
    const communityGames: StoredGame[] = [];
    for (const acc of store.accounts) {
      const creatorRole = getEffectiveRole(acc);
      for (const g of acc.progress.createdGames) {
        communityGames.push({
          ...g,
          creatorName: acc.username,
          creatorRole,
        });
      }
    }
    res.json({games: communityGames});
  });

  // Search registered users safely (never exposing emails or password hashes)
  app.get('/api/users/search', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const store = readStore();
    const matches = store.accounts
      .filter((a) => !q || a.usernameLower.includes(q))
      .slice(0, 20)
      .map((a) => ({
        id: a.id,
        username: a.username,
        avatarId: a.progress.equippedAvatarId,
        bio: a.progress.bio,
        favoriteGenre: 'Simulation',
        favoriteGameIds: a.progress.favoriteGameIds,
        createdGames: a.progress.createdGames,
        friendsCount: a.progress.friends.length,
        role: getEffectiveRole(a),
      }));
    res.json({users: matches});
  });

  // Inspect a specific registered user's public profile
  app.get('/api/users/:userId/profile', (req: Request, res: Response) => {
    const userId = typeof req.params.userId === 'string' ? req.params.userId.trim() : '';
    const store = readStore();
    const acc = store.accounts.find((a) => a.id === userId);
    if (!acc) {
      res.status(404).json({error: 'Player profile not found.'});
      return;
    }
    res.json({
      user: {
        id: acc.id,
        username: acc.username,
        avatarId: acc.progress.equippedAvatarId,
        bio: acc.progress.bio,
        favoriteGenre: 'Simulation',
        favoriteGameIds: acc.progress.favoriteGameIds,
        createdGames: acc.progress.createdGames,
        friendsCount: acc.progress.friends.length,
        role: getEffectiveRole(acc),
      },
    });
  });

  // Send a friend request to another registered player
  app.post('/api/friends/request', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {targetUserId?: string};
    const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
    if (!targetUserId) {
      res.status(400).json({error: 'Target player is required.'});
      return;
    }
    if (targetUserId === req.accountId) {
      res.status(400).json({error: 'You cannot send a friend request to yourself.'});
      return;
    }

    const store = readStore();
    const senderIdx = store.accounts.findIndex((a) => a.id === req.accountId);
    const targetIdx = store.accounts.findIndex((a) => a.id === targetUserId);
    if (senderIdx === -1 || targetIdx === -1) {
      res.status(404).json({error: 'Player account not found.'});
      return;
    }

    const sender = store.accounts[senderIdx];
    const target = store.accounts[targetIdx];
    sender.incomingFriendRequests = sender.incomingFriendRequests ?? [];
    sender.outgoingFriendRequests = sender.outgoingFriendRequests ?? [];
    target.incomingFriendRequests = target.incomingFriendRequests ?? [];
    target.outgoingFriendRequests = target.outgoingFriendRequests ?? [];

    if (sender.progress.friends.some((f) => f.id === target.id)) {
      res.status(409).json({error: 'You are already friends with this player.'});
      return;
    }

    // If target already sent a request to sender, mutually accept!
    if (sender.incomingFriendRequests.some((r) => r.id === target.id)) {
      sender.incomingFriendRequests = sender.incomingFriendRequests.filter(
        (r) => r.id !== target.id
      );
      target.outgoingFriendRequests = target.outgoingFriendRequests.filter(
        (r) => r.id !== sender.id
      );
      if (!sender.progress.friends.some((f) => f.id === target.id)) {
        sender.progress.friends.unshift(toFriendEntry(target));
      }
      if (!target.progress.friends.some((f) => f.id === sender.id)) {
        target.progress.friends.unshift(toFriendEntry(sender));
      }
      store.accounts[senderIdx] = sender;
      store.accounts[targetIdx] = target;
      writeStore(store);
      res.json({status: 'accepted', account: sanitizeAccountResponse(sender)});
      return;
    }

    if (sender.outgoingFriendRequests.some((r) => r.id === target.id)) {
      res.status(409).json({error: 'Friend request already sent.'});
      return;
    }

    sender.outgoingFriendRequests.unshift(toRequestEntry(target));
    target.incomingFriendRequests.unshift(toRequestEntry(sender));
    store.accounts[senderIdx] = sender;
    store.accounts[targetIdx] = target;
    writeStore(store);

    res.json({status: 'sent', account: sanitizeAccountResponse(sender)});
  });

  // Accept or decline an incoming friend request
  app.post('/api/friends/respond', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {requesterId?: string; action?: string};
    const requesterId = typeof body.requesterId === 'string' ? body.requesterId.trim() : '';
    const action = body.action === 'accept' || body.action === 'decline' ? body.action : null;

    if (!requesterId || !action) {
      res.status(400).json({error: 'Invalid friend request response.'});
      return;
    }

    const store = readStore();
    const currentIdx = store.accounts.findIndex((a) => a.id === req.accountId);
    if (currentIdx === -1) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }

    const current = store.accounts[currentIdx];
    current.incomingFriendRequests = (current.incomingFriendRequests ?? []).filter(
      (r) => r.id !== requesterId
    );

    const requesterIdx = store.accounts.findIndex((a) => a.id === requesterId);
    if (requesterIdx !== -1) {
      const requester = store.accounts[requesterIdx];
      requester.outgoingFriendRequests = (requester.outgoingFriendRequests ?? []).filter(
        (r) => r.id !== current.id
      );

      if (action === 'accept') {
        if (!current.progress.friends.some((f) => f.id === requester.id)) {
          current.progress.friends.unshift(toFriendEntry(requester));
        }
        if (!requester.progress.friends.some((f) => f.id === current.id)) {
          requester.progress.friends.unshift(toFriendEntry(current));
        }
      }
      store.accounts[requesterIdx] = requester;
    }

    store.accounts[currentIdx] = current;
    writeStore(store);

    res.json({account: sanitizeAccountResponse(current)});
  });

  // Cancel an outgoing friend request
  app.post('/api/friends/cancel', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {targetUserId?: string};
    const targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
    if (!targetUserId) {
      res.status(400).json({error: 'Target player is required.'});
      return;
    }

    const store = readStore();
    const currentIdx = store.accounts.findIndex((a) => a.id === req.accountId);
    if (currentIdx === -1) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }

    const current = store.accounts[currentIdx];
    current.outgoingFriendRequests = (current.outgoingFriendRequests ?? []).filter(
      (r) => r.id !== targetUserId
    );

    const targetIdx = store.accounts.findIndex((a) => a.id === targetUserId);
    if (targetIdx !== -1) {
      const target = store.accounts[targetIdx];
      target.incomingFriendRequests = (target.incomingFriendRequests ?? []).filter(
        (r) => r.id !== current.id
      );
      store.accounts[targetIdx] = target;
    }

    store.accounts[currentIdx] = current;
    writeStore(store);

    res.json({account: sanitizeAccountResponse(current)});
  });

  // Remove a friend
  app.delete('/api/friends/:friendId', requireAuth, (req: AuthedRequest, res: Response) => {
    const friendId = typeof req.params.friendId === 'string' ? req.params.friendId.trim() : '';
    const store = readStore();
    const currentIdx = store.accounts.findIndex((a) => a.id === req.accountId);
    if (currentIdx === -1) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }

    const current = store.accounts[currentIdx];
    current.progress.friends = current.progress.friends.filter((f) => f.id !== friendId);

    const otherIdx = store.accounts.findIndex((a) => a.id === friendId);
    if (otherIdx !== -1) {
      const other = store.accounts[otherIdx];
      other.progress.friends = other.progress.friends.filter((f) => f.id !== current.id);
      store.accounts[otherIdx] = other;
    }

    store.accounts[currentIdx] = current;
    writeStore(store);

    res.json({account: sanitizeAccountResponse(current)});
  });

  // Mount Vite middleware in development or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SuperStudios server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SuperStudios server:', err);
  process.exit(1);
});
