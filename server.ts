import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import dotenv from 'dotenv';
import express, {type NextFunction, type Request, type Response} from 'express';
import nodemailer from 'nodemailer';
import {Resend} from 'resend';
import {WebSocketServer, type RawData, type WebSocket} from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({path: path.resolve(__dirname, '.env.local')});
dotenv.config({path: path.resolve(__dirname, '.env')});

const PORT = Number(process.env.PORT) || 3000;
const OWNER_EMAIL = 'shaikhalialiali528@gmail.com';

const DATA_DIR = process.env.DATA_DIR?.trim()
  ? path.resolve(process.env.DATA_DIR.trim())
  : path.resolve(__dirname, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'accounts.json');
const SECRET_PATH = path.resolve(DATA_DIR, '.session-secret');
const REPORTS_PATH = path.resolve(DATA_DIR, 'reports.json');

// Path confinement guard
if (
  !STORE_PATH.startsWith(DATA_DIR + path.sep) ||
  !SECRET_PATH.startsWith(DATA_DIR + path.sep) ||
  !REPORTS_PATH.startsWith(DATA_DIR + path.sep)
) {
  throw new Error('Invalid store path');
}

function resolveSessionSecret(): string {
  const fromEnv = process.env.SESSION_SECRET?.trim();
  if (fromEnv && fromEnv.length >= 16) {
    return fromEnv;
  }
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    if (fs.existsSync(SECRET_PATH)) {
      const saved = fs.readFileSync(SECRET_PATH, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_PATH, generated, {encoding: 'utf8', mode: 0o600});
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = resolveSessionSecret();

interface StoredFriend {
  id: string;
  username: string;
  avatarId: string;
  bio: string;
  favoriteGenre: string;
  role?: 'owner' | 'player';
  tags?: string[];
  isNpc?: boolean;
}

interface FriendRequestRecord {
  id: string;
  username: string;
  avatarId: string;
  bio: string;
  role: 'owner' | 'player';
  tags?: string[];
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
  artVariant: 'tycoon' | 'horror' | 'simulation' | 'roleplay' | 'shootout' | 'doom';
  playable?: boolean;
  creatorName?: string;
  creatorRole?: 'owner' | 'player';
  creatorTags?: string[];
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
  ownedPasses: string[];
  tags: string[];
  favoriteGameIds: string[];
  friends: StoredFriend[];
  redeemedCodes: string[];
  createdGames: StoredGame[];
  shootoutCash: number;
  shootoutOwnedWeapons: string[];
  shootoutEquippedWeapon: string;
  starlightBest: number;
  themeId?: string;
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
  passwordResetHash?: string;
  passwordResetTokenHash?: string;
  passwordResetExpiresAt?: number;
  passwordResetAttempts?: number;
  passwordResetLastSentAt?: number;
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
  ownedPasses: [],
  tags: [],
  favoriteGameIds: ['shootout', 'super-doom'],
  friends: [],
  redeemedCodes: [],
  createdGames: [],
  shootoutCash: 250,
  shootoutOwnedWeapons: ['pistol'],
  shootoutEquippedWeapon: 'pistol',
  starlightBest: 0,
  themeId: 'midnight-blue',
};

const VALID_THEME_IDS = new Set([
  'midnight-blue',
  'crimson-arena',
  'emerald-matrix',
  'royal-amethyst',
  'solar-gold',
  'ocean-slate',
]);

interface PlayerReportRecord {
  id: string;
  type: 'player';
  targetUsername: string;
  targetUserId: string | null;
  reason: string;
  details: string;
  roomId: string | null;
  reporterId: string | null;
  reporterUsername: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

interface BugReportRecord {
  id: string;
  type: 'bug';
  category: string;
  title: string;
  description: string;
  pageContext: string | null;
  reporterId: string | null;
  reporterUsername: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

interface ReportsStoreData {
  playerReports: PlayerReportRecord[];
  bugReports: BugReportRecord[];
}

function readReportsStore(): ReportsStoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, {recursive: true});
    }
    if (!fs.existsSync(REPORTS_PATH)) {
      return {playerReports: [], bugReports: []};
    }
    const raw = fs.readFileSync(REPORTS_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ReportsStoreData>;
    return {
      playerReports: Array.isArray(parsed.playerReports) ? parsed.playerReports : [],
      bugReports: Array.isArray(parsed.bugReports) ? parsed.bugReports : [],
    };
  } catch {
    return {playerReports: [], bugReports: []};
  }
}

function writeReportsStore(data: ReportsStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, {recursive: true});
  }
  fs.writeFileSync(REPORTS_PATH, JSON.stringify(data, null, 2), 'utf8');
}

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

function isValidEmail(email: string): boolean {
  return email.length >= 5 && email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const RESET_EXPIRATION_MS = 15 * 60 * 1000;

function hashResetCode(accountId: string, code: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`reset:${accountId}:${code}`)
    .digest('hex');
}

function hashResetLinkToken(rawToken: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`reset-link:${rawToken}`)
    .digest('hex');
}

function resolvePublicAppUrl(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'https://your-superstudios-domain.com') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        const cleanPath = parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
        return `${parsed.origin}${cleanPath}`;
      }
    } catch {
      // Fall through to request-derived origin check
    }
  }

  const forwardedProto = req.headers['x-forwarded-proto'];
  const proto =
    typeof forwardedProto === 'string' &&
    (forwardedProto.split(',')[0].trim() === 'https' ||
      forwardedProto.split(',')[0].trim() === 'http')
      ? forwardedProto.split(',')[0].trim()
      : req.secure
      ? 'https'
      : 'http';

  const forwardedHost = req.headers['x-forwarded-host'];
  const rawHost = (forwardedHost || req.headers.host || '').toString().split(',')[0].trim();
  if (rawHost && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost)) {
    return `${proto}://${rawHost}`;
  }
  return `http://localhost:${PORT}`;
}

function getMailProviderStatus(): {
  configured: boolean;
  provider: 'resend' | 'gmail' | 'smtp' | 'none';
  hasCustomFrom: boolean;
} {
  const hasCustomFrom = Boolean(process.env.EMAIL_FROM?.trim());
  if (process.env.RESEND_API_KEY?.trim()) {
    return {configured: true, provider: 'resend', hasCustomFrom};
  }
  if (process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim()) {
    return {configured: true, provider: 'gmail', hasCustomFrom: true};
  }
  if (
    process.env.SMTP_HOST?.trim() &&
    process.env.SMTP_USER?.trim() &&
    process.env.SMTP_PASS?.trim()
  ) {
    return {configured: true, provider: 'smtp', hasCustomFrom: true};
  }
  return {configured: false, provider: 'none', hasCustomFrom};
}

function isEmailResetConfigured(): boolean {
  return getMailProviderStatus().configured;
}

async function sendPasswordResetEmail(
  toEmail: string,
  username: string,
  code: string,
  resetUrl: string
): Promise<void> {
  const safeUsername = escapeHtml(username);
  const safeCode = escapeHtml(code);
  const safeResetUrl = escapeHtml(resetUrl);
  const subject = 'SuperStudios Password Reset';
  const text = [
    `Hi ${username},`,
    '',
    'We received a request to reset your SuperStudios password.',
    '',
    `Reset your password using this secure link (expires in 15 minutes):`,
    resetUrl,
    '',
    `Or enter this 6-digit verification code in SuperStudios: ${code}`,
    '',
    'This link and code can only be used once and expire in 15 minutes. If you did not request a password reset, you can safely ignore this email.',
  ].join('\n');
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#070913; color:#e2e8f0; padding:28px; border-radius:12px;">
      <h2 style="margin:0 0 12px; color:#ffffff; font-size:20px;">SuperStudios Password Reset</h2>
      <p style="margin:0 0 16px; color:#cbd5e1; font-size:14px;">Hi <strong>${safeUsername}</strong>,</p>
      <p style="margin:0 0 18px; color:#cbd5e1; font-size:14px;">Click the button below to reset your SuperStudios password. This link expires in <strong>15 minutes</strong> and can only be used once:</p>
      <div style="margin:0 0 22px;">
        <a href="${safeResetUrl}" style="display:inline-block; padding:12px 22px; background:#2563eb; color:#ffffff; text-decoration:none; border-radius:8px; font-size:14px; font-weight:600;">
          Reset Password
        </a>
      </div>
      <p style="margin:0 0 10px; color:#cbd5e1; font-size:13px;">Or enter this 6-digit verification code in SuperStudios:</p>
      <div style="display:inline-block; padding:12px 22px; background:#0d1224; border:1px solid #3b82f6; border-radius:8px; font-family:monospace; font-size:26px; font-weight:700; letter-spacing:6px; color:#93c5fd;">
        ${safeCode}
      </div>
      <p style="margin:18px 0 0; color:#94a3b8; font-size:12px;">If the button doesn&apos;t work, copy and paste this link: <span style="color:#93c5fd;">${safeResetUrl}</span></p>
      <p style="margin:12px 0 0; color:#94a3b8; font-size:12px;">This link and code expire in 15 minutes. If you did not request this, you can safely ignore this email.</p>
    </div>
  `;

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const configuredFrom =
    process.env.EMAIL_FROM?.trim() ||
    process.env.GMAIL_USER?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'SuperStudios <onboarding@resend.dev>';

  if (resendApiKey) {
    const resend = new Resend(resendApiKey);
    const {error} = await resend.emails.send({
      from: configuredFrom,
      to: [toEmail],
      subject,
      text,
      html,
    });
    if (error) {
      throw new Error(`Resend API error: ${error.message}`);
    }
    return;
  }

  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim();
  if (gmailUser && gmailPass) {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {user: gmailUser, pass: gmailPass},
    });
    await transporter.sendMail({
      from: configuredFrom,
      to: toEmail,
      subject,
      text,
      html,
    });
    return;
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.trim();
  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(process.env.SMTP_PORT) || 587;
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure,
      auth: {user: smtpUser, pass: smtpPass},
    });
    await transporter.sendMail({
      from: configuredFrom,
      to: toEmail,
      subject,
      text,
      html,
    });
    return;
  }

  throw new Error('No outbound email provider configured');
}

const rateBuckets = new Map<string, {count: number; resetAt: number}>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, {count: 1, resetAt: now + windowMs});
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

const SESSION_COOKIE_NAME = 'ss_session';

function signToken(accountId: string): string {
  const exp = Date.now() + 365 * 24 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({sub: accountId, exp})).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function getCookieFromHeader(cookieHeader: string | undefined, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function getCookie(req: Request, name: string): string | null {
  return getCookieFromHeader(req.headers.cookie, name);
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const forwardedProto = req.headers['x-forwarded-proto'];
  if (typeof forwardedProto === 'string' && forwardedProto.split(',')[0].trim() === 'https') {
    return true;
  }
  if (process.env.APP_URL?.trim().startsWith('https://')) {
    return true;
  }
  return false;
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = 365 * 24 * 60 * 60;
  const attrs = isHttpsRequest(req)
    ? 'HttpOnly; Secure; SameSite=None; Partitioned'
    : 'HttpOnly; SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSec}; ${attrs}`
  );
}

function clearSessionCookie(req: Request, res: Response): void {
  const attrs = isHttpsRequest(req)
    ? 'HttpOnly; Secure; SameSite=None; Partitioned'
    : 'HttpOnly; SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; ${attrs}`
  );
}

function isSameOriginMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const hasCustomHeader = req.headers['x-requested-with'] === 'SuperStudios';
  const origin = req.headers.origin;
  const forwardedHost = req.headers['x-forwarded-host'];
  const host = (forwardedHost || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();
  const isLocalProxyHost =
    !forwardedHost && (host.startsWith('127.0.0.1') || host.startsWith('localhost'));

  if (origin && !isLocalProxyHost) {
    try {
      const originHost = new URL(origin).host;
      if (host && originHost !== host) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return hasCustomHeader || Boolean(origin && host);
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

const TAG_ALIASES: Record<string, string> = {
  verified: 'verified',
  verify: 'verified',
  checkmark: 'verified',
  admin: 'admin',
  mod: 'mod',
  moderator: 'mod',
  'vip-star': 'vip-star',
  star: 'vip-star',
  'star creator': 'vip-star',
  'star-creator': 'vip-star',
  pro: 'pro',
  tester: 'tester',
  'beta tester': 'tester',
  'beta-tester': 'tester',
  og: 'og',
};

function normalizeTagInput(raw: string): string | null {
  const collapsed = raw.trim().replace(/\s+/g, ' ');
  if (!collapsed) return null;
  const lower = collapsed.toLowerCase();
  if (lower === 'owner' || lower === 'owner only') {
    return null;
  }
  if (lower in TAG_ALIASES) {
    return TAG_ALIASES[lower];
  }
  if (collapsed.length < 2 || collapsed.length > 18) return null;
  if (!/^[a-zA-Z0-9 _-]+$/.test(collapsed)) return null;
  return collapsed;
}

function getEffectiveRole(acc: AccountRecord): 'owner' | 'player' {
  return acc.emailLower === OWNER_EMAIL ? 'owner' : 'player';
}

function getEffectiveTags(acc: AccountRecord): string[] {
  const role = getEffectiveRole(acc);
  const raw = Array.isArray(acc.progress.tags) ? acc.progress.tags : [];
  const cleaned = raw
    .filter((t): t is string => typeof t === 'string')
    .map((t) => normalizeTagInput(t))
    .filter((t): t is string => Boolean(t));
  if (role === 'owner' && !cleaned.includes('verified')) {
    cleaned.unshift('verified');
  }
  return Array.from(new Set(cleaned)).slice(0, 12);
}

function toFriendEntry(acc: AccountRecord): StoredFriend {
  return {
    id: acc.id,
    username: acc.username,
    avatarId: acc.progress.equippedAvatarId,
    bio: acc.progress.bio,
    favoriteGenre: 'Simulation',
    role: getEffectiveRole(acc),
    tags: getEffectiveTags(acc),
  };
}

function toRequestEntry(acc: AccountRecord): FriendRequestRecord {
  return {
    id: acc.id,
    username: acc.username,
    avatarId: acc.progress.equippedAvatarId,
    bio: acc.progress.bio,
    role: getEffectiveRole(acc),
    tags: getEffectiveTags(acc),
    createdAt: new Date().toISOString(),
  };
}

const OWNER_AVATAR_IDS = ['studio-sovereign', 'creator-apex'] as const;
const OWNER_AVATAR_SET = new Set<string>(OWNER_AVATAR_IDS);

const SHOP_AVATAR_IDS = [
  'rookie-striker',
  'cyber-recon',
  'crimson-vanguard',
  'phantom-sniper',
  'emerald-warden',
  'solar-commander',
] as const;

const SHOOTOUT_WEAPON_IDS = ['pistol', 'smg', 'shotgun', 'rifle', 'sniper', 'lmg'] as const;

const GAME_PASS_PRICES: Record<string, number> = {
  'vip-pass': 2500,
  'premium-pass': 5500,
  'super-pass': 12000,
};

function sanitizeAccountResponse(acc: AccountRecord) {
  const effectiveRole = getEffectiveRole(acc);
  const unlocked = Array.isArray(acc.progress.unlockedAvatarIds)
    ? acc.progress.unlockedAvatarIds.filter(
        (id) => effectiveRole === 'owner' || !OWNER_AVATAR_SET.has(id)
      )
    : ['rookie-striker'];
  if (effectiveRole === 'owner') {
    for (const ownerAvatarId of OWNER_AVATAR_IDS) {
      if (!unlocked.includes(ownerAvatarId)) {
        unlocked.push(ownerAvatarId);
      }
    }
  }
  const equipped =
    effectiveRole !== 'owner' && OWNER_AVATAR_SET.has(acc.progress.equippedAvatarId)
      ? 'rookie-striker'
      : acc.progress.equippedAvatarId;

  const ownedPasses = Array.isArray(acc.progress.ownedPasses)
    ? acc.progress.ownedPasses.filter((id) => id in GAME_PASS_PRICES)
    : [];
  const effectiveTags = getEffectiveTags(acc);

  return {
    id: acc.id,
    username: acc.username,
    email: acc.emailLower || null,
    role: effectiveRole,
    incomingFriendRequests: Array.isArray(acc.incomingFriendRequests)
      ? acc.incomingFriendRequests
      : [],
    outgoingFriendRequests: Array.isArray(acc.outgoingFriendRequests)
      ? acc.outgoingFriendRequests
      : [],
    progress: {
      ...acc.progress,
      equippedAvatarId: equipped,
      unlockedAvatarIds: unlocked,
      ownedPasses,
      tags: effectiveTags,
    },
  };
}

function sanitizeProgress(
  raw: unknown,
  existing: AccountProgress,
  role: 'owner' | 'player' = 'player',
  allowInitialPasses = false
): AccountProgress {
  const existingTags = Array.isArray(existing.tags)
    ? existing.tags
        .filter((t): t is string => typeof t === 'string')
        .map((t) => normalizeTagInput(t))
        .filter((t): t is string => Boolean(t))
    : [];
  if (role === 'owner' && !existingTags.includes('verified')) {
    existingTags.unshift('verified');
  }
  const safeTags = Array.from(new Set(existingTags)).slice(0, 12);

  if (!raw || typeof raw !== 'object') return {...existing, tags: safeTags};
  const p = raw as Partial<AccountProgress>;

  const rawUnlocked = Array.isArray(p.unlockedAvatarIds)
    ? p.unlockedAvatarIds.filter((x): x is string => typeof x === 'string').slice(0, 32)
    : existing.unlockedAvatarIds;
  const filteredUnlocked = rawUnlocked.filter(
    (id) => role === 'owner' || !OWNER_AVATAR_SET.has(id)
  );
  if (role === 'owner') {
    for (const ownerAvatarId of OWNER_AVATAR_IDS) {
      if (!filteredUnlocked.includes(ownerAvatarId)) {
        filteredUnlocked.push(ownerAvatarId);
      }
    }
  }

  const candidateEquipped =
    typeof p.equippedAvatarId === 'string' && p.equippedAvatarId.length <= 64
      ? p.equippedAvatarId
      : existing.equippedAvatarId;
  const safeEquipped =
    role !== 'owner' && OWNER_AVATAR_SET.has(candidateEquipped)
      ? 'rookie-striker'
      : candidateEquipped;

  const existingPasses = Array.isArray(existing.ownedPasses)
    ? existing.ownedPasses.filter((id) => id in GAME_PASS_PRICES)
    : [];
  const nextOwnedPasses =
    allowInitialPasses && Array.isArray(p.ownedPasses)
      ? Array.from(
          new Set(
            p.ownedPasses.filter(
              (x): x is string => typeof x === 'string' && x in GAME_PASS_PRICES
            )
          )
        )
      : existingPasses;

  return {
    bio: typeof p.bio === 'string' ? p.bio.slice(0, 240) : existing.bio,
    superbs:
      typeof p.superbs === 'number' && Number.isFinite(p.superbs) && p.superbs >= 0
        ? Math.min(10_000_000, Math.floor(p.superbs))
        : existing.superbs,
    equippedAvatarId: safeEquipped,
    unlockedAvatarIds: filteredUnlocked,
    ownedPasses: nextOwnedPasses,
    tags: safeTags,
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
    themeId:
      typeof p.themeId === 'string' && VALID_THEME_IDS.has(p.themeId)
        ? p.themeId
        : existing.themeId && VALID_THEME_IDS.has(existing.themeId)
        ? existing.themeId
        : 'midnight-blue',
  };
}

interface AuthedRequest extends Request {
  accountId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const bearerToken = header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : null;
  const cookieToken = getCookie(req, SESSION_COOKIE_NAME);
  const token = bearerToken || cookieToken;

  if (!token) {
    res.status(401).json({error: 'Authentication required.'});
    return;
  }

  // Enforce Origin / X-Requested-With verification on cookie-authenticated mutations
  if (!bearerToken && cookieToken && !isSameOriginMutation(req)) {
    res.status(403).json({error: 'Cross-origin request blocked.'});
    return;
  }

  const verified = verifyToken(token);
  if (!verified) {
    if (cookieToken) clearSessionCookie(req, res);
    res.status(401).json({error: 'Session expired or invalid. Please log in again.'});
    return;
  }
  req.accountId = verified.sub;
  next();
}

function requireOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  const store = readStore();
  const acc = store.accounts.find((a) => a.id === req.accountId);
  if (!acc || getEffectiveRole(acc) !== 'owner') {
    res.status(403).json({error: 'Owner authorization required.'});
    return;
  }
  next();
}

interface ChatMessageRecord {
  id: string;
  roomId: string;
  kind: 'chat' | 'system' | 'announcement';
  senderId: string | null;
  senderName: string;
  senderRole: 'owner' | 'player';
  avatarId: string;
  ownedPasses: string[];
  senderTags: string[];
  text: string;
  createdAt: string;
}

interface ConnectedChatClient {
  ws: WebSocket;
  clientId: string;
  accountId: string | null;
  username: string;
  role: 'owner' | 'player';
  avatarId: string;
  ownedPasses: string[];
  tags: string[];
  roomId: string | null;
  inVoice: boolean;
  voiceMuted: boolean;
}

function safeAdminPlayerSummary(acc: AccountRecord) {
  const role = getEffectiveRole(acc);
  const ownedPasses = Array.isArray(acc.progress.ownedPasses)
    ? acc.progress.ownedPasses.filter((id) => id in GAME_PASS_PRICES)
    : [];
  const unlockedAvatars = Array.isArray(acc.progress.unlockedAvatarIds)
    ? acc.progress.unlockedAvatarIds.filter((id) => role === 'owner' || !OWNER_AVATAR_SET.has(id))
    : ['rookie-striker'];
  if (role === 'owner') {
    for (const ownerAvatarId of OWNER_AVATAR_IDS) {
      if (!unlockedAvatars.includes(ownerAvatarId)) unlockedAvatars.push(ownerAvatarId);
    }
  }
  return {
    id: acc.id,
    username: acc.username,
    role,
    superbs: acc.progress.superbs,
    equippedAvatarId:
      role !== 'owner' && OWNER_AVATAR_SET.has(acc.progress.equippedAvatarId)
        ? 'rookie-striker'
        : acc.progress.equippedAvatarId,
    unlockedAvatarIds: unlockedAvatars,
    ownedPasses,
    tags: getEffectiveTags(acc),
    shootoutCash: acc.progress.shootoutCash,
    shootoutOwnedWeapons: Array.isArray(acc.progress.shootoutOwnedWeapons)
      ? acc.progress.shootoutOwnedWeapons
      : ['pistol'],
    shootoutEquippedWeapon: acc.progress.shootoutEquippedWeapon || 'pistol',
    createdGamesCount: acc.progress.createdGames.length,
    friendsCount: acc.progress.friends.length,
    createdAt: acc.createdAt,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });
  app.use(express.json({limit: '512kb'}));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      status: 'healthy',
      service: 'SuperStudios',
      uptimeSec: Math.floor(process.uptime()),
    });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({noServer: true});
  const chatClients = new Set<ConnectedChatClient>();
  const roomHistories = new Map<string, ChatMessageRecord[]>();

  const sendWsJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastPresence = (roomId: string) => {
    const usersInRoom: Array<{
      clientId: string;
      username: string;
      role: 'owner' | 'player';
      avatarId: string;
      ownedPasses: string[];
      tags: string[];
    }> = [];
    const seenKeys = new Set<string>();
    for (const c of chatClients) {
      if (c.roomId !== roomId) continue;
      const dedupeKey = c.accountId || c.clientId;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      usersInRoom.push({
        clientId: c.clientId,
        username: c.username,
        role: c.role,
        avatarId: c.avatarId,
        ownedPasses: c.ownedPasses,
        tags: c.tags,
      });
    }
    const packet = {
      type: 'chat:presence',
      roomId,
      onlineCount: usersInRoom.length,
      users: usersInRoom,
    };
    for (const c of chatClients) {
      if (c.roomId === roomId) {
        sendWsJson(c.ws, packet);
      }
    }
  };

  const appendAndBroadcastMessage = (msg: ChatMessageRecord) => {
    const list = roomHistories.get(msg.roomId) ?? [];
    list.push(msg);
    if (list.length > 60) {
      list.splice(0, list.length - 60);
    }
    roomHistories.set(msg.roomId, list);
    for (const c of chatClients) {
      if (c.roomId === msg.roomId) {
        sendWsJson(c.ws, {type: 'chat:message', message: msg});
      }
    }
  };

  const broadcastGlobalAnnouncement = (author: AccountRecord, text: string) => {
    const cleanText = text.trim().slice(0, 280);
    if (!cleanText) return;
    const activeRooms = new Set<string>(roomHistories.keys());
    for (const c of chatClients) {
      if (c.roomId) activeRooms.add(c.roomId);
    }
    const createdAt = new Date().toISOString();
    const authorPasses = Array.isArray(author.progress.ownedPasses)
      ? author.progress.ownedPasses.filter((id) => id in GAME_PASS_PRICES)
      : [];
    const authorTags = getEffectiveTags(author);
    const msgId = `ann_${crypto.randomBytes(6).toString('hex')}`;

    for (const rId of activeRooms) {
      const msg: ChatMessageRecord = {
        id: msgId,
        roomId: rId,
        kind: 'announcement',
        senderId: author.id,
        senderName: author.username,
        senderRole: 'owner',
        avatarId: author.progress.equippedAvatarId,
        ownedPasses: authorPasses,
        senderTags: authorTags,
        text: cleanText,
        createdAt,
      };
      const list = roomHistories.get(rId) ?? [];
      list.push(msg);
      if (list.length > 60) list.splice(0, list.length - 60);
      roomHistories.set(rId, list);
    }

    const baseMessage: ChatMessageRecord = {
      id: msgId,
      roomId: 'global',
      kind: 'announcement',
      senderId: author.id,
      senderName: author.username,
      senderRole: 'owner',
      avatarId: author.progress.equippedAvatarId,
      ownedPasses: authorPasses,
      senderTags: authorTags,
      text: cleanText,
      createdAt,
    };

    for (const c of chatClients) {
      if (!c.roomId) continue;
      sendWsJson(c.ws, {
        type: 'chat:message',
        message: {...baseMessage, roomId: c.roomId},
      });
    }
  };

  const clearAllChats = () => {
    roomHistories.clear();
    for (const c of chatClients) {
      if (c.roomId) {
        sendWsJson(c.ws, {type: 'chat:cleared', roomId: c.roomId});
      }
    }
  };

  const pushAccountUpdated = (account: AccountRecord) => {
    const sanitized = sanitizeAccountResponse(account);
    const roomsToRefresh = new Set<string>();
    for (const c of chatClients) {
      if (c.accountId === account.id) {
        c.username = sanitized.username;
        c.role = sanitized.role;
        c.avatarId = sanitized.progress.equippedAvatarId;
        c.ownedPasses = sanitized.progress.ownedPasses;
        c.tags = sanitized.progress.tags;
        if (c.roomId) roomsToRefresh.add(c.roomId);
        sendWsJson(c.ws, {type: 'account:updated', account: sanitized});
      }
    }
    for (const rId of roomsToRefresh) {
      broadcastPresence(rId);
    }
  };

  const refreshClientIdentity = (client: ConnectedChatClient) => {
    if (!client.accountId) return;
    const store = readStore();
    const acc = store.accounts.find((a) => a.id === client.accountId);
    if (!acc) return;
    const effectiveRole = getEffectiveRole(acc);
    client.username = acc.username;
    client.role = effectiveRole;
    client.avatarId =
      effectiveRole !== 'owner' && OWNER_AVATAR_SET.has(acc.progress.equippedAvatarId)
        ? 'rookie-striker'
        : acc.progress.equippedAvatarId;
    client.ownedPasses = Array.isArray(acc.progress.ownedPasses)
      ? acc.progress.ownedPasses.filter((id) => id in GAME_PASS_PRICES)
      : [];
    client.tags = getEffectiveTags(acc);
  };

  const broadcastVoicePeers = (roomId: string) => {
    const voicePeers: Array<{
      clientId: string;
      username: string;
      role: 'owner' | 'player';
      avatarId: string;
      tags: string[];
      muted: boolean;
    }> = [];
    for (const c of chatClients) {
      if (c.roomId !== roomId || !c.inVoice) continue;
      voicePeers.push({
        clientId: c.clientId,
        username: c.username,
        role: c.role,
        avatarId: c.avatarId,
        tags: c.tags,
        muted: c.voiceMuted,
      });
    }
    const packet = {
      type: 'voice:peers',
      roomId,
      peers: voicePeers,
    };
    for (const c of chatClients) {
      if (c.roomId === roomId) {
        sendWsJson(c.ws, packet);
      }
    }
  };

  const leaveVoiceInRoom = (client: ConnectedChatClient) => {
    if (!client.inVoice || !client.roomId) {
      client.inVoice = false;
      client.voiceMuted = false;
      return;
    }
    const roomId = client.roomId;
    client.inVoice = false;
    client.voiceMuted = false;
    for (const c of chatClients) {
      if (c.roomId === roomId && c.clientId !== client.clientId && c.inVoice) {
        sendWsJson(c.ws, {
          type: 'voice:peer-left',
          roomId,
          clientId: client.clientId,
        });
      }
    }
    broadcastVoicePeers(roomId);
  };

  wss.on('connection', (ws: WebSocket, _req: http.IncomingMessage, authAccountId: string | null) => {
    const client: ConnectedChatClient = {
      ws,
      clientId: `ws_${crypto.randomBytes(6).toString('hex')}`,
      accountId: authAccountId,
      username: 'GuestPlayer',
      role: 'player',
      avatarId: 'rookie-striker',
      ownedPasses: [],
      tags: [],
      roomId: null,
      inVoice: false,
      voiceMuted: false,
    };
    refreshClientIdentity(client);
    chatClients.add(client);
    sendWsJson(ws, {type: 'chat:welcome', clientId: client.clientId});

    ws.on('message', (raw: RawData) => {
      let data: Record<string, unknown>;
      try {
        data = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      if (data.type === 'chat:auth') {
        const token = typeof data.token === 'string' ? data.token.trim() : '';
        const verified = token ? verifyToken(token) : null;
        if (verified) {
          client.accountId = verified.sub;
          refreshClientIdentity(client);
          if (client.roomId) {
            broadcastPresence(client.roomId);
            if (client.inVoice) broadcastVoicePeers(client.roomId);
          }
        }
        return;
      }

      if (data.type === 'chat:join') {
        const nextRoom =
          typeof data.roomId === 'string' && data.roomId.trim().length > 0
            ? data.roomId.trim().slice(0, 64)
            : 'lobby';
        const prevRoom = client.roomId;
        if (prevRoom && prevRoom !== nextRoom && client.inVoice) {
          leaveVoiceInRoom(client);
        }

        if (client.accountId) {
          refreshClientIdentity(client);
        } else {
          const guestRaw = typeof data.guestName === 'string' ? data.guestName.trim() : '';
          const cleanGuest = guestRaw.replace(/[^a-zA-Z0-9_ .-]/g, '').slice(0, 20);
          client.username = cleanGuest.length >= 2 ? cleanGuest : 'GuestPlayer';
          client.role = 'player';
          client.avatarId = 'rookie-striker';
          client.ownedPasses = [];
          client.tags = [];
        }

        client.roomId = nextRoom;
        if (prevRoom && prevRoom !== nextRoom) {
          broadcastPresence(prevRoom);
        }
        sendWsJson(ws, {
          type: 'chat:history',
          roomId: nextRoom,
          messages: roomHistories.get(nextRoom) ?? [],
        });
        broadcastPresence(nextRoom);
        broadcastVoicePeers(nextRoom);
        return;
      }

      if (data.type === 'voice:join') {
        if (!client.roomId) return;
        if (client.accountId) refreshClientIdentity(client);
        client.inVoice = true;
        client.voiceMuted = Boolean(data.muted);
        broadcastVoicePeers(client.roomId);
        for (const c of chatClients) {
          if (c.roomId === client.roomId && c.clientId !== client.clientId && c.inVoice) {
            sendWsJson(c.ws, {
              type: 'voice:peer-joined',
              roomId: client.roomId,
              clientId: client.clientId,
            });
          }
        }
        return;
      }

      if (data.type === 'voice:leave') {
        leaveVoiceInRoom(client);
        return;
      }

      if (data.type === 'voice:mute') {
        if (!client.roomId || !client.inVoice) return;
        client.voiceMuted = Boolean(data.muted);
        broadcastVoicePeers(client.roomId);
        return;
      }

      if (data.type === 'voice:signal') {
        if (!client.roomId || !client.inVoice) return;
        const targetClientId =
          typeof data.targetClientId === 'string' ? data.targetClientId.trim() : '';
        if (!targetClientId || !data.signal || typeof data.signal !== 'object') return;
        for (const c of chatClients) {
          if (c.clientId === targetClientId && c.roomId === client.roomId && c.inVoice) {
            sendWsJson(c.ws, {
              type: 'voice:signal',
              roomId: client.roomId,
              fromClientId: client.clientId,
              signal: data.signal,
            });
            break;
          }
        }
        return;
      }

      if (data.type === 'chat:send') {
        if (!client.roomId) return;
        const text = typeof data.text === 'string' ? data.text.trim().slice(0, 280) : '';
        if (!text) return;

        if (client.accountId) {
          refreshClientIdentity(client);
        }

        // Allow owner /announce shortcut right inside game chat
        if (client.role === 'owner' && client.accountId && text.startsWith('/announce ')) {
          const announcementBody = text.slice('/announce '.length).trim();
          if (announcementBody) {
            const store = readStore();
            const ownerAcc = store.accounts.find((a) => a.id === client.accountId);
            if (ownerAcc && getEffectiveRole(ownerAcc) === 'owner') {
              broadcastGlobalAnnouncement(ownerAcc, announcementBody);
              return;
            }
          }
        }

        const msg: ChatMessageRecord = {
          id: `msg_${crypto.randomBytes(6).toString('hex')}`,
          roomId: client.roomId,
          kind: 'chat',
          senderId: client.accountId,
          senderName: client.username,
          senderRole: client.role,
          avatarId: client.avatarId,
          ownedPasses: client.ownedPasses,
          senderTags: client.tags,
          text,
          createdAt: new Date().toISOString(),
        };
        appendAndBroadcastMessage(msg);
      }
    });

    ws.on('close', () => {
      const leftRoom = client.roomId;
      if (client.inVoice) {
        leaveVoiceInRoom(client);
      }
      chatClients.delete(client);
      if (leftRoom) {
        broadcastPresence(leftRoom);
      }
    });
  });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      return;
    }
    if (pathname !== '/ws/chat') {
      // Do not intercept Vite's internal WebSocket upgrades
      return;
    }

    const token = getCookieFromHeader(req.headers.cookie, SESSION_COOKIE_NAME);
    const verified = token ? verifyToken(token) : null;
    const authAccountId = verified ? verified.sub : null;

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req, authAccountId);
    });
  });

  // Public status without leaking owner email or secrets
  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const store = readStore();
    const ownerClaimed = store.accounts.some((a) => a.emailLower === OWNER_EMAIL);
    const mailStatus = getMailProviderStatus();
    res.json({
      ownerClaimed,
      totalAccounts: store.accounts.length,
      emailResetConfigured: mailStatus.configured,
      mailProvider: mailStatus.provider,
      hasCustomFrom: mailStatus.hasCustomFrom,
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
    if (rawEmail && !isValidEmail(rawEmail)) {
      res.status(400).json({error: 'Please enter a valid email address.'});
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
      progress: sanitizeProgress(body.initialProgress, {...DEFAULT_PROGRESS}, assignedRole, true),
    };

    store.accounts.push(newAccount);
    writeStore(store);

    const token = signToken(newAccount.id);
    setSessionCookie(req, res, token);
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
    if (store.accounts.length === 0) {
      res.status(401).json({
        error:
          'No accounts are saved on this server yet. Click Create Account to register your account.',
        noAccountsYet: true,
      });
      return;
    }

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
    setSessionCookie(req, res, token);
    res.json({
      token,
      account: sanitizeAccountResponse(account),
    });
  });

  // Explicit logout route (only clears session cookie when user presses Log Out)
  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Cross-origin request blocked.'});
      return;
    }
    clearSessionCookie(req, res);
    res.json({ok: true});
  });

  // Send a secure expiring reset link + 6-digit code to the account's registered email address
  app.post('/api/auth/forgot-password', async (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Cross-origin request blocked.'});
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`forgot:${clientIp}`, 8, 15 * 60 * 1000)) {
      res.status(429).json({error: 'Too many reset requests. Please wait a few minutes and try again.'});
      return;
    }

    const body = req.body as {identifier?: string};
    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    if (!identifier) {
      res.status(400).json({error: 'Enter your account email or username.'});
      return;
    }

    if (!isEmailResetConfigured()) {
      res.status(503).json({
        error:
          'Password reset email delivery is not configured on this server yet. Set RESEND_API_KEY + EMAIL_FROM (or GMAIL_USER + GMAIL_APP_PASSWORD, or SMTP_*) in your server environment variables.',
        emailResetConfigured: false,
      });
      return;
    }

    const genericSuccess = {
      ok: true,
      message:
        'If an account matching that email or username has a recovery email on file, a password reset link and 6-digit code have been sent (valid for 15 minutes).',
    };

    const store = readStore();
    const idx = store.accounts.findIndex(
      (a) => a.usernameLower === identifier || (a.emailLower && a.emailLower === identifier)
    );
    if (idx === -1) {
      res.json(genericSuccess);
      return;
    }

    const account = store.accounts[idx];
    if (!account.emailLower || !isValidEmail(account.emailLower)) {
      res.json(genericSuccess);
      return;
    }

    const now = Date.now();
    if (account.passwordResetLastSentAt && now - account.passwordResetLastSentAt < 60_000) {
      res.json(genericSuccess);
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const code = crypto.randomInt(100000, 1000000).toString();
    account.passwordResetTokenHash = hashResetLinkToken(rawToken);
    account.passwordResetHash = hashResetCode(account.id, code);
    account.passwordResetExpiresAt = now + RESET_EXPIRATION_MS;
    account.passwordResetAttempts = 0;
    account.passwordResetLastSentAt = now;
    store.accounts[idx] = account;
    writeStore(store);

    const resetUrl = `${resolvePublicAppUrl(req)}/?reset_token=${encodeURIComponent(rawToken)}`;

    try {
      await sendPasswordResetEmail(account.emailLower, account.username, code, resetUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('Failed to send password reset email:', msg);
      delete account.passwordResetTokenHash;
      delete account.passwordResetHash;
      delete account.passwordResetExpiresAt;
      delete account.passwordResetAttempts;
      store.accounts[idx] = account;
      writeStore(store);
      const isResendDomainIssue =
        msg.toLowerCase().includes('testing emails') ||
        msg.toLowerCase().includes('verify a domain');
      res.status(502).json({
        error: isResendDomainIssue
          ? 'Resend rejected the sender address: verify a sending domain in Resend and set EMAIL_FROM, or test with your Resend account email.'
          : 'Failed to send reset email. Please check the server mail credentials and try again.',
      });
      return;
    }

    res.json(genericSuccess);
  });

  // Check whether an emailed password reset link token is currently valid (never reveals PII)
  app.post('/api/auth/verify-reset-token', (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Cross-origin request blocked.'});
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`verify-reset:${clientIp}`, 20, 15 * 60 * 1000)) {
      res.status(429).json({valid: false, error: 'Too many verification attempts. Please wait a few minutes.'});
      return;
    }

    const body = req.body as {token?: string};
    const token = typeof body.token === 'string' ? body.token.trim() : '';
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      res.status(400).json({valid: false, error: 'This password reset link is invalid or has expired.'});
      return;
    }

    const expectedBuf = Buffer.from(hashResetLinkToken(token), 'hex');
    const store = readStore();
    const now = Date.now();
    const matchedAccount = store.accounts.find((a) => {
      if (!a.passwordResetTokenHash || !a.passwordResetExpiresAt || a.passwordResetExpiresAt <= now) {
        return false;
      }
      if ((a.passwordResetAttempts ?? 0) >= 5) return false;
      const storedBuf = Buffer.from(a.passwordResetTokenHash, 'hex');
      return storedBuf.length === expectedBuf.length && crypto.timingSafeEqual(storedBuf, expectedBuf);
    });

    if (!matchedAccount) {
      res.status(400).json({valid: false, error: 'This password reset link is invalid or has expired.'});
      return;
    }

    res.json({valid: true});
  });

  // Verify either a secure expiring reset link token OR the 6-digit emailed reset code and set a new password
  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Cross-origin request blocked.'});
      return;
    }

    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`reset:${clientIp}`, 12, 15 * 60 * 1000)) {
      res.status(429).json({error: 'Too many reset attempts. Please wait a few minutes and try again.'});
      return;
    }

    const body = req.body as {
      token?: string;
      identifier?: string;
      code?: string;
      newPassword?: string;
    };
    const rawToken = typeof body.token === 'string' ? body.token.trim() : '';
    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim().toLowerCase() : '';
    const code = typeof body.code === 'string' ? body.code.trim() : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({error: 'New password must be between 6 and 100 characters.'});
      return;
    }

    const store = readStore();
    const now = Date.now();
    let idx = -1;

    if (rawToken) {
      if (!/^[a-f0-9]{64}$/i.test(rawToken)) {
        res.status(400).json({error: 'Invalid or expired password reset link.'});
        return;
      }
      const actualBuf = Buffer.from(hashResetLinkToken(rawToken), 'hex');
      idx = store.accounts.findIndex((a) => {
        if (!a.passwordResetTokenHash || !a.passwordResetExpiresAt || a.passwordResetExpiresAt <= now) {
          return false;
        }
        if ((a.passwordResetAttempts ?? 0) >= 5) return false;
        const expectedBuf = Buffer.from(a.passwordResetTokenHash, 'hex');
        return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
      });

      if (idx === -1) {
        res.status(400).json({error: 'Invalid or expired password reset link.'});
        return;
      }
    } else {
      if (!identifier || !/^\d{6}$/.test(code)) {
        res.status(400).json({error: 'Enter your username/email and the 6-digit code from your email.'});
        return;
      }

      idx = store.accounts.findIndex(
        (a) => a.usernameLower === identifier || (a.emailLower && a.emailLower === identifier)
      );
      if (idx === -1) {
        res.status(400).json({error: 'Invalid or expired reset code.'});
        return;
      }

      const candidate = store.accounts[idx];
      if (
        !candidate.passwordResetHash ||
        !candidate.passwordResetExpiresAt ||
        candidate.passwordResetExpiresAt <= now ||
        (candidate.passwordResetAttempts ?? 0) >= 5
      ) {
        res.status(400).json({error: 'Invalid or expired reset code.'});
        return;
      }

      const expectedBuf = Buffer.from(candidate.passwordResetHash, 'hex');
      const actualBuf = Buffer.from(hashResetCode(candidate.id, code), 'hex');
      const matched =
        expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

      if (!matched) {
        const nextAttempts = (candidate.passwordResetAttempts ?? 0) + 1;
        candidate.passwordResetAttempts = nextAttempts;
        if (nextAttempts >= 5) {
          delete candidate.passwordResetTokenHash;
          delete candidate.passwordResetHash;
          delete candidate.passwordResetExpiresAt;
        }
        store.accounts[idx] = candidate;
        writeStore(store);
        res.status(400).json({error: 'Invalid or expired reset code.'});
        return;
      }
    }

    const account = store.accounts[idx];
    const nextSalt = crypto.randomBytes(16).toString('hex');
    account.salt = nextSalt;
    account.passwordHash = hashPassword(newPassword, nextSalt);
    delete account.passwordResetTokenHash;
    delete account.passwordResetHash;
    delete account.passwordResetExpiresAt;
    delete account.passwordResetAttempts;
    delete account.passwordResetLastSentAt;
    account.role = getEffectiveRole(account);
    store.accounts[idx] = account;
    writeStore(store);

    const token = signToken(account.id);
    setSessionCookie(req, res, token);
    res.json({
      ok: true,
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
    const token = signToken(account.id);
    res.json({token, account: sanitizeAccountResponse(account)});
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

    const effectiveRole = getEffectiveRole(account);
    if (body.progress) {
      account.progress = sanitizeProgress(body.progress, account.progress, effectiveRole);
    }

    account.role = effectiveRole;
    store.accounts[idx] = account;
    writeStore(store);
    pushAccountUpdated(account);
    res.json({account: sanitizeAccountResponse(account)});
  });

  // Change password for authenticated account
  app.post('/api/account/password', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {currentPassword?: string; newPassword?: string};
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

    if (!currentPassword || !newPassword) {
      res.status(400).json({error: 'Enter both your current password and a new password.'});
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 100) {
      res.status(400).json({error: 'New password must be between 6 and 100 characters.'});
      return;
    }

    const store = readStore();
    const idx = store.accounts.findIndex((a) => a.id === req.accountId);
    if (idx === -1) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }

    const account = store.accounts[idx];
    if (!verifyPassword(currentPassword, account.salt, account.passwordHash)) {
      res.status(401).json({error: 'Current password is incorrect.'});
      return;
    }

    const nextSalt = crypto.randomBytes(16).toString('hex');
    account.salt = nextSalt;
    account.passwordHash = hashPassword(newPassword, nextSalt);
    delete account.passwordResetTokenHash;
    delete account.passwordResetHash;
    delete account.passwordResetExpiresAt;
    delete account.passwordResetAttempts;
    delete account.passwordResetLastSentAt;
    store.accounts[idx] = account;
    writeStore(store);

    const token = signToken(account.id);
    setSessionCookie(req, res, token);
    res.json({ok: true});
  });

  // Set or update recovery email for non-owner authenticated accounts
  app.post('/api/account/email', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {email?: string};
    const nextEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!isValidEmail(nextEmail)) {
      res.status(400).json({error: 'Please enter a valid email address.'});
      return;
    }

    const store = readStore();
    const idx = store.accounts.findIndex((a) => a.id === req.accountId);
    if (idx === -1) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }

    const account = store.accounts[idx];
    if (getEffectiveRole(account) === 'owner' && nextEmail !== OWNER_EMAIL) {
      res.status(403).json({error: 'Owner account email cannot be changed.'});
      return;
    }
    if (getEffectiveRole(account) !== 'owner' && nextEmail === OWNER_EMAIL) {
      res.status(403).json({error: 'That email address is reserved.'});
      return;
    }
    if (store.accounts.some((a) => a.id !== account.id && a.emailLower === nextEmail)) {
      res.status(409).json({error: 'That email address is already linked to another account.'});
      return;
    }

    account.emailLower = nextEmail;
    store.accounts[idx] = account;
    writeStore(store);
    res.json({account: sanitizeAccountResponse(account)});
  });

  // Purchase a permanent Game Pass using Superbs (server-authoritative price & balance check)
  app.post('/api/shop/purchase-pass', requireAuth, (req: AuthedRequest, res: Response) => {
    const body = req.body as {passId?: string};
    const passId = typeof body.passId === 'string' ? body.passId.trim() : '';
    if (!(passId in GAME_PASS_PRICES)) {
      res.status(400).json({error: 'Invalid Game Pass selected.'});
      return;
    }

    const store = readStore();
    const idx = store.accounts.findIndex((a) => a.id === req.accountId);
    if (idx === -1) {
      res.status(404).json({error: 'Account not found.'});
      return;
    }

    const account = store.accounts[idx];
    const owned = Array.isArray(account.progress.ownedPasses)
      ? account.progress.ownedPasses
      : [];
    if (owned.includes(passId)) {
      res.status(409).json({error: 'You already own this permanent Game Pass.'});
      return;
    }

    const price = GAME_PASS_PRICES[passId];
    if (account.progress.superbs < price) {
      res.status(400).json({error: `You need ${price.toLocaleString()} Superbs for this Game Pass.`});
      return;
    }

    account.progress.superbs -= price;
    account.progress.ownedPasses = [...owned, passId];
    store.accounts[idx] = account;
    writeStore(store);
    pushAccountUpdated(account);

    res.json({account: sanitizeAccountResponse(account)});
  });

  // Public community created games feed
  app.get('/api/games/community', (_req: Request, res: Response) => {
    const store = readStore();
    const communityGames: StoredGame[] = [];
    for (const acc of store.accounts) {
      const creatorRole = getEffectiveRole(acc);
      const creatorTags = getEffectiveTags(acc);
      for (const g of acc.progress.createdGames) {
        communityGames.push({
          ...g,
          creatorName: acc.username,
          creatorRole,
          creatorTags,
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
        ownedPasses: Array.isArray(a.progress.ownedPasses) ? a.progress.ownedPasses : [],
        tags: getEffectiveTags(a),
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
        ownedPasses: Array.isArray(acc.progress.ownedPasses) ? acc.progress.ownedPasses : [],
        tags: getEffectiveTags(acc),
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

  const resolveOptionalReporter = (req: Request): {id: string | null; username: string} => {
    const header = req.headers.authorization;
    const bearerToken =
      header && header.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : null;
    const cookieToken = getCookie(req, SESSION_COOKIE_NAME);
    const token = bearerToken || cookieToken;
    if (token) {
      const verified = verifyToken(token);
      if (verified) {
        const store = readStore();
        const acc = store.accounts.find((a) => a.id === verified.sub);
        if (acc) return {id: acc.id, username: acc.username};
      }
    }
    return {id: null, username: 'GuestPlayer'};
  };

  const VALID_PLAYER_REPORT_REASONS = new Set([
    'Harassment or Abusive Chat',
    'Cheating or Exploiting',
    'Scamming or Spam',
    'Inappropriate Username or Content',
    'Impersonation',
    'Other',
  ]);

  const VALID_BUG_CATEGORIES = new Set([
    'Search Bar / Navigation',
    'Game Gameplay',
    'Voice Chat / Audio',
    'Text Chat',
    'Themes / Settings',
    'Account / Login',
    'Other',
  ]);

  // Report a player (stores safely on server for Owner review)
  app.post('/api/reports/player', (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Cross-origin request blocked.'});
      return;
    }
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`report-player:${clientIp}`, 12, 15 * 60 * 1000)) {
      res.status(429).json({error: 'Too many reports submitted recently. Please wait a few minutes.'});
      return;
    }

    const body = req.body as {
      targetUsername?: string;
      targetUserId?: string | null;
      reason?: string;
      details?: string;
      roomId?: string | null;
    };
    const targetUsername =
      typeof body.targetUsername === 'string' ? body.targetUsername.trim().slice(0, 32) : '';
    const targetUserId =
      typeof body.targetUserId === 'string' && body.targetUserId.trim()
        ? body.targetUserId.trim().slice(0, 64)
        : null;
    const reason =
      typeof body.reason === 'string' && VALID_PLAYER_REPORT_REASONS.has(body.reason.trim())
        ? body.reason.trim()
        : '';
    const details = typeof body.details === 'string' ? body.details.trim().slice(0, 600) : '';
    const roomId =
      typeof body.roomId === 'string' && body.roomId.trim()
        ? body.roomId.trim().slice(0, 64)
        : null;

    if (targetUsername.length < 2) {
      res.status(400).json({error: 'Enter the username of the player you are reporting.'});
      return;
    }
    if (!reason) {
      res.status(400).json({error: 'Please select a report reason.'});
      return;
    }
    if (details.length < 5) {
      res.status(400).json({error: 'Please describe what happened (at least 5 characters).'});
      return;
    }

    const reporter = resolveOptionalReporter(req);
    const reportsStore = readReportsStore();
    const record: PlayerReportRecord = {
      id: `rep_p_${crypto.randomBytes(6).toString('hex')}`,
      type: 'player',
      targetUsername,
      targetUserId,
      reason,
      details,
      roomId,
      reporterId: reporter.id,
      reporterUsername: reporter.username,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    reportsStore.playerReports.unshift(record);
    reportsStore.playerReports = reportsStore.playerReports.slice(0, 250);
    writeReportsStore(reportsStore);

    res.status(201).json({ok: true, reportId: record.id});
  });

  // Report a bug from Home page or anywhere on SuperStudios
  app.post('/api/reports/bug', (req: Request, res: Response) => {
    if (!isSameOriginMutation(req)) {
      res.status(403).json({error: 'Cross-origin request blocked.'});
      return;
    }
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(`report-bug:${clientIp}`, 12, 15 * 60 * 1000)) {
      res.status(429).json({error: 'Too many bug reports submitted recently. Please wait a few minutes.'});
      return;
    }

    const body = req.body as {
      category?: string;
      title?: string;
      description?: string;
      pageContext?: string | null;
    };
    const category =
      typeof body.category === 'string' && VALID_BUG_CATEGORIES.has(body.category.trim())
        ? body.category.trim()
        : '';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 100) : '';
    const description =
      typeof body.description === 'string' ? body.description.trim().slice(0, 1200) : '';
    const pageContext =
      typeof body.pageContext === 'string' && body.pageContext.trim()
        ? body.pageContext.trim().slice(0, 80)
        : 'Home Page';

    if (!category) {
      res.status(400).json({error: 'Please select a bug category.'});
      return;
    }
    if (title.length < 3) {
      res.status(400).json({error: 'Please enter a short bug summary (at least 3 characters).'});
      return;
    }
    if (description.length < 8) {
      res.status(400).json({error: 'Please describe the bug and how to reproduce it.'});
      return;
    }

    const reporter = resolveOptionalReporter(req);
    const reportsStore = readReportsStore();
    const record: BugReportRecord = {
      id: `rep_b_${crypto.randomBytes(6).toString('hex')}`,
      type: 'bug',
      category,
      title,
      description,
      pageContext,
      reporterId: reporter.id,
      reporterUsername: reporter.username,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    reportsStore.bugReports.unshift(record);
    reportsStore.bugReports = reportsStore.bugReports.slice(0, 250);
    writeReportsStore(reportsStore);

    res.status(201).json({ok: true, reportId: record.id});
  });

  // Owner-only: view player and bug reports
  app.get('/api/admin/reports', requireAuth, requireOwner, (_req: AuthedRequest, res: Response) => {
    const reportsStore = readReportsStore();
    res.json({
      playerReports: reportsStore.playerReports,
      bugReports: reportsStore.bugReports,
    });
  });

  // Owner-only: update a report status
  app.patch(
    '/api/admin/reports/:reportId',
    requireAuth,
    requireOwner,
    (req: AuthedRequest, res: Response) => {
      const reportId = typeof req.params.reportId === 'string' ? req.params.reportId.trim() : '';
      const statusRaw = (req.body as {status?: string})?.status;
      const nextStatus =
        statusRaw === 'open' || statusRaw === 'reviewed' || statusRaw === 'resolved'
          ? statusRaw
          : null;
      if (!reportId || !nextStatus) {
        res.status(400).json({error: 'Valid report ID and status are required.'});
        return;
      }
      const reportsStore = readReportsStore();
      let updated = false;
      for (const r of reportsStore.playerReports) {
        if (r.id === reportId) {
          r.status = nextStatus;
          updated = true;
        }
      }
      for (const r of reportsStore.bugReports) {
        if (r.id === reportId) {
          r.status = nextStatus;
          updated = true;
        }
      }
      if (!updated) {
        res.status(404).json({error: 'Report not found.'});
        return;
      }
      writeReportsStore(reportsStore);
      res.json({
        playerReports: reportsStore.playerReports,
        bugReports: reportsStore.bugReports,
      });
    }
  );

  // Owner-only: delete a report
  app.delete(
    '/api/admin/reports/:reportId',
    requireAuth,
    requireOwner,
    (req: AuthedRequest, res: Response) => {
      const reportId = typeof req.params.reportId === 'string' ? req.params.reportId.trim() : '';
      const reportsStore = readReportsStore();
      const before = reportsStore.playerReports.length + reportsStore.bugReports.length;
      reportsStore.playerReports = reportsStore.playerReports.filter((r) => r.id !== reportId);
      reportsStore.bugReports = reportsStore.bugReports.filter((r) => r.id !== reportId);
      const after = reportsStore.playerReports.length + reportsStore.bugReports.length;
      if (before === after) {
        res.status(404).json({error: 'Report not found.'});
        return;
      }
      writeReportsStore(reportsStore);
      res.json({
        playerReports: reportsStore.playerReports,
        bugReports: reportsStore.bugReports,
      });
    }
  );

  // Owner-only: list all registered players and their inventories safely
  app.get('/api/admin/players', requireAuth, requireOwner, (_req: AuthedRequest, res: Response) => {
    const store = readStore();
    const players = store.accounts.map((acc) => safeAdminPlayerSummary(acc));
    res.json({players});
  });

  // Owner-only: execute admin grant or command (structured payload or slash command)
  app.post('/api/admin/command', requireAuth, requireOwner, (req: AuthedRequest, res: Response) => {
    const body = req.body as {
      action?: string;
      target?: string;
      amount?: number;
      passId?: string;
      avatarId?: string;
      weaponId?: string;
      tagId?: string;
      message?: string;
      commandLine?: string;
    };

    const store = readStore();
    const ownerAcc = store.accounts.find((a) => a.id === req.accountId);
    if (!ownerAcc || getEffectiveRole(ownerAcc) !== 'owner') {
      res.status(403).json({error: 'Owner authorization required.'});
      return;
    }

    let action = typeof body.action === 'string' ? body.action.trim() : '';
    let target = typeof body.target === 'string' ? body.target.trim() : '';
    let amount = typeof body.amount === 'number' && Number.isFinite(body.amount) ? Math.floor(body.amount) : 0;
    let passId = typeof body.passId === 'string' ? body.passId.trim().toLowerCase() : '';
    let avatarId = typeof body.avatarId === 'string' ? body.avatarId.trim().toLowerCase() : '';
    let weaponId = typeof body.weaponId === 'string' ? body.weaponId.trim().toLowerCase() : '';
    let tagId = typeof body.tagId === 'string' ? body.tagId.trim() : '';
    let message = typeof body.message === 'string' ? body.message.trim() : '';

    // Parse slash command line if provided
    if (typeof body.commandLine === 'string' && body.commandLine.trim().length > 0) {
      const rawLine = body.commandLine.trim();
      const tokens: string[] = [];
      const tokenRegex = /"([^"]+)"|(\S+)/g;
      let match: RegExpExecArray | null = tokenRegex.exec(rawLine);
      while (match) {
        tokens.push(match[1] ?? match[2]);
        match = tokenRegex.exec(rawLine);
      }
      const cmd = (tokens[0] || '').toLowerCase();

      if (cmd === '/announce' || cmd === 'announce') {
        action = 'announce';
        message = tokens.slice(1).join(' ').trim();
      } else if (cmd === '/clearchat' || cmd === 'clearchat') {
        action = 'clear_chat';
      } else if (cmd === '/set' || cmd === 'set') {
        const sub = (tokens[1] || '').toLowerCase();
        target = tokens[2] || '';
        const parsedNum = Number(tokens[3]);
        if (sub === 'superbs' && target && Number.isFinite(parsedNum)) {
          action = 'set_superbs';
          amount = Math.floor(parsedNum);
        } else {
          res.status(400).json({error: 'Usage: /set superbs <player|@all> <amount>'});
          return;
        }
      } else if (cmd === '/remove' || cmd === 'remove') {
        const sub = (tokens[1] || '').toLowerCase();
        target = tokens[2] || '';
        if (sub === 'tag') {
          action = 'remove_tag';
          tagId = tokens.slice(3).join(' ').trim();
        } else {
          res.status(400).json({error: 'Usage: /remove tag <player|@all> <tag|all>'});
          return;
        }
      } else if (cmd === '/give' || cmd === 'give') {
        const sub = (tokens[1] || '').toLowerCase();
        target = tokens[2] || '';
        const arg3 = (tokens[3] || '').toLowerCase();
        if (sub === 'superbs') {
          action = 'give_superbs';
          amount = Number.isFinite(Number(tokens[3])) ? Math.floor(Number(tokens[3])) : NaN;
        } else if (sub === 'cash') {
          action = 'give_cash';
          amount = Number.isFinite(Number(tokens[3])) ? Math.floor(Number(tokens[3])) : NaN;
        } else if (sub === 'pass') {
          action = 'give_pass';
          passId = arg3;
        } else if (sub === 'avatar') {
          action = 'give_avatar';
          avatarId = arg3;
        } else if (sub === 'weapon') {
          action = 'give_weapon';
          weaponId = arg3;
        } else if (sub === 'tag') {
          action = 'give_tag';
          tagId = tokens.slice(3).join(' ').trim();
        } else if (sub === 'verified') {
          action = 'give_tag';
          tagId = 'verified';
        } else if (sub === 'all' || sub === 'everything') {
          action = 'give_everything';
        } else {
          res.status(400).json({
            error:
              'Unknown /give item. Try superbs, pass, avatar, cash, weapon, tag, verified, or all.',
          });
          return;
        }
      } else {
        res.status(400).json({
          error: 'Unknown command. Use /give, /remove tag, /set superbs, /announce, or /clearchat.',
        });
        return;
      }
    }

    if (action === 'announce') {
      if (!message) {
        res.status(400).json({error: 'Announcement text cannot be empty.'});
        return;
      }
      broadcastGlobalAnnouncement(ownerAcc, message);
      res.json({
        ok: true,
        summary: `Broadcasted Owner announcement to all active game chats: "${message.slice(0, 120)}"`,
        players: store.accounts.map((a) => safeAdminPlayerSummary(a)),
      });
      return;
    }

    if (action === 'clear_chat') {
      clearAllChats();
      res.json({
        ok: true,
        summary: 'Cleared all game chat rooms.',
        players: store.accounts.map((a) => safeAdminPlayerSummary(a)),
      });
      return;
    }

    // Resolve target account(s)
    const normalizedTarget = target.toLowerCase();
    const isAllTargets =
      normalizedTarget === '@all' || normalizedTarget === 'all' || normalizedTarget === '@everyone';

    const targetAccounts = isAllTargets
      ? store.accounts
      : store.accounts.filter(
          (a) => a.id === target || a.usernameLower === normalizedTarget
        );

    if (targetAccounts.length === 0) {
      res.status(404).json({
        error: `No registered player found matching "${target || '(empty)'}".`,
      });
      return;
    }

    const passAliases: Record<string, string> = {
      vip: 'vip-pass',
      'vip-pass': 'vip-pass',
      premium: 'premium-pass',
      'premium-pass': 'premium-pass',
      super: 'super-pass',
      'super-pass': 'super-pass',
      all: 'all',
    };

    const normalizePass = (rawPass: string) => passAliases[rawPass] ?? '';

    let summary = '';

    if (action === 'give_superbs') {
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
        res.status(400).json({error: 'Enter a Superbs amount between 1 and 1,000,000.'});
        return;
      }
      for (const acc of targetAccounts) {
        acc.progress.superbs = Math.min(10_000_000, acc.progress.superbs + amount);
      }
      summary = `Gave +${amount.toLocaleString()} Superbs to ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
    } else if (action === 'set_superbs') {
      if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
        res.status(400).json({error: 'Superbs balance must be between 0 and 10,000,000.'});
        return;
      }
      for (const acc of targetAccounts) {
        acc.progress.superbs = amount;
      }
      summary = `Set Superbs balance to ${amount.toLocaleString()} for ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
    } else if (action === 'give_pass') {
      const normalizedPass = normalizePass(passId);
      if (!normalizedPass) {
        res.status(400).json({error: 'Choose vip-pass, premium-pass, super-pass, or all.'});
        return;
      }
      const passesToGrant =
        normalizedPass === 'all' ? Object.keys(GAME_PASS_PRICES) : [normalizedPass];
      for (const acc of targetAccounts) {
        const current = Array.isArray(acc.progress.ownedPasses) ? acc.progress.ownedPasses : [];
        acc.progress.ownedPasses = Array.from(new Set([...current, ...passesToGrant]));
      }
      summary = `Granted ${normalizedPass === 'all' ? 'ALL permanent Game Passes' : normalizedPass} to ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
    } else if (action === 'give_avatar') {
      const isAllAvatars = avatarId === 'all';
      const validShop = (SHOP_AVATAR_IDS as readonly string[]).includes(avatarId);
      if (!isAllAvatars && !validShop) {
        res.status(400).json({
          error: `Unknown avatar "${avatarId}". Valid avatars: ${SHOP_AVATAR_IDS.join(', ')}, or all.`,
        });
        return;
      }
      const toGrant = isAllAvatars ? [...SHOP_AVATAR_IDS] : [avatarId];
      for (const acc of targetAccounts) {
        const role = getEffectiveRole(acc);
        const current = Array.isArray(acc.progress.unlockedAvatarIds)
          ? acc.progress.unlockedAvatarIds
          : ['rookie-striker'];
        const merged = Array.from(new Set([...current, ...toGrant])).filter(
          (id) => role === 'owner' || !OWNER_AVATAR_SET.has(id)
        );
        acc.progress.unlockedAvatarIds = merged;
      }
      summary = `Unlocked ${isAllAvatars ? 'all Shop Avatars' : avatarId} for ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
    } else if (action === 'give_cash') {
      if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
        res.status(400).json({error: 'Enter Shootout cash between $1 and $1,000,000.'});
        return;
      }
      for (const acc of targetAccounts) {
        acc.progress.shootoutCash = Math.min(10_000_000, acc.progress.shootoutCash + amount);
      }
      summary = `Gave +$${amount.toLocaleString()} Shootout cash to ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
    } else if (action === 'give_weapon') {
      const isAllWeapons = weaponId === 'all';
      const validWeapon = (SHOOTOUT_WEAPON_IDS as readonly string[]).includes(weaponId);
      if (!isAllWeapons && !validWeapon) {
        res.status(400).json({
          error: `Unknown weapon "${weaponId}". Valid weapons: ${SHOOTOUT_WEAPON_IDS.join(', ')}, or all.`,
        });
        return;
      }
      const weaponsToGrant = isAllWeapons ? [...SHOOTOUT_WEAPON_IDS] : [weaponId];
      for (const acc of targetAccounts) {
        const current = Array.isArray(acc.progress.shootoutOwnedWeapons)
          ? acc.progress.shootoutOwnedWeapons
          : ['pistol'];
        acc.progress.shootoutOwnedWeapons = Array.from(new Set([...current, ...weaponsToGrant]));
      }
      summary = `Unlocked ${isAllWeapons ? 'all Shootout weapons' : weaponId} for ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
    } else if (action === 'give_tag') {
      const normalizedTag = normalizeTagInput(tagId);
      if (!normalizedTag) {
        res.status(400).json({
          error:
            'Invalid tag. Use verified, admin, mod, vip-star, pro, tester, og, or a 2-18 char custom tag (letters/numbers/spaces/_/-). "owner" is reserved.',
        });
        return;
      }
      for (const acc of targetAccounts) {
        const current = getEffectiveTags(acc);
        const alreadyHas = current.some((t) => t.toLowerCase() === normalizedTag.toLowerCase());
        if (!alreadyHas) {
          acc.progress.tags = [...current, normalizedTag].slice(0, 12);
        } else {
          acc.progress.tags = current;
        }
      }
      summary = `Gave tag "${normalizedTag}" to ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
    } else if (action === 'remove_tag') {
      const rawTag = tagId.trim().toLowerCase();
      if (!rawTag) {
        res.status(400).json({error: 'Specify a tag name to remove, or "all".'});
        return;
      }
      if (rawTag === 'all') {
        for (const acc of targetAccounts) {
          const role = getEffectiveRole(acc);
          acc.progress.tags = role === 'owner' ? ['verified'] : [];
        }
        summary = `Cleared custom tags from ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
      } else {
        const normalizedRemove = normalizeTagInput(tagId) ?? tagId.trim();
        const removeLower = normalizedRemove.toLowerCase();
        for (const acc of targetAccounts) {
          const role = getEffectiveRole(acc);
          const filtered = getEffectiveTags(acc).filter((t) => {
            if (role === 'owner' && t === 'verified') return true;
            return t.toLowerCase() !== removeLower;
          });
          acc.progress.tags = filtered;
        }
        summary = `Removed tag "${normalizedRemove}" from ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}.`;
      }
    } else if (action === 'give_everything') {
      const bonusSuperbs = 25000;
      const bonusCash = 25000;
      const allPasses = Object.keys(GAME_PASS_PRICES);
      for (const acc of targetAccounts) {
        const role = getEffectiveRole(acc);
        acc.progress.superbs = Math.min(10_000_000, acc.progress.superbs + bonusSuperbs);
        acc.progress.ownedPasses = Array.from(
          new Set([...(acc.progress.ownedPasses ?? []), ...allPasses])
        );
        const currentTags = getEffectiveTags(acc);
        if (!currentTags.includes('verified')) {
          acc.progress.tags = ['verified', ...currentTags].slice(0, 12);
        }
        const mergedAvatars = Array.from(
          new Set([...(acc.progress.unlockedAvatarIds ?? ['rookie-striker']), ...SHOP_AVATAR_IDS])
        ).filter((id) => role === 'owner' || !OWNER_AVATAR_SET.has(id));
        if (role === 'owner') {
          for (const ownerAvatarId of OWNER_AVATAR_IDS) {
            if (!mergedAvatars.includes(ownerAvatarId)) mergedAvatars.push(ownerAvatarId);
          }
        }
        acc.progress.unlockedAvatarIds = mergedAvatars;
        acc.progress.shootoutCash = Math.min(10_000_000, acc.progress.shootoutCash + bonusCash);
        acc.progress.shootoutOwnedWeapons = Array.from(
          new Set([...(acc.progress.shootoutOwnedWeapons ?? ['pistol']), ...SHOOTOUT_WEAPON_IDS])
        );
      }
      summary = `Granted the Everything Pack (+25k Superbs, Verified Tag, All Passes, All Shop Avatars, +$25k Cash, All Weapons) to ${isAllTargets ? `all ${targetAccounts.length} players` : targetAccounts[0].username}!`;
    } else {
      res.status(400).json({error: 'Unsupported admin command.'});
      return;
    }

    writeStore(store);

    for (const acc of targetAccounts) {
      pushAccountUpdated(acc);
    }

    const refreshedOwner = store.accounts.find((a) => a.id === ownerAcc.id);
    res.json({
      ok: true,
      summary,
      affectedCount: targetAccounts.length,
      players: store.accounts.map((a) => safeAdminPlayerSummary(a)),
      ownerAccount: refreshedOwner ? sanitizeAccountResponse(refreshedOwner) : undefined,
    });
  });

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    process.argv.includes('--prod') ||
    !fs.existsSync(path.resolve(__dirname, 'node_modules/vite'));

  // Mount Vite middleware in development or serve built dist/ in production
  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true, hmr: {server: httpServer}},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({error: 'Not found.'});
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`SuperStudios server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SuperStudios server:', err);
  process.exit(1);
});
