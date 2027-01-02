export type LifeDimension =
  | 'work'
  | 'finance'
  | 'relationships'
  | 'growth'
  | 'physical'
  | 'mental';

export type GoalHorizon = 'life' | 'year' | 'month' | 'week' | 'day';

export type GoalTrackingMode = 'cumulative' | 'periodic';

export type GoalFrequency = 'daily' | 'weekly_once' | 'custom_weekly' | 'monthly';

export type FamilyGoalFrequency = 'daily' | 'weekly' | 'monthly';

export type GoalReminderPeriod = 'morning' | 'midday' | 'evening' | 'night' | 'weekend';

export type CatCoat =
  // Work (งาน)
  | 'tuxedo'
  | 'brown_tabby'
  | 'scottish_fold'
  // Finance (การเงิน)
  | 'siamese'
  | 'ginger'
  | 'white_cream'
  // Relationships (ความสัมพันธ์)
  | 'calico'
  | 'ragdoll'
  | 'birman'
  // Self-Growth (การพัฒนาตัวเอง)
  | 'bombay'
  | 'russian_blue'
  | 'bengal'
  // Physical Health (สุขภาพกาย)
  | 'cow_cat'
  | 'abyssinian'
  | 'turkish_angora'
  // Mental Wellness (สุขภาพใจ)
  | 'grey_blue'
  | 'havana_brown'
  | 'tortoiseshell';

export type CatStage = 1 | 2 | 3 | 4;

export type SecretCatId =
  | 'secret_crystal'
  | 'secret_harmony'
  | 'secret_phoenix'
  | 'secret_mystic'
  | 'secret_maneki'
  | 'secret_shadow'
  | 'secret_harmony_twins'
  | 'secret_cozy_homemaker'
  | 'secret_active_buddy';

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
  trackingMode?: GoalTrackingMode; // 'cumulative' (accumulate total until 100%) | 'periodic' (reset per day/week/month)
  periodTarget?: number; // Explicit per-cycle target when trackingMode === 'periodic' (e.g., 3 times/week)
  frequency?: GoalFrequency;
  daysPerWeek?: number;
  yearlyTarget?: number;
  monthlyTarget?: number;
  weeklyTarget?: number;
  dailyTarget: number;
  catCoat: CatCoat;
  rewardUnitLabel: string; // e.g. "เดินครบ 3,334 ก้าว/วัน รับอาหารแมว 100 หน่วย"
  reminderTime?: string; // HH:mm gentle older-sister daily nudge
  reminderDisabled?: boolean; // True when user chooses "ไม่แจ้งเตือน" for this goal
  reminderPeriods?: GoalReminderPeriod[]; // Selected reminder periods (morning/midday/evening/night/weekend)
  miniHabitLabel?: string; // e.g. "อ่านหนังสือ 1 หน้า"
  miniHabitTarget?: number; // Reduced recovery target for low-energy days
  miniHabitModeDate?: string; // YYYY-MM-DD when user opted into mini-habit mode today
  coachDismissedDate?: string; // YYYY-MM-DD when user kindly paused/snoozed coach prompt
  snoozedUntil?: string; // YYYY-MM-DD (Logical tomorrow date when user swipes right to snooze)
  lastScaledAt?: string; // YYYY-MM-DD last time user scaled target up or down
  trackingEnded?: boolean; // True once goal tracking is concluded (Hall of Fame or retired)
  completedAt?: string; // YYYY-MM-DD when tracking ended
  completionOutcome?: 'hall_of_fame' | 'retired_ineligible';
  completionAlertDismissedAt?: string; // YYYY-MM-DD snooze for completion/renewal prompt
  completionAlertPermanentlyDismissed?: boolean; // Permanently hide renewal/ended card when user dismisses it
  isNegativeHabit?: boolean; // True when created via Break Negative Habit guided flow
  habitTrigger?: string; // Identified trigger for negative habit
  habitReplacement?: string; // Chosen replacement habit
  isFamilyShared?: boolean; // True when shared/synced with Family Co-op Space
  linkedFamilyGoalId?: string; // Linked FamilySharedGoal ID
  healthConnectAutoSync?: boolean; // Auto-pull today's metric from Health Connect
  healthConnectMetric?: 'steps' | 'sleep' | 'workout'; // Which Health Connect metric updates this goal
  accentColor?: string; // Custom hex accent color for goal card, heatmap & pastel dashed border
  icon?: string; // Custom emoji icon for goal card & overview grid
  targetHistory?: GoalTargetHistoryEntry[]; // Chronological target/frequency history so past days stay evaluated fairly
  createdAt: string;
  createdAtIso?: string; // Exact ISO creation timestamp to prevent pre-creation same-day health auto-sync
}

export interface GoalTargetHistoryEntry {
  effectiveFrom: string; // YYYY-MM-DD (inclusive)
  trackingMode: GoalTrackingMode;
  frequency: GoalFrequency;
  periodKind: 'day' | 'week' | 'month' | 'cumulative';
  targetAmount: number;
  dailyTarget: number;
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

export type CatToyType = 'wand' | 'laser' | 'yarn' | 'fish';

export interface CompanionCat {
  id: string;
  name: string;
  coat: CatCoat;
  toyType?: CatToyType;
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
  bodyScore?: number; // 0..100 body condition score (default 50: <30 slim, 30..75 healthy, >75 chubby)
  lastPlayedAt?: string; // YYYY-MM-DD last date user played/exercised with this cat
  challengeDismissedAt?: string; // YYYY-MM-DD snooze for chubby goal-upgrade prompt
  lastFedAt?: string;
  lastProgressAt?: string; // YYYY-MM-DD last time linked goal received progress
  lastFullnessDecayDate?: string; // YYYY-MM-DD last calendar date fullness decay was applied
  isRunaway?: boolean; // True when neglected & starving too long
  runawayAt?: string; // YYYY-MM-DD when the cat wandered away
  returnedAt?: string; // YYYY-MM-DD when the cat returned home after new goal progress
  runawayWarningDismissedAt?: string; // YYYY-MM-DD snooze for pre-runaway / runaway banner
  inHallOfFame?: boolean; // Honored in Hall of Fame after completing goal >= 70% & well-fed
  archivedRetired?: boolean; // Tracking ended but did not qualify for Hall of Fame (<70% or hungry)
  hallOfFameAt?: string; // YYYY-MM-DD graduated into Hall of Fame
  hallOfFameGoalTitle?: string;
  hallOfFameFinalPct?: number;
  roomPos?: { xPercent: number; bottomPx: number; bottomPercent?: number }; // Custom user-dragged position in Living Room
  gardenPos?: { xPercent: number; bottomPx: number; bottomPercent?: number }; // Custom user-dragged position in Garden
  bedroomPos?: { xPercent: number; bottomPx: number; bottomPercent?: number }; // Custom user-dragged position in Cozy Bedroom
  studyPos?: { xPercent: number; bottomPx: number; bottomPercent?: number }; // Custom user-dragged position in Study Room
  preferredScene?: CatSanctuaryScene; // User-chosen home room for this cat
  preferredSceneUpdatedAt?: number; // Timestamp (ms) when user last assigned this cat's home room
  isSecret?: boolean; // True for special hidden Secret Cats
  secretId?: SecretCatId; // Unique secret cat archetype
  bondingXp?: number; // Bonding XP earned via shared treats & petting (for Secret Cats)
  bondingLevel?: number; // Bonding level 1..10 (for Secret Cats)
  createdAt: string;
}

export type CatSanctuaryScene = 'room' | 'bedroom' | 'garden' | 'study';

export type BuJoEntryType =
  | 'task'
  | 'event'
  | 'note'
  | 'article'
  | 'idea'
  | 'dream'
  | 'meal'
  | 'priority';
export type BuJoStatus = 'open' | 'done' | 'migrated' | 'canceled';
export type BuJoRecurrenceFreq = 'none' | 'daily' | 'weekly' | 'monthly';
export type BuJoRecurrenceEndType = 'never' | 'count' | 'until';
export type BuJoRemindBeforeMinutes = 0 | 10 | 30 | 60 | 1440;

export interface BuJoEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: BuJoEntryType;
  status: BuJoStatus;
  title?: string; // Optional bold title for long-form articles / notes
  content: string;
  contentHtml?: string; // Strictly sanitized HTML body for rich-text articles
  topic: string; // e.g. 'ทั่วไป', 'ความฝัน', 'มื้ออาหาร', 'ไอเดีย', 'งาน', 'บทความ'
  tags?: string[]; // Multi-tag organization & search
  dimension?: LifeDimension;
  time?: string; // HH:mm
  folder?: string;
  pinned?: boolean;
  images?: string[]; // Compressed JPEG base64 data URLs attached to the note
  imageWidths?: Record<number, 'sm' | 'md' | 'lg'>; // Per-image diary display size
  migratedFromDate?: string; // Original date when an unfinished task auto-rolled over
  reminderEnabled?: boolean;
  reminderDate?: string; // YYYY-MM-DD (when notification should fire; defaults to entry.date)
  reminderTime?: string; // HH:mm
  remindBeforeMinutes?: number; // 0 | 10 | 30 | 60 | 1440 (advance alert minutes before reminderTime)
  recurrenceFreq?: BuJoRecurrenceFreq; // 'none' | 'daily' | 'weekly' | 'monthly'
  recurrenceWeekdays?: number[]; // 0=Sun..6=Sat when recurrenceFreq === 'weekly'
  recurrenceEndType?: BuJoRecurrenceEndType; // 'never' | 'count' | 'until'
  recurrenceCount?: number; // Number of occurrences/days when recurrenceEndType === 'count'
  recurrenceUntil?: string; // Inclusive YYYY-MM-DD end date when recurrenceEndType === 'until'
  completedDates?: string[]; // YYYY-MM-DD dates completed for recurring entries
  mealPeriod?: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  expenseAmount?: number; // Linked daily expense amount (auto-recorded to transactions)
  expenseCategory?: string; // Linked expense category
  linkedTransactionId?: string; // Auto-synced FinanceTransaction id
  customProps?: Record<string, string | number | boolean>; // Mini-Notion custom database properties
  createdAt: string;
}

export type DatabaseFieldType = 'text' | 'number' | 'select' | 'date' | 'rating' | 'url';

export interface DatabaseFieldDef {
  id: string;
  name: string;
  type: DatabaseFieldType;
  options?: string[]; // Choices when type === 'select'
  unit?: string; // Optional suffix e.g. '฿'
}

export type DatabaseTemplateId = 'general' | 'collection' | 'books_series' | 'shopping' | 'todo';

export type DatabaseViewMode = 'list' | 'gallery' | 'checklist';

export interface FolderDatabaseConfig {
  templateId: DatabaseTemplateId;
  viewMode: DatabaseViewMode;
  icon?: string;
  fields: DatabaseFieldDef[];
  /** Parent folder ID/name for nested subfolder hierarchy; null/undefined means top-level root folder */
  parentFolderId?: string | null;
}

export interface TarotDraw {
  cardId: number; // 0..77 from SATURDAY_SISTER_CARDS
  variant: number; // 0..v.length-1
  date: string; // YYYY-MM-DD
}

export type HealthDataOrigin = 'manual' | 'health_connect' | 'demo';

export interface HealthSyncConflictMetric {
  metric: 'sleep' | 'steps' | 'workout';
  manualValue: number;
  healthConnectValue: number;
}

export interface HealthSyncConflict {
  date: string; // YYYY-MM-DD
  metrics: HealthSyncConflictMetric[];
  incomingRecord: HealthDailyRecord;
}

export type MoodPeriodSlot = 'morning' | 'midday' | 'evening' | 'night' | 'weekend';

export interface PeriodMoodEntry {
  score: 1 | 2 | 3 | 4 | 5;
  note?: string;
  updatedAt: string; // ISO timestamp
}

export interface DailyTrackerLog {
  date: string; // YYYY-MM-DD
  goalProgress: Record<string, number>; // goalId -> daily logged value
  goalTargetSnapshot?: Record<string, number>; // goalId -> target active on this date (preserves historical fairness)
  goalCompletedSnapshot?: Record<string, boolean>; // goalId -> true if 100% completed under that date's target
  goalFoodAwarded?: Record<string, number>; // goalId -> food units already awarded today (proportional cap)
  moodScore?: 1 | 2 | 3 | 4 | 5;
  moodByPeriod?: Partial<Record<MoodPeriodSlot, PeriodMoodEntry>>;
  moodTags: string[];
  subEmotions?: string[]; // Contextual sub-emotions selected in 2-step mood check-in (max 3)
  weatherSnapshot?: WeatherSnapshot; // Frozen historical weather snapshot captured for this date
  activities?: string[]; // Daylio-style daily activity IDs with cute emojis
  moodReason?: string;
  bedtimeStory?: string;
  focusDimensions: LifeDimension[];
  sleepMinutes?: number; // Exact integer sleep duration in minutes (e.g. 471 = 7h 51m)
  sleepHours?: number;
  sleepBedtime?: string; // Actual sleep onset time in local HH:mm (e.g. "23:15", "02:10")
  sleepStartIso?: string; // ISO timestamp of actual sleep onset (kept strictly on-device)
  sleepQuality?: 'ดีมาก' | 'ดี' | 'ปานกลาง' | 'พักผ่อนน้อย';
  sleepSource?: string; // e.g. 'Apple Health', 'Google Fit', 'บันทึกเอง'
  healthDataSource?: HealthDataOrigin; // Overall source origin ('manual' | 'health_connect')
  sleepDataSource?: HealthDataOrigin; // Per-metric origin for sleep
  stepsDataSource?: HealthDataOrigin; // Per-metric origin for steps
  workoutDataSource?: HealthDataOrigin; // Per-metric origin for workout
  wakeFeeling?: 'refreshed' | 'neutral' | 'groggy';
  dreamTags?: string[];
  waterGlasses?: number;
  catFeedings?: number; // Number of times companion/secret cats were fed on this logical day
  tarotDraw?: TarotDraw;
  noSpendingDay?: boolean;
  restDay?: boolean; // True when user activates "วันนี้ขอพักใจ (Rest Day / Low-Energy Mode)"
  autoLinkedGoalIds?: string[]; // Goal IDs already auto-linked today (max 1 auto-trigger per goal/day)
  dismissedGoalIds?: string[]; // Unified per-day goal reminder dismissal across Sister, Dashboard & Planner
  googleFitSteps?: number;
  googleFitCalories?: number;
  googleFitHeartRateBpm?: number;
  googleFitBloodPressure?: string;
  googleFitSyncedSteps?: number; // Tracks steps already credited to health goals to prevent double-counting
  googleFitSyncedCalories?: number; // Tracks calories already credited to health goals
  workoutMinutes?: number; // Daily workout/exercise duration in minutes (Health Connect / manual)
  workoutSessions?: number; // Daily workout session count
  workoutTypes?: string[]; // Workout types e.g. Running, Walking, Yoga
  healthConnectSource?: string; // e.g. 'Health Connect', 'Samsung Health', 'Apple Health', 'Huawei Health'
  healthConnectUpdatedAt?: string; // ISO timestamp of latest Health Connect sync for this day
  healthConnectSyncedSteps?: number; // Steps already credited to Health Connect auto-sync goals
  healthConnectSyncedSleepMinutes?: number; // Exact sleep minutes already credited to Health Connect auto-sync goals
  healthConnectSyncedSleepHours?: number; // Sleep hours already credited to Health Connect auto-sync goals
  healthConnectSyncedWorkoutMinutes?: number; // Workout minutes already credited to Health Connect auto-sync goals
}

export interface HealthDailyRecord {
  date: string; // YYYY-MM-DD
  steps?: number;
  sleepMinutes?: number; // Exact integer sleep duration in minutes (e.g. 471 = 7h 51m)
  sleepHours?: number;
  sleepBedtime?: string; // Actual sleep onset time in local HH:mm (e.g. "23:15", "02:10")
  sleepStartIso?: string; // ISO timestamp of actual sleep onset (kept strictly on-device)
  sleepQuality?: 'ดีมาก' | 'ดี' | 'ปานกลาง' | 'พักผ่อนน้อย';
  workoutMinutes?: number;
  workoutSessions?: number;
  workoutTypes?: string[];
  calories?: number;
  heartRateBpm?: number;
  bloodPressure?: string;
  source: string;
  sourceOrigin?: HealthDataOrigin;
  sleepSourceOrigin?: HealthDataOrigin;
  stepsSourceOrigin?: HealthDataOrigin;
  workoutSourceOrigin?: HealthDataOrigin;
  updatedAt: string; // ISO timestamp
}

export interface HealthConnectData {
  enabled: boolean;
  autoSyncGoals: boolean;
  primarySource: string; // e.g. 'Health Connect', 'Health Connect (Android)', 'Samsung Health', 'Apple Health', 'Huawei Health'
  lastSyncedAt?: string; // ISO timestamp
  lastImportedFileName?: string;
  nativeAutoSyncEnabled?: boolean; // Background auto-sync on Android Capacitor launch & resume
  nativeConnectedAt?: string; // ISO timestamp when Android Health Connect permissions were granted
  lastSyncMode?: 'native_android' | 'file_import' | 'google_fit';
  recordsByDate: Record<string, HealthDailyRecord>;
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

export interface BudgetSettings {
  enabled: boolean;
  monthlyLimit?: number;
  weeklyLimit?: number;
  dailyLimit?: number;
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
  googleEventId?: string;
  googleCalendarId?: string;
  eventType?: string;
}

export interface WeatherSnapshot {
  temperatureC: number;
  conditionTh: string;
  conditionEn?: string;
  humidityPercent: number;
  windKmh: number;
  locationLabel: string;
  localityName?: string;
  provinceName?: string;
  isFallbackLocation?: boolean;
  lat?: number;
  lon?: number;
  fetchedAt: string;
  fetchedAtMs?: number;
}

export interface PrivacySettings {
  pinEnabled: boolean;
  appPin?: string;
  pinHash?: string;
  autoLockMinutes?: number;
  biometricEnabled: boolean;
  biometricCredentialId?: string;
  hideFinancialAmounts: boolean;
  localOnlyMode: boolean;
}

export type AppLanguage = 'th' | 'en';

export type AppFontSize = 'compact' | 'small' | 'normal' | 'large' | 'xlarge' | 'xxlarge' | 'elderly';

export type AccentTheme = 'forest' | 'ocean' | 'plum' | 'terracotta' | 'rose';

export interface TimePeriodSchedule {
  morningStart: number; // 0-23, default 4 (04:00-09:59)
  middayStart: number; // 0-23, default 10 (10:00-15:59)
  eveningStart: number; // 0-23, default 16 (16:00-20:59)
  nightStart: number; // 0-23, default 21 (21:00-03:59 next day)
}

export type DashboardWidgetId =
  | 'heroAssistant'
  | 'todayJournal'
  | 'todayFocus'
  | 'healthConnect'
  | 'quickHabits'
  | 'quickCheckin'
  | 'catteryMini';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  visible: boolean;
}

export type GoalsSectionId =
  | 'horizonFilter'
  | 'dimensionFilter'
  | 'activeGoals'
  | 'endedArchive'
  | 'addGoalCta';

export interface GoalsSectionConfig {
  id: GoalsSectionId;
  visible: boolean;
}

export type PlannerSectionId =
  | 'pendingTasks'
  | 'remindersEvents'
  | 'dailyNotes'
  | 'composer'
  | 'todayFinance'
  | 'dailyTrackerMood';

export interface PlannerSectionConfig {
  id: PlannerSectionId;
  visible: boolean;
}

export type CatterySectionId = 'roomScene' | 'secretBuffs' | 'catDetailCard';

export interface CatterySectionConfig {
  id: CatterySectionId;
  visible: boolean;
}

export type PlannerDefaultView =
  | 'day'
  | 'week'
  | 'month'
  | 'notes'
  | 'finance'
  | 'mood'
  | 'period';

export type PeriodFlowLevel = 'spotting' | 'light' | 'medium' | 'heavy';

export interface PeriodCycleEntry {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  flow?: PeriodFlowLevel;
  symptoms?: string[];
  note?: string;
  createdAt: string;
}

export interface PeriodTrackerSettings {
  enabled: boolean; // Can be toggled off for male users or anyone who doesn't need it
  defaultCycleLength: number; // Fallback cycle length in days (default 28)
  defaultPeriodLength: number; // Fallback period duration in days (default 5)
  remindPeriodDaysBefore: number; // Days before predicted next period to alert (default 3)
  remindOvulation: boolean; // Alert on fertile window & ovulation day
  assistantDismissedDate?: string; // YYYY-MM-DD snooze for today's cycle assistant banner
}

export type ShoppingCategory = 'home' | 'food' | 'cat' | 'other';
export type ShoppingScope = 'personal' | 'family';

export interface ShoppingItem {
  id: string;
  name: string;
  quantity?: string;
  estimatedPrice?: number;
  category: ShoppingCategory;
  scope?: ShoppingScope;
  checked: boolean;
  expenseSynced?: boolean;
  linkedTransactionId?: string;
  familyHouseItemId?: string;
  createdAt: string;
}

export type TodoPriority = 'low' | 'medium' | 'high';

export interface TodoItem {
  id: string;
  title: string;
  dueDate?: string; // YYYY-MM-DD
  reminderTime?: string; // HH:mm
  priority: TodoPriority;
  tags?: string[];
  done: boolean;
  createdAt: string;
}

export type CustomDayStartMode = 'midnight' | 'custom_hour' | 'manual_morning';

export interface CustomDayStartSettings {
  mode: CustomDayStartMode;
  cutoffHour: number; // 1..5 for custom_hour mode
  manualRolloverConfirmedDate?: string; // Real calendar YYYY-MM-DD when user tapped "Start New Day"
}

export interface FamilyPrivacySettings {
  shareMood: boolean;
  shareRestDay: boolean;
  shareSharedGoals: boolean;
  shareFamilyCalendarAndList: boolean;
  shareCatsHighlight: boolean;
}

export type FamilyMemberRole = 'owner' | 'member';
export type FamilyMemberApprovalStatus = 'pending' | 'approved';

export interface FamilyMemberProfile {
  uid: string;
  displayName: string;
  avatarEmoji: string;
  memberColor?: string;
  role: FamilyMemberRole;
  status?: FamilyMemberApprovalStatus;
  joinedAt: string;
  isDemoMember?: boolean;
  todayMoodScore?: 1 | 2 | 3 | 4 | 5;
  todayMoodLabel?: string;
  todayRestDay?: boolean;
  todayDate?: string; // YYYY-MM-DD
  activeCatsCount?: number;
  favoriteCatCoat?: CatCoat;
  privacy: FamilyPrivacySettings;
  lastActiveAt: string;
}

export interface FamilyJoinRequest {
  uid: string;
  roomId: string;
  inviteCode: string;
  roomName: string;
  displayName: string;
  avatarEmoji: string;
  status: 'pending';
  profile: FamilyMemberProfile;
  createdAt: string;
  updatedAt: string;
}

export interface PendingFamilyJoinState {
  roomId: string;
  inviteCode: string;
  roomName: string;
  requestedAt: string;
}

export interface FamilyGoalContribution {
  displayName: string;
  amount: number;
  lastUpdatedAt: string;
}

export type FamilyCoopGoalCategory = 'general' | 'chore' | 'active' | 'finance';

export interface FamilyGoalTargetHistoryEntry {
  effectiveFrom: string; // YYYY-MM-DD
  trackingMode: GoalTrackingMode;
  frequency?: FamilyGoalFrequency;
  periodTarget?: number;
  targetTotal: number;
  dailyStepHint?: number;
}

export interface FamilyGoalEditPatch {
  title?: string;
  dimension?: LifeDimension;
  trackingMode?: GoalTrackingMode;
  frequency?: FamilyGoalFrequency;
  periodTarget?: number;
  targetTotal?: number;
  unit?: string;
  targetDate?: string;
  dailyStepHint?: number;
}

export interface FamilyGoalChangeRequest {
  id: string;
  requestedByUid: string;
  requestedByName: string;
  reason: string;
  proposedPatch: FamilyGoalEditPatch;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
  resolvedByUid?: string;
  resolvedByName?: string;
}

export interface FamilySharedGoal {
  id: string;
  title: string;
  description?: string;
  dimension: LifeDimension;
  category?: FamilyCoopGoalCategory;
  unit: string;
  targetTotal: number;
  currentTotal: number;
  trackingMode?: GoalTrackingMode; // 'cumulative' (default) | 'periodic' (daily/weekly/monthly cycle)
  frequency?: FamilyGoalFrequency; // 'daily' | 'weekly' | 'monthly' when trackingMode === 'periodic'
  periodTarget?: number; // Target per cycle when trackingMode === 'periodic'
  periodLogs?: Record<string, number>; // periodKey (YYYY-MM-DD | YYYY-Www | YYYY-MM) -> total logged in period
  memberPeriodContributions?: Record<string, Record<string, number>>; // periodKey -> { [uid]: amount }
  targetHistory?: FamilyGoalTargetHistoryEntry[];
  dateTargetSnapshots?: Record<string, number>; // YYYY-MM-DD -> frozen daily target for historical fairness
  dateCompletedSnapshots?: Record<string, boolean>; // YYYY-MM-DD -> frozen completion status for historical fairness
  changeRequests?: FamilyGoalChangeRequest[];
  dailyStepHint?: number;
  targetDate: string; // YYYY-MM-DD
  catCoat: CatCoat;
  catName?: string;
  createdByUid: string;
  createdByName: string;
  contributions: Record<string, FamilyGoalContribution>;
  completed: boolean;
  completedAt?: string;
  snoozedUntil?: string; // YYYY-MM-DD (Logical tomorrow date when snoozed)
  createdAt: string;
}

export interface FamilyCheerMessage {
  id: string;
  fromUid: string;
  fromName: string;
  toUid?: string;
  toName?: string;
  goalTitle?: string;
  type?: 'hug' | 'cheer';
  emoji: string;
  message: string;
  createdAt: string;
}

export interface FamilyCalendarItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string; // HH:mm
  addedByName: string;
  createdAt: string;
}

export interface FamilyHouseListItem {
  id: string;
  title: string;
  kind: 'shopping' | 'meal';
  checked: boolean;
  addedByName?: string;
  createdByName?: string;
  checkedByName?: string;
  checkedAt?: string;
  createdAt: string;
}

export interface FamilyCatCareState {
  bondingXp: number;
  happiness?: number;
  petCount: number;
  treatCount: number;
  lastCaredByName?: string;
  lastCaredAt?: string;
}

export interface FamilyCoopStats {
  streakDays: number;
  lastActiveDate?: string;
  choreCheckIns: number;
  activeCheckIns: number;
  sharedCatCare?: Record<string, FamilyCatCareState>;
}

export interface FamilyRoom {
  roomId: string;
  inviteCode: string;
  roomName: string;
  ownerId: string;
  memberIds: string[];
  members: Record<string, FamilyMemberProfile>;
  sharedGoals: FamilySharedGoal[];
  cheers: FamilyCheerMessage[];
  unlockedFamilySecretCats: SecretCatId[];
  totalCoopCheckIns: number;
  totalCheersSent: number;
  completedGoalsCount: number;
  sharedCalendarItems?: FamilyCalendarItem[];
  sharedHouseList?: FamilyHouseListItem[];
  coopStats?: FamilyCoopStats;
  isLocalDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PwaReminderSettings {
  catFeedingEnabled: boolean;
  catFeedingTime: string; // HH:mm
  dailyTarotEnabled: boolean;
  dailyTarotTime: string; // HH:mm
  eveningSummaryEnabled: boolean;
  eveningSummaryTime: string; // HH:mm
}

export interface AppState {
  hasCompletedFirstGoal: boolean;
  hasSeenTutorial: boolean;
  firstActiveDate?: string; // ISO timestamp of user's real first usage (never Demo Mode or Health Connect backfill)
  lastProgressivePromptDate?: string;
  userName: string;
  guestUserId?: string;
  goals: Goal[];
  cats: CompanionCat[];
  foodUnits: number; // Cat food earned proportionally from daily/weekly goals
  weeklyBonusKeys: string[]; // `${goalId}:${weekKey}` already awarded weekly milestone food
  bujoEntries: BuJoEntry[];
  todoList: TodoItem[];
  shoppingList: ShoppingItem[];
  customTopics: string[];
  customFolders: string[];
  folderDatabases?: Record<string, FolderDatabaseConfig>;
  customTags: string[];
  customActivities: CustomActivityItem[];
  ownedCatRoomItems: string[];
  placedCatRoomItems: string[];
  placedParkItems?: string[]; // Owned decor items placed in the Public Family Cat Park
  routineReminders: string[];
  dailyLogs: Record<string, DailyTrackerLog>;
  transactions: FinanceTransaction[];
  points: number;
  emailAccounts: ConnectedEmailAccount[];
  calendarEvents: CalendarEventItem[];
  hiddenGoogleEventIds?: string[];
  shownMilestones?: Record<string, string>;
  privacy: PrivacySettings;
  theme: 'light' | 'dark' | 'system' | 'scheduled';
  themeScheduleStart?: string; // HH:mm when Scheduled Dark Mode starts (default '19:00')
  themeScheduleEnd?: string; // HH:mm when Scheduled Dark Mode ends / returns to Light (default '06:00')
  accentTheme: AccentTheme;
  language: AppLanguage;
  fontSize?: AppFontSize;
  dashboardConfig: DashboardWidgetConfig[];
  goalsConfig?: GoalsSectionConfig[];
  plannerConfig?: PlannerSectionConfig[];
  catteryConfig?: CatterySectionConfig[];
  sharedTreats?: number; // Shared treat points for Secret Cats (from journals, moods, tarot, check-ins)
  totalCatPets?: number; // Cumulative head-pet count across all cats (unlocks Shadow Cat at 100)
  plannerDefaultView?: PlannerDefaultView;
  periodSettings?: PeriodTrackerSettings;
  periodLogs?: PeriodCycleEntry[];
  budgetSettings?: BudgetSettings;
  timePeriodSchedule?: TimePeriodSchedule;
  customDayStart?: CustomDayStartSettings;
  lastDriveSyncAt?: string;
  driveBackupFileId?: string;
  autoRolloverDate?: string;
  googleFitEnabled?: boolean;
  lastGoogleFitSyncAt?: string;
  healthData?: HealthConnectData;
  trackSleepEnabled?: boolean;
  trackStepsEnabled?: boolean;
  notificationsEnabled?: boolean;
  pwaReminderSettings?: PwaReminderSettings;
  cloudSyncEnabled?: boolean;
  lastCloudSyncAt?: string;
  cloudAccountEmail?: string;
  hasCompletedWelcomeOnboarding?: boolean;
  familyRoomId?: string;
  familyInviteCode?: string;
  pendingFamilyJoin?: PendingFamilyJoinState | null;
  familyPrivacy?: FamilyPrivacySettings;
  familyAvatarEmoji?: string;
  familyMemberColor?: string;
  localFamilyRoom?: FamilyRoom | null;
  snoozedGoalsUntil?: Record<string, string>; // goalId or `family:${id}` -> YYYY-MM-DD (logical tomorrow)
  pendingUnlockCatIds?: string[]; // Queue of newly unlocked cat IDs waiting for the Gift Box Reveal Modal
  onboardingProfile?: OnboardingLifestyleProfile;
  rewardHistory?: RewardLogItem[]; // Latest coin & cat treat ledger entries (capped at 180)
}

export type RewardAssetType = 'coins' | 'treats' | 'family_treats';

export interface RewardLogItem {
  id: string;
  timestamp: string; // ISO string
  dateKey: string; // YYYY-MM-DD (logical date)
  assetType: RewardAssetType;
  amount: number; // positive when earned, negative when spent
  reason: string; // concise Thai label
  reasonEn?: string; // optional English label
}

export type MorningRhythm = 'early_bird' | 'gentle_coffee' | 'relaxed';
export type AverageSleepBand = 'under_6' | '6_to_8' | 'over_8';
export type OnboardingSupportArea =
  | 'rest_heart'
  | 'sleep_health'
  | 'light_work_money'
  | 'journal_reflect';
export type OnboardingStartPace = 'gentle' | 'steady';
export type OnboardingGender = 'female' | 'male' | 'unspecified';
export type OnboardingBedtimeSlot = 'before_midnight' | 'late_00_02' | 'late_02_04' | 'flexible';
export type OnboardingHealthTrackingMode = 'none' | 'manual' | 'wearable';

export interface OnboardingLifestyleProfile {
  supportAreas?: OnboardingSupportArea[];
  startPace?: OnboardingStartPace;
  morningRhythm?: MorningRhythm;
  sleepBand?: AverageSleepBand;
  focusDimensions?: LifeDimension[];
  gender?: OnboardingGender;
  bedtimeSlot?: OnboardingBedtimeSlot;
  healthTrackingMode?: OnboardingHealthTrackingMode;
  updatedAt?: string;
}



