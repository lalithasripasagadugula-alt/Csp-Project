import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const DB_PATH = path.resolve(DATA_DIR, 'civicconnect.db');
export const UPLOAD_ROOT = UPLOADS_DIR;

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    fullName TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT NOT NULL,
    passwordHash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'USER' CHECK(role IN ('USER', 'ADMIN')),
    points INTEGER NOT NULL DEFAULT 0,
    avatarUrl TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    tokenHash TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    expiresAt TEXT NOT NULL,
    createdAt TEXT NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    complaintId TEXT NOT NULL UNIQUE,
    userId TEXT NOT NULL,
    userName TEXT NOT NULL,
    category TEXT NOT NULL,
    subcategory TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    imageUrls TEXT NOT NULL DEFAULT '[]',
    resolutionImageUrl TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL,
    city TEXT NOT NULL,
    area TEXT NOT NULL,
    landmark TEXT NOT NULL DEFAULT '',
    latitude REAL,
    longitude REAL,
    incidentDateTime TEXT NOT NULL,
    contactInfo TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING', 'UNDER_CONSIDERATION', 'RESOLVED', 'REJECTED')),
    adminRemarks TEXT NOT NULL DEFAULT '',
    pointsAwarded INTEGER NOT NULL DEFAULT 0,
    resolvedBy TEXT NOT NULL DEFAULT '',
    resolvedAt TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS complaint_status_history (
    id TEXT PRIMARY KEY,
    complaintId TEXT NOT NULL,
    previousStatus TEXT NOT NULL,
    newStatus TEXT NOT NULL,
    adminId TEXT NOT NULL DEFAULT '',
    adminName TEXT NOT NULL DEFAULT '',
    remarks TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    complaintId TEXT NOT NULL DEFAULT '',
    messageEn TEXT NOT NULL,
    messageTe TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'INFO',
    isRead INTEGER NOT NULL DEFAULT 0,
    createdAt TEXT NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS points_transactions (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    complaintId TEXT NOT NULL UNIQUE,
    points INTEGER NOT NULL,
    adminId TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS rewards (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    levelKey TEXT NOT NULL,
    badgeTitle TEXT NOT NULL,
    awardedAt TEXT NOT NULL,
    UNIQUE(userId, levelKey),
    FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tutorial_videos (
    id TEXT PRIMARY KEY,
    titleEn TEXT NOT NULL,
    titleTe TEXT NOT NULL,
    descriptionEn TEXT NOT NULL,
    descriptionTe TEXT NOT NULL,
    videoUrl TEXT NOT NULL,
    uploadedBy TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_activity_logs (
    id TEXT PRIMARY KEY,
    adminId TEXT NOT NULL,
    adminName TEXT NOT NULL,
    action TEXT NOT NULL,
    targetType TEXT NOT NULL,
    targetId TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    createdAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updatedAt TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    subject TEXT NOT NULL,
    message TEXT NOT NULL,
    createdAt TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_complaints_user ON complaints(userId);
  CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
  CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints(category);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(userId);
  CREATE INDEX IF NOT EXISTS idx_history_complaint ON complaint_status_history(complaintId);
`);

export const CATEGORY_POINTS: Record<string, { suggested: number; min: number; max: number }> = {
  DRAINAGE: { suggested: 20, min: 10, max: 35 },
  ROAD: { suggested: 25, min: 15, max: 40 },
  WASTE: { suggested: 15, min: 10, max: 30 },
  STREET_LIGHT: { suggested: 15, min: 10, max: 30 },
  OTHER: { suggested: 10, min: 5, max: 25 },
};

export interface RewardTier {
  levelKey: string;
  minPoints: number;
  badgeTitleEn: string;
  badgeTitleTe: string;
}

export const REWARD_TIERS: RewardTier[] = [
  { levelKey: 'COMMUNITY_BEGINNER', minPoints: 0, badgeTitleEn: 'Community Beginner', badgeTitleTe: 'కమ్యూనిటీ బిగినర్' },
  { levelKey: 'GREEN_CONTRIBUTOR', minPoints: 50, badgeTitleEn: 'Green Contributor', badgeTitleTe: 'గ్రీన్ కాంట్రిబ్యూటర్' },
  { levelKey: 'CITY_CHAMPION', minPoints: 150, badgeTitleEn: 'City Champion', badgeTitleTe: 'సిటీ ఛాంపియన్' },
  { levelKey: 'SMART_CITY_HERO', minPoints: 300, badgeTitleEn: 'Smart City Hero', badgeTitleTe: 'స్మార్ట్ సిటీ హీరో' },
];

export function getRewardLevelForPoints(points: number): RewardTier {
  let current = REWARD_TIERS[0];
  for (const tier of REWARD_TIERS) {
    if (points >= tier.minPoints) {
      current = tier;
    }
  }
  return current;
}
