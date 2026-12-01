export type Language = 'en' | 'te';

export type UserRole = 'USER' | 'ADMIN';

export type CategoryKey = 'DRAINAGE' | 'ROAD' | 'WASTE' | 'STREET_LIGHT' | 'OTHER';

export type ComplaintStatus = 'PENDING' | 'UNDER_CONSIDERATION' | 'RESOLVED' | 'REJECTED';

export type PageRoute =
  | 'home'
  | 'about'
  | 'report'
  | 'how-it-works'
  | 'tips'
  | 'assistant'
  | 'leaderboard'
  | 'contact'
  | 'login'
  | 'register'
  | 'admin-login'
  | 'dashboard'
  | 'profile'
  | 'admin';

export interface RewardTier {
  levelKey: string;
  minPoints: number;
  badgeTitleEn: string;
  badgeTitleTe: string;
}

export interface UserReward {
  levelKey: string;
  badgeTitle: string;
  awardedAt: string;
}

export interface User {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  role: UserRole;
  points: number;
  avatarUrl: string;
  createdAt: string;
  updatedAt: string;
  rewardLevel: RewardTier;
  rewards?: UserReward[];
}

export interface ComplaintHistoryItem {
  id: string;
  complaintId: string;
  previousStatus: string;
  newStatus: ComplaintStatus | string;
  adminId: string;
  adminName: string;
  remarks: string;
  createdAt: string;
}

export interface Complaint {
  id: string;
  complaintId: string;
  userId: string;
  userName: string;
  category: CategoryKey;
  subcategory: string;
  title: string;
  description: string;
  imageUrls: string[];
  resolutionImageUrl: string;
  location: string;
  city: string;
  area: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  incidentDateTime: string;
  contactInfo: string;
  status: ComplaintStatus;
  adminRemarks: string;
  pointsAwarded: number;
  resolvedBy: string;
  resolvedAt: string;
  createdAt: string;
  updatedAt: string;
  history?: ComplaintHistoryItem[];
  suggestedPoints?: { suggested: number; min: number; max: number };
}

export interface PublicComplaintSummary {
  complaintId: string;
  category: CategoryKey;
  subcategory: string;
  title: string;
  city: string;
  area: string;
  landmark?: string;
  latitude?: number | null;
  longitude?: number | null;
  status: ComplaintStatus;
  imageUrls?: string[];
  resolutionImageUrl?: string;
  pointsAwarded?: number;
  createdAt: string;
  resolvedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  complaintId: string;
  messageEn: string;
  messageTe: string;
  type: string;
  isRead: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  displayName: string;
  area: string;
  city: string;
  points: number;
  badge: RewardTier;
}

export interface TutorialVideo {
  id: string;
  titleEn: string;
  titleTe: string;
  descriptionEn: string;
  descriptionTe: string;
  videoUrl: string;
  createdAt: string;
}

export interface AdminAnalytics {
  byCategory: Array<{ category: CategoryKey; count: number }>;
  byArea: Array<{ area: string; count: number }>;
  byStatus: Array<{ status: ComplaintStatus; count: number }>;
  byMonth: Array<{ month: string; total: number; resolved: number }>;
  totalUsers: number;
  totalComplaints: number;
  resolvedComplaints: number;
  resolutionRate: number;
}
