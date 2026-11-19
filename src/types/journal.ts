export type LifeDimension =
  | 'work'
  | 'finance'
  | 'relationships'
  | 'growth'
  | 'physical'
  | 'mental';

export type GoalHorizon = 'life' | 'year' | 'month' | 'week' | 'day';

export type GoalFrequency = 'daily' | 'weekly_once' | 'custom_weekly' | 'monthly';

export type CatCoat =
  | 'calico'
  | 'ginger'
  | 'tuxedo'
  | 'siamese'
  | 'grey_blue'
  | 'white_cream';

export type CatStage = 1 | 2 | 3 | 4;

export interface Goal {
  id: string;
  title: string;
  vision?: string;
  dimension: LifeDimension;
  horizon: GoalHorizon;
  targetDate: string; // YYYY-MM-DD
  actionPlanTitle: string;
  unit: string;
  totalTarget: number;
  currentProgress: number;
  frequency?: GoalFrequency;
  daysPerWeek?: number;
  yearlyTarget?: number;
  monthlyTarget?: number;
  weeklyTarget?: number;
  dailyTarget: number;
  catCoat: CatCoat;
  rewardUnitLabel: string; // e.g. "เดินครบ 3,334 ก้าว/วัน รับอาหารแมว 100 หน่วย"
  reminderTime?: string; // HH:mm gentle older-sister daily nudge
  miniHabitLabel?: string; // e.g. "อ่านหนังสือ 1 หน้า"
  miniHabitTarget?: number; // Reduced recovery target for low-energy days
  miniHabitModeDate?: string; // YYYY-MM-DD when user opted into mini-habit mode today
  coachDismissedDate?: string; // YYYY-MM-DD when user kindly paused/snoozed coach prompt
  lastScaledAt?: string; // YYYY-MM-DD last time user scaled target up or down
  createdAt: string;
}

export type ActivityCategory =
  | 'work'
  | 'finance'
  | 'relationships'
  | 'growth'
  | 'physical'
  | 'mental'
  | 'routine'
  | 'leisure';

export interface CustomActivityItem {
  id: string;
  emoji: string;
  labelTh: string;
  category: ActivityCategory;
}

export interface CompanionCat {
  id: string;
  name: string;
  coat: CatCoat;
  dimension: LifeDimension;
  goalId: string;
  goalTitle: string;
  unlocked: boolean;
  unlockedAt?: string;
  xp: number; // Growth XP -> stage 1..4
  fullness: number; // 0..100
  happiness: number; // 0..100
  mealsEaten: number;
  foodUnits: number; // Goal-specific food bank earned strictly from this cat's goal
  overfedScore?: number; // Increments when fed while already full (triggers chubby state + challenge prompt)
  challengeDismissedAt?: string; // YYYY-MM-DD snooze for chubby goal-upgrade prompt
  lastFedAt?: string;
  createdAt: string;
}

export type BuJoEntryType = 'task' | 'event' | 'note' | 'idea' | 'dream' | 'meal' | 'priority';
export type BuJoStatus = 'open' | 'done' | 'migrated' | 'canceled';

export interface BuJoEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: BuJoEntryType;
  status: BuJoStatus;
  content: string;
  topic: string; // e.g. 'ทั่วไป', 'ความฝัน', 'มื้ออาหาร', 'ไอเดีย', 'งาน'
  tags?: string[]; // Multi-tag organization & search
  dimension?: LifeDimension;
  time?: string; // HH:mm
  folder?: string;
  pinned?: boolean;
  images?: string[]; // Compressed JPEG base64 data URLs attached to the note
  reminderEnabled?: boolean;
  reminderDate?: string; // YYYY-MM-DD (when notification should fire; defaults to entry.date)
  reminderTime?: string; // HH:mm
  createdAt: string;
}

export interface TarotDraw {
  cardId: number; // 0..77 from SATURDAY_SISTER_CARDS
  variant: number; // 0..v.length-1
  date: string; // YYYY-MM-DD
}

export interface DailyTrackerLog {
  date: string; // YYYY-MM-DD
  goalProgress: Record<string, number>; // goalId -> daily logged value
  goalFoodAwarded?: Record<string, number>; // goalId -> food units already awarded today (proportional cap)
  moodScore?: 1 | 2 | 3 | 4 | 5;
  moodTags: string[];
  activities?: string[]; // Daylio-style daily activity IDs with cute emojis
  moodReason?: string;
  bedtimeStory?: string;
  focusDimensions: LifeDimension[];
  sleepHours?: number;
  sleepQuality?: 'ดีมาก' | 'ดี' | 'ปานกลาง' | 'พักผ่อนน้อย';
  sleepSource?: string; // e.g. 'Apple Health', 'Google Fit', 'บันทึกเอง'
  waterGlasses?: number;
  tarotDraw?: TarotDraw;
}

export interface FinanceTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'income' | 'expense' | 'saving';
  amount: number;
  category: string;
  note: string;
  linkedGoalId?: string;
}

export type EmailAccountRole = 'work' | 'personal';

export interface EmailSnippet {
  id: string;
  subject: string;
  from: string;
  snippet: string;
  date: string;
  unread: boolean;
}

export interface ConnectedEmailAccount {
  id: string;
  email: string;
  displayName: string;
  role: EmailAccountRole;
  lastSyncedAt: string;
  unreadCount: number;
  messages: EmailSnippet[];
}

export interface CalendarEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm or 'ทั้งวัน'
  endTime?: string;
  source: 'local' | 'google' | 'ics';
  accountLabel?: EmailAccountRole;
  location?: string;
  description?: string;
}

export interface WeatherSnapshot {
  temperatureC: number;
  conditionTh: string;
  humidityPercent: number;
  windKmh: number;
  locationLabel: string;
  fetchedAt: string;
}

export interface PrivacySettings {
  pinEnabled: boolean;
  pinHash?: string;
  biometricEnabled: boolean;
  biometricCredentialId?: string;
  hideFinancialAmounts: boolean;
  localOnlyMode: boolean;
}

export type AppLanguage = 'th' | 'en';

export type AccentTheme = 'forest' | 'ocean' | 'plum' | 'terracotta' | 'rose';

export type DashboardWidgetId =
  | 'weather'
  | 'auspiciousColors'
  | 'tarot'
  | 'mood'
  | 'dailyTrackers'
  | 'reminders'
  | 'calendarEmail'
  | 'cats'
  | 'finance'
  | 'weeklyInsights'
  | 'dimensions'
  | 'milestones';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  visible: boolean;
}

export type ShoppingCategory = 'home' | 'food' | 'cat' | 'other';

export interface ShoppingItem {
  id: string;
  name: string;
  quantity?: string;
  estimatedPrice?: number;
  category: ShoppingCategory;
  checked: boolean;
  createdAt: string;
}

export type TodoPriority = 'low' | 'medium' | 'high';

export interface TodoItem {
  id: string;
  title: string;
  dueDate?: string; // YYYY-MM-DD
  priority: TodoPriority;
  tags?: string[];
  done: boolean;
  createdAt: string;
}

export interface AppState {
  hasCompletedFirstGoal: boolean;
  hasSeenTutorial: boolean;
  lastProgressivePromptDate?: string;
  userName: string;
  goals: Goal[];
  cats: CompanionCat[];
  foodUnits: number; // Cat food earned proportionally from daily/weekly goals
  weeklyBonusKeys: string[]; // `${goalId}:${weekKey}` already awarded weekly milestone food
  bujoEntries: BuJoEntry[];
  todoList: TodoItem[];
  shoppingList: ShoppingItem[];
  customTopics: string[];
  customFolders: string[];
  customTags: string[];
  customActivities: CustomActivityItem[];
  ownedCatRoomItems: string[];
  placedCatRoomItems: string[];
  routineReminders: string[];
  dailyLogs: Record<string, DailyTrackerLog>;
  transactions: FinanceTransaction[];
  points: number;
  emailAccounts: ConnectedEmailAccount[];
  calendarEvents: CalendarEventItem[];
  privacy: PrivacySettings;
  theme: 'light' | 'dark';
  accentTheme: AccentTheme;
  language: AppLanguage;
  dashboardConfig: DashboardWidgetConfig[];
}
