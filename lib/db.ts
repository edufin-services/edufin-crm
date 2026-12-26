import "server-only";
import mongoose from "mongoose";
import { Channel, Stage, normalizeStage } from "./constants";
import { dbConnect } from "./mongoose";
import {
  AdminSettingsModel,
  BranchModel,
  ContactModel,
  ConversationModel,
  CorporateModel,
  EmailReportLogModel,
  ImportedLeadModel,
  LeadActivityModel,
  LeadModel,
  MessageModel,
  ReportSettingsModel,
  ResetTokenModel,
  SimPlanModel,
  TaskModel,
  TeamMemberModel,
  UserModel,
  WebsiteLeadModel,
} from "./models";
import { queueAlert } from "./alerts";

// ── Types ──────────────────────────────────────────────────────────────────

export type User = {
  id: string;
  name: string;
  company: string;
  email: string;
  phone?: string;
  passwordHash: string;
  createdAt: string;
  branchId?: string;
  branchName?: string;
  companyWebsite?: string;
  companyIndustry?: string;
  companyTimezone?: string;
  channels?: Record<string, boolean>;
  notificationPrefs?: Record<string, boolean>;
  notificationsReadAt?: string;
  isLeadPaused?: boolean;
  leadPauseReason?: string;
  leadPausedAt?: string;
};

export type Notification = {
  id: string;
  type: "lead" | "visit" | "message" | "task";
  title: string;
  message: string;
  href: string;
  createdAt: string;
  read: boolean;
};

export type LeadDocument = {
  name: string;
  url: string;
  uploadedAt: string;
  label?: string;
  source?: "website" | "crm";
  docKey?: string;
  stepIndex?: number;
  docName?: string;
  status?: "submitted" | "approved" | "rejected";
  rejectionReason?: string;
};

export type Lead = {
  id: string;
  ownerId: string;
  name: string;
  channel: Channel;
  platform?: string;
  campaign?: string;
  adset?: string;
  adName?: string;
  formName?: string;
  value: number;
  stage: Stage;
  createdAt: string;
  whatsappId?: string;
  email?: string;
  secondaryEmail?: string;
  phone?: string;
  color?: string;
  notes?: string;
  formNotes?: string;
  services?: string[];

  // FXPertise Forex & Remittance Fields
  serviceType?: string;
  sourceCurrency?: string;
  targetCurrency?: string;
  exchangeRate?: number;
  sourceAmount?: number;
  targetAmount?: number;
  fulfillmentType?: string;
  deliveryAddress?: string;
  panNumber?: string;
  passportNumber?: string;
  lrsPurpose?: string;
  travelDate?: string;
  assignedBranchId?: string;
  assignedBranchName?: string;
  corporateId?: string;
  corporateStatus?: string;

  // Education-specific
  city?: string;
  state?: string;
  neetStatus?: string;
  preferredCountry?: string;
  preferredUniversity1?: string;
  preferredUniversity2?: string;
  assignAgent?: string;
  // Payment amounts
  firstPayment?: number;
  secondPayment?: number;
  thirdPaymentAmount?: number;
  otcAmount?: number;
  totalServiceCharge?: number;
  tuitionFee?: number;
  hostelFee?: number;
  // Client Visit Scope Fields
  companyName?: string;
  designation?: string;
  yearlyVolume?: number;
  rateOfferedCN?: number;
  rateOfferedCard?: number;
  rateOfferedTTDD?: number;
  nextFollowUp?: string;
  feedback?: string;
  clientVisitStatus?: string;

  // Documents
  documents?: LeadDocument[];
  proposalDoc?: LeadDocument | null;
  registrationDoc?: LeadDocument | null;
  admissionLetter?: LeadDocument | null;
  invoices?: LeadDocument[];
  otcInvoices?: LeadDocument[];
  invitationLetter?: LeadDocument | null;
  thirdPaymentInvoices?: LeadDocument[];
  visaDocuments?: LeadDocument[];

  deletedAt?: string | null;
  updatedAt?: string | null;
  confirmedAt?: string | null;
};

export type Conversation = {
  id: string;
  ownerId: string;
  name: string;
  company: string;
  channel: Channel;
  preview: string;
  unread: number;
  updatedAt: string;
  whatsappId?: string;
  ownerName?: string;
  ownerEmail?: string;
};

export type Message = {
  id: string;
  conversationId: string;
  ownerId: string;
  from: "me" | "them";
  text: string;
  createdAt: string;
};

export type Task = {
  id: string;
  ownerId: string;
  title: string;
  contact: string;
  type: "call" | "email" | "meeting" | "message";
  dueDate: string;
  done: boolean;
  leadId?: string;
  leadName?: string;
};

export type Contact = {
  id: string;
  ownerId: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  channel: Channel;
  tags: string[];
  createdAt: string;
};

export type TeamMember = {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  role: string;
};

export type WebsiteLead = {
  id: string;
  name: string;
  mobile: string;
  state?: string;
  neetStatus?: string;
  budget?: string;
  preferredCountry?: string;
  remarks?: string;
  source?: string;
  createdAt: string;
};

export type ImportedLead = {
  id: string;
  name: string;
  phone: string;
  rawPhone?: string;
  email?: string;
  city?: string;
  state?: string;
  neetStatus?: string;
  preferredCountry?: string;
  formNotes?: string;
  notes?: string;
  platform?: string;
  channel?: Channel;
  campaign?: string;
  adset?: string;
  adName?: string;
  formName?: string;
  status: "pending" | "assigned" | "ignored";
  assignedToUserId?: string | null;
  assignedToUserName?: string | null;
  assignedLeadId?: string | null;
  assignedAt?: string | null;
  uploadedAt: string;
  fileName?: string;
};

export type LeadActivityType = "stage_change" | "new_lead" | "lead_confirmed" | "lead_updated" | "lead_deleted" | "lead_assigned";

export type LeadActivity = {
  id: string;
  type: LeadActivityType;
  leadId: string;
  leadName: string;
  channel?: string;
  ownerId?: string;
  ownerName?: string;
  fromName?: string;
  byName?: string;
  previousStage?: string;
  newStage?: string;
  value?: number;
  phone?: string;
  email?: string;
  details?: string;
  timestamp: string;
  metadata?: Record<string, any>;
};

export type ReportSettings = {
  id: string;
  dailyEnabled: boolean;
  weeklyEnabled: boolean;
  dailyReportTime: string;
  weeklyReportDay: number;
  lastDailySentAt: string | null;
  lastWeeklySentAt: string | null;
  lastDailyCronDate?: string | null;
  lastWeeklyCronDate?: string | null;
  recipientEmails?: string[];
  customRecipientEmail?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
  fromName?: string;
};

export type EmailReportLog = {
  id: string;
  reportType: "daily" | "weekly" | "manual";
  recipient: string;
  subject: string;
  sentAt: string;
  status: "success" | "failed";
  leadCount: number;
  connectedCount?: number;
  stageChangeCount: number;
  confirmedCount: number;
  periodStart?: string;
  periodEnd?: string;
  error?: string;
};

// ── Helpers ────────────────────────────────────────────────────────────────

export const DEFAULT_CHANNELS: Record<string, boolean> = {
  WhatsApp: true,
  Instagram: true,
  Facebook: true,
  Ads: true,
  Email: true,
  "Referral/Others": true,
};

export const DEFAULT_NOTIFICATION_PREFS: Record<string, boolean> = {
  "New lead assigned to me": true,
  "New message in inbox": true,
  "Task due reminders": true,
  "Weekly performance summary": false,
  "Product updates & tips": false,
};

function toPlain<T>(doc: unknown): T {
  if (!doc) return doc as T;
  const obj = (doc as { toObject?: () => Record<string, unknown> }).toObject?.() ?? (doc as Record<string, unknown>);
  // Convert Map fields (channels, notificationPrefs) to plain objects
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === "_id" || k === "__v") continue;
    if (v instanceof Map) {
      result[k] = Object.fromEntries(v);
    } else {
      result[k] = v;
    }
  }
  if (!result.id && (obj as Record<string, unknown>)._id) {
    result.id = String((obj as Record<string, unknown>)._id);
  }
  if (result.stage === "Completed") {
    result.stage = "Confirmed";
  }
  if (Array.isArray(result.services)) {
    if (result.services.includes("Tours & Packages")) {
      const hasTour = (result.services as string[]).some((s) => s === "Domestic Tours" || s === "International Tours");
      if (hasTour) {
        result.services = (result.services as string[]).filter((s) => s !== "Tours & Packages");
      } else {
        const notesText = `${String(result.notes || "")} ${String(result.formNotes || "")}`.toLowerCase();
        const fallback = notesText.includes("international") ? "International Tours" : "Domestic Tours";
        result.services = (result.services as string[]).map((s) => (s === "Tours & Packages" ? fallback : s));
      }
    }
  }
  if (result.serviceType === "Tours & Packages") {
    const notesText = `${String(result.notes || "")} ${String(result.formNotes || "")}`.toLowerCase();
    result.serviceType = notesText.includes("international") ? "International Tours" : "Domestic Tours";
  }
  return result as T;
}

// ── Users ──────────────────────────────────────────────────────────────────

export function userQuery(id: string) {
  if (typeof id === "string" && mongoose.Types.ObjectId.isValid(id) && id.length === 24) {
    return {
      $or: [
        { id },
        { _id: new mongoose.Types.ObjectId(id) },
      ],
    };
  }
  return { id };
}

export async function getUserByEmail(email: string): Promise<User | undefined> {
  await dbConnect();
  const doc = await UserModel.findOne({ email: { $regex: new RegExp(`^${email}$`, "i") } });
  return doc ? toPlain<User>(doc) : undefined;
}

export async function getUserById(id: string): Promise<User | undefined> {
  await dbConnect();
  const doc = await UserModel.findOne(userQuery(id));
  return doc ? toPlain<User>(doc) : undefined;
}

export async function createUser(user: Omit<User, "id" | "createdAt">): Promise<User> {
  await dbConnect();
  const newUser: User = { ...user, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  await UserModel.create(newUser);
  return newUser;
}

export async function updateUserPassword(userId: string, passwordHash: string): Promise<void> {
  await dbConnect();
  await UserModel.updateOne(userQuery(userId), { $set: { passwordHash } });
}

export async function updateUser(
  userId: string,
  updates: Partial<Pick<User, "name" | "company" | "email" | "phone" | "passwordHash" | "branchId" | "branchName" | "isLeadPaused" | "leadPauseReason" | "leadPausedAt">>
): Promise<User | undefined> {
  await dbConnect();
  const doc = await UserModel.findOneAndUpdate(userQuery(userId), { $set: updates }, { returnDocument: "after" });
  return doc ? toPlain<User>(doc) : undefined;
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<Pick<User, "name" | "email" | "phone" | "isLeadPaused" | "leadPauseReason" | "leadPausedAt">>
): Promise<User | undefined> {
  await dbConnect();
  const doc = await UserModel.findOneAndUpdate(userQuery(userId), { $set: updates }, { returnDocument: "after" });
  return doc ? toPlain<User>(doc) : undefined;
}

export async function setUserLeadPauseStatus(
  userId: string,
  isLeadPaused: boolean,
  reason?: string
): Promise<User | undefined> {
  await dbConnect();
  const updates: Record<string, any> = {
    isLeadPaused,
    leadPauseReason: isLeadPaused ? (reason || "") : "",
    leadPausedAt: isLeadPaused ? new Date().toISOString() : "",
  };
  const doc = await UserModel.findOneAndUpdate(userQuery(userId), { $set: updates }, { returnDocument: "after" });
  return doc ? toPlain<User>(doc) : undefined;
}

export async function updateCompanyInfo(
  userId: string,
  updates: Partial<Pick<User, "company" | "companyWebsite" | "companyIndustry" | "companyTimezone">>
): Promise<User | undefined> {
  await dbConnect();
  const doc = await UserModel.findOneAndUpdate(userQuery(userId), { $set: updates }, { returnDocument: "after" });
  return doc ? toPlain<User>(doc) : undefined;
}

export async function getUserChannels(userId: string): Promise<Record<string, boolean>> {
  await dbConnect();
  const doc = await UserModel.findOne(userQuery(userId));
  const user = doc ? toPlain<User>(doc) : undefined;
  return { ...DEFAULT_CHANNELS, ...(user?.channels ?? {}) };
}

export async function setUserChannel(userId: string, channel: string, connected: boolean): Promise<Record<string, boolean>> {
  await dbConnect();
  const doc = await UserModel.findOne(userQuery(userId));
  const user = doc ? toPlain<User>(doc) : undefined;
  if (!user) return DEFAULT_CHANNELS;
  const channels = { ...DEFAULT_CHANNELS, ...(user.channels ?? {}), [channel]: connected };
  await UserModel.updateOne(userQuery(userId), { $set: { channels } });
  return channels;
}

export async function getNotificationPrefs(userId: string): Promise<Record<string, boolean>> {
  await dbConnect();
  const doc = await UserModel.findOne(userQuery(userId));
  const user = doc ? toPlain<User>(doc) : undefined;
  return { ...DEFAULT_NOTIFICATION_PREFS, ...(user?.notificationPrefs ?? {}) };
}

export async function setNotificationPrefs(userId: string, prefs: Record<string, boolean>): Promise<Record<string, boolean>> {
  await dbConnect();
  const doc = await UserModel.findOne(userQuery(userId));
  const user = doc ? toPlain<User>(doc) : undefined;
  if (!user) return DEFAULT_NOTIFICATION_PREFS;
  const notificationPrefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notificationPrefs ?? {}), ...prefs };
  await UserModel.updateOne(userQuery(userId), { $set: { notificationPrefs } });
  return notificationPrefs;
}

export async function getNotifications(userId: string): Promise<Notification[]> {
  await dbConnect();
  const doc = await UserModel.findOne(userQuery(userId));
  const user = doc ? toPlain<User>(doc) : undefined;
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(user?.notificationPrefs ?? {}) };
  const readAt = user?.notificationsReadAt ? new Date(user.notificationsReadAt).getTime() : 0;
  const now = Date.now();
  const notifications: Notification[] = [];

  if (prefs["New lead assigned to me"]) {
    const since = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
    const leads = await LeadModel.find({ ownerId: userId, createdAt: { $gte: since } });
    for (const lead of leads) {
      const l = toPlain<Lead>(lead);
      notifications.push({
        id: `lead-${l.id}`,
        type: "lead",
        title: `New lead: ${l.name}`,
        message: `${l.channel} · ${l.stage}`,
        href: "/dashboard/leads",
        createdAt: l.createdAt,
        read: new Date(l.createdAt).getTime() <= readAt,
      });
    }
  }

  if (prefs["New message in inbox"]) {
    const convs = await ConversationModel.find({ ownerId: userId, unread: { $gt: 0 } });
    for (const conv of convs) {
      const c = toPlain<Conversation>(conv);
      notifications.push({
        id: `message-${c.id}`,
        type: "message",
        title: `New message from ${c.name}`,
        message: c.preview,
        href: "/dashboard/chats",
        createdAt: c.updatedAt,
        read: new Date(c.updatedAt).getTime() <= readAt,
      });
    }
  }

  if (prefs["Task due reminders"]) {
    const tasks = await TaskModel.find({ ownerId: userId, done: false, dueDate: { $lte: new Date().toISOString() } });
    for (const task of tasks) {
      const t = toPlain<Task>(task);
      notifications.push({
        id: `task-${t.id}`,
        type: "task",
        title: `Task due: ${t.title}`,
        message: t.contact,
        href: "/dashboard/calendar",
        createdAt: t.dueDate,
        read: new Date(t.dueDate).getTime() <= readAt,
      });
    }
  }

  return notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function markNotificationsRead(userId: string): Promise<string> {
  await dbConnect();
  const now = new Date().toISOString();
  await UserModel.updateOne(userQuery(userId), { $set: { notificationsReadAt: now } });
  return now;
}

// ── Reset tokens ───────────────────────────────────────────────────────────

export async function createResetToken(userId: string): Promise<{ token: string; userId: string; expiresAt: string }> {
  await dbConnect();
  await ResetTokenModel.deleteMany({ userId });
  const token = {
    token: crypto.randomUUID(),
    userId,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  };
  await ResetTokenModel.create(token);
  return token;
}

export async function getResetToken(token: string): Promise<{ token: string; userId: string; expiresAt: string } | undefined> {
  await dbConnect();
  const doc = await ResetTokenModel.findOne({ token });
  if (!doc) return undefined;
  const obj = toPlain<{ token: string; userId: string; expiresAt: string }>(doc);
  if (new Date(obj.expiresAt).getTime() < Date.now()) return undefined;
  return obj;
}

export async function deleteResetToken(token: string): Promise<void> {
  await dbConnect();
  await ResetTokenModel.deleteOne({ token });
}

// ── Leads ──────────────────────────────────────────────────────────────────

export async function getLeadById(id: string, ownerId: string): Promise<Lead | undefined> {
  await dbConnect();
  const doc = await LeadModel.findOne({ id, ownerId, deletedAt: null });
  return doc ? toPlain<Lead>(doc) : undefined;
}

let usersMigrated = false;
async function ensureUsersHaveId() {
  if (usersMigrated) return;
  usersMigrated = true;
  try {
    const rawUsers = await UserModel.find({
      $or: [{ id: { $exists: false } }, { id: null }, { id: "" }],
    });
    for (const u of rawUsers) {
      const stringId = String(u._id);
      await UserModel.updateOne(
        { _id: u._id },
        {
          $set: {
            id: stringId,
            ...(u.createdAt && !isNaN(new Date(u.createdAt).getTime())
              ? {}
              : { createdAt: new Date().toISOString() }),
          },
        }
      );
    }
  } catch (err) {
    console.error("[ensureUsersHaveId] Migration error:", err);
  }
}

export async function getAllUsers(): Promise<User[]> {
  await dbConnect();
  await ensureUsersHaveId();
  const docs = await UserModel.find({}).lean();
  return docs.map((d) => {
    const u = toPlain<User>(d);
    if (!u.createdAt || isNaN(new Date(u.createdAt).getTime())) {
      u.createdAt = new Date().toISOString();
    }
    return u;
  });
}

export async function deleteUser(id: string): Promise<boolean> {
  await dbConnect();
  const filter = userQuery(id);
  const res = await UserModel.deleteOne(filter);
  return (res.deletedCount ?? 0) > 0;
}

export async function getAllLeads(includeDeleted: boolean = true): Promise<Lead[]> {
  await dbConnect();
  const filter = includeDeleted ? {} : { deletedAt: null };
  const docs = await LeadModel.find(filter).sort({ createdAt: -1 }).lean();
  return docs.map((d) => {
    const l = toPlain<Lead>(d);
    if (l.deletedAt) {
      l.stage = "Trash";
    } else {
      l.stage = normalizeStage(l.stage);
    }
    return l;
  });
}

export async function getLeadsByOwner(ownerId: string, includeDeleted: boolean = true): Promise<Lead[]> {
  await dbConnect();
  const filter = includeDeleted ? { ownerId } : { ownerId, deletedAt: null };
  const docs = await LeadModel.find(filter).sort({ createdAt: -1 }).lean();
  return docs.map((d) => {
    const l = toPlain<Lead>(d);
    if (l.deletedAt) {
      l.stage = "Trash";
    } else {
      l.stage = normalizeStage(l.stage);
    }
    return l;
  });
}

// ── Lead Activity Logging ──────────────────────────────────────────────────

export async function logLeadActivity(
  activity: Omit<LeadActivity, "id" | "timestamp"> & { timestamp?: string }
): Promise<LeadActivity> {
  try {
    await dbConnect();
    const entry: LeadActivity = {
      ...activity,
      id: crypto.randomUUID(),
      timestamp: activity.timestamp || new Date().toISOString(),
    };
    await LeadActivityModel.create(entry);
    return entry;
  } catch (err) {
    console.error("[audit] Failed to log lead activity:", err);
    return {
      ...activity,
      id: crypto.randomUUID(),
      timestamp: activity.timestamp || new Date().toISOString(),
    };
  }
}

export async function getLeadActivities(filter?: {
  since?: string;
  until?: string;
  leadId?: string;
  type?: LeadActivityType;
  ownerId?: string;
  limit?: number;
}): Promise<LeadActivity[]> {
  await dbConnect();
  const query: Record<string, any> = {};
  if (filter?.since || filter?.until) {
    query.timestamp = {};
    if (filter.since) query.timestamp.$gte = filter.since;
    if (filter.until) query.timestamp.$lte = filter.until;
  }
  if (filter?.leadId) query.leadId = filter.leadId;
  if (filter?.type) query.type = filter.type;
  if (filter?.ownerId) query.ownerId = filter.ownerId;
  const limit = filter?.limit ?? 500;
  const docs = await LeadActivityModel.find(query).sort({ timestamp: -1 }).limit(limit);
  return docs.map((d) => toPlain<LeadActivity>(d));
}

const isAdminId = (id?: string) => !id || id === "admin" || id === "__admin__";

/** True when a lead is being handed to a different user. Such a lead starts again at Initial Contact, whatever stage it was in. */
export function changesOwner(prev: { ownerId?: string }, toId?: string): boolean {
  return !!toId && toId !== prev.ownerId && !(isAdminId(toId) && isAdminId(prev.ownerId));
}

/** For an existing lead the import screen gives to someone else: records it and returns the fields that restart it. */
async function handOver(prev: Lead, toId: string) {
  if (!changesOwner(prev, toId)) return {};
  await logAssignment(prev, { ...prev, ownerId: toId }, "admin");
  return { stage: "Initial Contact" as const, deletedAt: null };
}

async function ownerName(id?: string): Promise<string> {
  if (isAdminId(id)) return "Admin";
  return (await getUserById(id!))?.name ?? "Unknown user"; // isAdminId covers a missing id
}

/** History of who moved which lead to whom. Called by both update functions, so every manual reassignment is covered. */
async function logAssignment(prev: Lead | undefined, updated: Lead, byId: string): Promise<void> {
  if (!prev || !changesOwner(prev, updated.ownerId)) return;
  const [fromName, toName, byName] = await Promise.all([ownerName(prev.ownerId), ownerName(updated.ownerId), ownerName(byId)]);
  await logLeadActivity({
    type: "lead_assigned",
    leadId: updated.id,
    leadName: updated.name,
    channel: updated.channel,
    ownerId: updated.ownerId,
    ownerName: toName,
    fromName,
    byName,
    previousStage: prev.stage,
    newStage: "Initial Contact", // see changesOwner
    phone: updated.phone,
    details: `${byName} reassigned from ${fromName} to ${toName} (${prev.stage} → Initial Contact)`,
  });
  if (byId !== updated.ownerId) queueAlert({ id: updated.id, name: updated.name, channel: updated.channel, ownerId: updated.ownerId, byName, fromName });
}

export async function getLeadByWhatsappId(ownerId: string, whatsappId: string): Promise<Lead | undefined> {
  await dbConnect();
  const doc = await LeadModel.findOne({ ownerId, whatsappId, deletedAt: null });
  return doc ? toPlain<Lead>(doc) : undefined;
}

export async function createLead(lead: Omit<Lead, "id" | "createdAt">): Promise<Lead> {
  await dbConnect();
  const now = new Date().toISOString();
  const newLead: Lead = {
    ...lead,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
    confirmedAt: ((lead.stage as string) === "Visa Success" || (lead.stage as string) === "Confirmed") ? now : null,
  };
  await LeadModel.create(newLead);

  // Auto-log new lead activity
  logLeadActivity({
    type: "new_lead",
    leadId: newLead.id,
    leadName: newLead.name,
    channel: newLead.channel,
    ownerId: newLead.ownerId,
    newStage: newLead.stage,
    value: newLead.value,
    phone: newLead.phone,
    email: newLead.email,
    details: `New lead created via ${newLead.channel || "CRM"} in stage "${newLead.stage}"`,
  }).catch((err) => console.error("[audit] createLead log error:", err));

  queueAlert(newLead);

  if ((newLead.stage as string) === "Visa Success" || (newLead.stage as string) === "Confirmed") {
    logLeadActivity({
      type: "lead_confirmed",
      leadId: newLead.id,
      leadName: newLead.name,
      channel: newLead.channel,
      ownerId: newLead.ownerId,
      newStage: "Visa Success",
      value: newLead.value,
      phone: newLead.phone,
      email: newLead.email,
      details: `Lead created directly in Visa Success stage (Value: ${newLead.value || 0})`,
    }).catch((err) => console.error("[audit] lead_confirmed log error:", err));
  }

  return newLead;
}

export async function updateLead(
  id: string,
  ownerId: string,
  updates: Partial<Pick<Lead,
    "stage" | "value" | "name" | "channel" | "platform" | "campaign" | "adset" | "adName" | "formName" | "email" | "secondaryEmail" | "phone" | "color" | "notes" | "formNotes" |
    "city" | "state" | "neetStatus" | "preferredCountry" | "preferredUniversity1" | "preferredUniversity2" | "assignAgent" | "ownerId" |
    "assignedBranchId" | "assignedBranchName" |
    "firstPayment" | "secondPayment" | "thirdPaymentAmount" | "otcAmount" | "totalServiceCharge" | "tuitionFee" | "hostelFee" |
    "companyName" | "designation" | "yearlyVolume" | "rateOfferedCN" | "rateOfferedCard" | "rateOfferedTTDD" | "nextFollowUp" | "feedback" | "clientVisitStatus"
  >>
): Promise<Lead | undefined> {
  await dbConnect();
  const prevDoc = await LeadModel.findOne({ id, ownerId });
  const prev = prevDoc ? toPlain<Lead>(prevDoc) : undefined;

  if (prev && changesOwner(prev, updates.ownerId)) updates = { ...updates, stage: "Initial Contact" };

  const now = new Date().toISOString();
  const setUpdates: Record<string, any> = { ...updates, updatedAt: now };
  // A moved reminder is due to be emailed again.
  if (updates.stage === "Trash") {
    setUpdates.deletedAt = now;
  } else if (updates.stage && prev?.deletedAt) {
    setUpdates.deletedAt = null;
  }
  if (((updates.stage as string) === "Visa Success" || (updates.stage as string) === "Confirmed") && (prev?.stage as string) !== "Visa Success" && (prev?.stage as string) !== "Confirmed") {
    setUpdates.confirmedAt = now;
  }

  const doc = await LeadModel.findOneAndUpdate({ id, ownerId }, { $set: setUpdates }, { returnDocument: "after" });
  if (!doc) return undefined;
  const updated = toPlain<Lead>(doc);
  await logAssignment(prev, updated, ownerId); // ownerId here is the signed-in user doing the change

  if (prev && updates.stage && updates.stage !== prev.stage) {
    logLeadActivity({
      type: "stage_change",
      leadId: updated.id,
      leadName: updated.name,
      channel: updated.channel,
      ownerId: updated.ownerId,
      previousStage: prev.stage,
      newStage: updates.stage,
      value: updated.value,
      phone: updated.phone,
      email: updated.email,
      details: `Stage updated from "${prev.stage}" to "${updates.stage}"`,
    }).catch((err) => console.error("[audit] stage_change log error:", err));

    if (((updates.stage as string) === "Visa Success" || (updates.stage as string) === "Confirmed") && (prev.stage as string) !== "Visa Success" && (prev.stage as string) !== "Confirmed") {
      logLeadActivity({
        type: "lead_confirmed",
        leadId: updated.id,
        leadName: updated.name,
        channel: updated.channel,
        ownerId: updated.ownerId,
        previousStage: prev.stage,
        newStage: "Confirmed",
        value: updated.value,
        phone: updated.phone,
        email: updated.email,
        details: `Lead reached Confirmed milestone! (Value: ${updated.value || 0})`,
      }).catch((err) => console.error("[audit] lead_confirmed log error:", err));
    }
  } else if (prev) {
    logLeadActivity({
      type: "lead_updated",
      leadId: updated.id,
      leadName: updated.name,
      channel: updated.channel,
      ownerId: updated.ownerId,
      newStage: updated.stage,
      value: updated.value,
      phone: updated.phone,
      email: updated.email,
      details: `Lead details updated`,
    }).catch((err) => console.error("[audit] lead_updated log error:", err));
  }

  return updated;
}

export async function permanentlyDeleteLead(id: string, ownerId: string): Promise<boolean> {
  await dbConnect();
  const res = await LeadModel.deleteOne({ id, ownerId });
  return (res.deletedCount ?? 0) > 0;
}

export async function permanentlyDeleteLeadAdmin(id: string): Promise<boolean> {
  await dbConnect();
  const res = await LeadModel.deleteOne({ id });
  return (res.deletedCount ?? 0) > 0;
}

export async function deleteLead(id: string, ownerId: string): Promise<void> {
  await dbConnect();
  const doc = await LeadModel.findOneAndUpdate(
    { id, ownerId },
    { $set: { deletedAt: new Date().toISOString(), stage: "Trash" } },
    { returnDocument: "after" }
  );
  if (doc) {
    const l = toPlain<Lead>(doc);
    logLeadActivity({
      type: "lead_deleted",
      leadId: l.id,
      leadName: l.name,
      channel: l.channel,
      ownerId: l.ownerId,
      previousStage: l.stage,
      newStage: "Trash",
      details: `Lead moved to trash`,
    }).catch((err) => console.error("[audit] deleteLead log error:", err));
  }
}

export async function getLeadByIdAdmin(id: string): Promise<Lead | undefined> {
  await dbConnect();
  const doc = await LeadModel.findOne({ id });
  if (!doc) return undefined;
  const l = toPlain<Lead>(doc);
  l.stage = normalizeStage(l.stage);
  return l;
}

export async function updateLeadAdmin(
  id: string,
  updates: Partial<Pick<Lead,
    "ownerId" | "stage" | "value" | "name" | "channel" | "platform" | "campaign" | "adset" | "adName" | "formName" | "email" | "secondaryEmail" | "phone" | "color" | "notes" | "formNotes" |
    "city" | "state" | "neetStatus" | "preferredCountry" | "preferredUniversity1" | "preferredUniversity2" | "assignAgent" |
    "assignedBranchId" | "assignedBranchName" |
    "firstPayment" | "secondPayment" | "thirdPaymentAmount" | "otcAmount" | "totalServiceCharge" | "tuitionFee" | "hostelFee" |
    "companyName" | "designation" | "yearlyVolume" | "rateOfferedCN" | "rateOfferedCard" | "rateOfferedTTDD" | "nextFollowUp" | "feedback" | "clientVisitStatus"
  >>
): Promise<Lead | undefined> {
  await dbConnect();
  const prevDoc = await LeadModel.findOne({ id });
  const prev = prevDoc ? toPlain<Lead>(prevDoc) : undefined;

  if (prev && changesOwner(prev, updates.ownerId)) updates = { ...updates, stage: "Initial Contact" };

  const now = new Date().toISOString();
  const setUpdates: Record<string, any> = { ...updates, updatedAt: now };
  // A moved reminder is due to be emailed again.
  if (updates.stage === "Trash") {
    setUpdates.deletedAt = now;
  } else if (updates.stage && prev?.deletedAt) {
    setUpdates.deletedAt = null;
  }
  if (((updates.stage as string) === "Visa Success" || (updates.stage as string) === "Confirmed") && (prev?.stage as string) !== "Visa Success" && (prev?.stage as string) !== "Confirmed") {
    setUpdates.confirmedAt = now;
  }

  const doc = await LeadModel.findOneAndUpdate({ id }, { $set: setUpdates }, { returnDocument: "after" });
  if (!doc) return undefined;
  const updated = toPlain<Lead>(doc);
  await logAssignment(prev, updated, "admin");

  if (prev && updates.stage && updates.stage !== prev.stage) {
    logLeadActivity({
      type: "stage_change",
      leadId: updated.id,
      leadName: updated.name,
      channel: updated.channel,
      ownerId: updated.ownerId,
      previousStage: prev.stage,
      newStage: updates.stage,
      value: updated.value,
      phone: updated.phone,
      email: updated.email,
      details: `Admin updated stage from "${prev.stage}" to "${updates.stage}"`,
    }).catch((err) => console.error("[audit] admin stage_change log error:", err));

    if (((updates.stage as string) === "Visa Success" || (updates.stage as string) === "Confirmed") && (prev.stage as string) !== "Visa Success" && (prev.stage as string) !== "Confirmed") {
      logLeadActivity({
        type: "lead_confirmed",
        leadId: updated.id,
        leadName: updated.name,
        channel: updated.channel,
        ownerId: updated.ownerId,
        previousStage: prev.stage,
        newStage: "Visa Success",
        value: updated.value,
        phone: updated.phone,
        email: updated.email,
        details: `Lead confirmed via Admin (Value: ${updated.value || 0})`,
      }).catch((err) => console.error("[audit] admin lead_confirmed log error:", err));
    }
  } else if (prev) {
    logLeadActivity({
      type: "lead_updated",
      leadId: updated.id,
      leadName: updated.name,
      channel: updated.channel,
      ownerId: updated.ownerId,
      newStage: updated.stage,
      value: updated.value,
      phone: updated.phone,
      email: updated.email,
      details: `Admin updated lead details`,
    }).catch((err) => console.error("[audit] admin lead_updated log error:", err));
  }

  return updated;
}

export async function deleteLeadAdmin(id: string): Promise<Lead | undefined> {
  await dbConnect();
  const doc = await LeadModel.findOneAndUpdate(
    { id },
    { $set: { deletedAt: new Date().toISOString(), stage: "Trash" } },
    { returnDocument: "after" }
  );
  if (doc) {
    const l = toPlain<Lead>(doc);
    logLeadActivity({
      type: "lead_deleted",
      leadId: l.id,
      leadName: l.name,
      channel: l.channel,
      ownerId: l.ownerId,
      previousStage: l.stage,
      newStage: "Trash",
      details: `Admin moved lead to trash`,
    }).catch((err) => console.error("[audit] deleteLeadAdmin log error:", err));
    return l;
  }
  return undefined;
}

export async function restoreLeadAdmin(id: string): Promise<Lead | undefined> {
  await dbConnect();
  const doc = await LeadModel.findOneAndUpdate({ id }, { $set: { deletedAt: null, stage: "Initial Contact" } }, { returnDocument: "after" });
  if (doc) {
    const l = toPlain<Lead>(doc);
    l.stage = normalizeStage(l.stage);
    logLeadActivity({
      type: "stage_change",
      leadId: l.id,
      leadName: l.name,
      channel: l.channel,
      ownerId: l.ownerId,
      previousStage: "Closed",
      newStage: "Initial Contact",
      details: `Admin restored lead to Initial Contact stage`,
    }).catch((err) => console.error("[audit] restoreLeadAdmin log error:", err));
    return l;
  }
  return undefined;
}

export async function restoreLead(id: string, ownerId: string): Promise<Lead | undefined> {
  await dbConnect();
  const doc = await LeadModel.findOneAndUpdate({ id, ownerId }, { $set: { deletedAt: null, stage: "Initial Contact" } }, { returnDocument: "after" });
  if (doc) {
    const l = toPlain<Lead>(doc);
    l.stage = normalizeStage(l.stage);
    logLeadActivity({
      type: "stage_change",
      leadId: l.id,
      leadName: l.name,
      channel: l.channel,
      ownerId: l.ownerId,
      previousStage: "Closed",
      newStage: "Initial Contact",
      details: `Lead restored to Initial Contact stage`,
    }).catch((err) => console.error("[audit] restoreLead log error:", err));
    return l;
  }
  return undefined;
}

export async function getDeletedLeads(): Promise<Lead[]> {
  await dbConnect();
  const docs = await LeadModel.find({ $or: [{ deletedAt: { $ne: null } }, { stage: "Closed" }] }).sort({ createdAt: -1 });
  return docs.map((d) => toPlain<Lead>(d));
}

export async function getDeletedLeadsByOwner(ownerId: string): Promise<Lead[]> {
  await dbConnect();
  const docs = await LeadModel.find({ ownerId, $or: [{ deletedAt: { $ne: null } }, { stage: "Closed" }] }).sort({ createdAt: -1 });
  return docs.map((d) => toPlain<Lead>(d));
}

// ── Contacts ───────────────────────────────────────────────────────────────

export async function getContactsByOwner(ownerId: string): Promise<Contact[]> {
  await dbConnect();
  const docs = await ContactModel.find({ ownerId });
  return docs.map((d) => toPlain<Contact>(d));
}

export async function getAllContacts(): Promise<Contact[]> {
  await dbConnect();
  const docs = await ContactModel.find({});
  return docs.map((d) => toPlain<Contact>(d));
}

export async function createContact(contact: Omit<Contact, "id" | "createdAt">): Promise<Contact> {
  await dbConnect();
  const newContact: Contact = { ...contact, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  await ContactModel.create(newContact);
  return newContact;
}

export async function updateContact(
  id: string,
  ownerId: string,
  updates: Partial<Pick<Contact, "name" | "company" | "email" | "phone" | "channel" | "tags">>
): Promise<Contact | undefined> {
  await dbConnect();
  const doc = await ContactModel.findOneAndUpdate({ id, ownerId }, { $set: updates }, { returnDocument: "after" });
  return doc ? toPlain<Contact>(doc) : undefined;
}

export async function deleteContact(id: string, ownerId: string): Promise<void> {
  await dbConnect();
  await ContactModel.deleteOne({ id, ownerId });
}

// ── Conversations ──────────────────────────────────────────────────────────

let dummyConversationsCleaned = false;
async function cleanDummyConversations() {
  if (dummyConversationsCleaned) return;
  dummyConversationsCleaned = true;
  try {
    await ConversationModel.deleteMany({ name: { $in: ["Ananya Sharma", "Rohan Verma", "Priya Patel"] } });
  } catch {}
}

export async function getAllConversations(): Promise<Conversation[]> {
  await dbConnect();
  await cleanDummyConversations();
  const [docs, users] = await Promise.all([
    ConversationModel.find({}).sort({ updatedAt: -1 }).lean(),
    UserModel.find({}).lean(),
  ]);
  const userMap = new Map<string, { name: string; email: string }>();
  users.forEach((u) => {
    userMap.set(u.id, { name: u.name, email: u.email });
  });

  return docs.map((d) => {
    const conv = toPlain<Conversation>(d);
    const u = userMap.get(conv.ownerId);
    return {
      ...conv,
      ownerName: u?.name || "Agent",
      ownerEmail: u?.email || "",
    };
  });
}

export async function getConversationsByOwner(ownerId: string): Promise<Conversation[]> {
  await dbConnect();
  await cleanDummyConversations();
  const docs = await ConversationModel.find({ ownerId }).sort({ updatedAt: -1 }).lean();
  return docs.map((d) => toPlain<Conversation>(d));
}

export async function getConversationById(id: string, ownerId?: string, isAdmin?: boolean): Promise<Conversation | undefined> {
  await dbConnect();
  const filter = isAdmin ? { id } : { id, ownerId };
  const doc = await ConversationModel.findOne(filter);
  if (!doc) return undefined;
  const conv = toPlain<Conversation>(doc);
  if (isAdmin) {
    const user = await UserModel.findOne(userQuery(conv.ownerId));
    if (user) {
      conv.ownerName = user.name;
      conv.ownerEmail = user.email;
    }
  }
  return conv;
}

export async function getConversationByWhatsappId(ownerId: string, whatsappId: string): Promise<Conversation | undefined> {
  await dbConnect();
  const doc = await ConversationModel.findOne({ ownerId, whatsappId });
  return doc ? toPlain<Conversation>(doc) : undefined;
}

export async function createConversation(conversation: Omit<Conversation, "id">): Promise<Conversation> {
  await dbConnect();
  const newConversation: Conversation = { ...conversation, id: crypto.randomUUID() };
  await ConversationModel.create(newConversation);
  return newConversation;
}

export async function getMessagesByConversation(conversationId: string, ownerId?: string, isAdmin?: boolean): Promise<Message[]> {
  await dbConnect();
  const filter = isAdmin ? { conversationId } : { conversationId, ownerId };
  const docs = await MessageModel.find(filter).sort({ createdAt: 1 });
  return docs.map((d) => toPlain<Message>(d));
}

export async function createMessage(conversationId: string, ownerId: string, from: "me" | "them", text: string, isAdmin?: boolean): Promise<Message | undefined> {
  await dbConnect();
  const filter = isAdmin ? { id: conversationId } : { id: conversationId, ownerId };
  const conversation = await ConversationModel.findOne(filter);
  if (!conversation) return undefined;

  const messageOwnerId = isAdmin ? conversation.ownerId : ownerId;

  const message: Message = {
    id: crypto.randomUUID(),
    conversationId,
    ownerId: messageOwnerId,
    from,
    text,
    createdAt: new Date().toISOString(),
  };
  await MessageModel.create(message);

  conversation.preview = text;
  conversation.updatedAt = message.createdAt;
  if (from === "them") {
    conversation.unread += 1;
  } else {
    conversation.unread = 0;
  }
  await conversation.save();

  return message;
}

export async function markConversationRead(id: string, ownerId?: string, isAdmin?: boolean): Promise<void> {
  await dbConnect();
  const filter = isAdmin ? { id } : { id, ownerId };
  await ConversationModel.updateOne(filter, { $set: { unread: 0 } });
}


// ── Tasks ──────────────────────────────────────────────────────────────────

export async function getTasksByOwner(ownerId: string): Promise<Task[]> {
  await dbConnect();
  const docs = await TaskModel.find({ ownerId }).sort({ dueDate: 1 }).lean();
  return docs.map((d) => toPlain<Task>(d));
}

export async function getAllTasks(): Promise<Task[]> {
  await dbConnect();
  const docs = await TaskModel.find({}).sort({ dueDate: 1 }).lean();
  return docs.map((d) => toPlain<Task>(d));
}

export async function createTask(task: Omit<Task, "id">): Promise<Task> {
  await dbConnect();
  const newTask: Task = { ...task, id: crypto.randomUUID() };
  await TaskModel.create(newTask);
  return newTask;
}

export async function getTasksByLead(ownerId: string, leadId: string): Promise<Task[]> {
  await dbConnect();
  const docs = await TaskModel.find({ ownerId, leadId }).sort({ dueDate: 1 });
  return docs.map((d) => toPlain<Task>(d));
}

export async function updateTask(
  id: string,
  ownerId: string,
  updates: Partial<Pick<Task, "title" | "contact" | "type" | "dueDate" | "done" | "leadId" | "leadName">>
): Promise<Task | undefined> {
  await dbConnect();
  const doc = await TaskModel.findOneAndUpdate({ id, ownerId }, { $set: updates }, { returnDocument: "after" });
  return doc ? toPlain<Task>(doc) : undefined;
}

export async function updateTaskAdmin(
  id: string,
  updates: Partial<Pick<Task, "title" | "contact" | "type" | "dueDate" | "done" | "leadId" | "leadName">>
): Promise<Task | undefined> {
  await dbConnect();
  const doc = await TaskModel.findOneAndUpdate({ id }, { $set: updates }, { returnDocument: "after" });
  return doc ? toPlain<Task>(doc) : undefined;
}

export async function deleteTask(id: string, ownerId: string): Promise<void> {
  await dbConnect();
  await TaskModel.deleteOne({ id, ownerId });
}

export async function deleteTaskAdmin(id: string): Promise<void> {
  await dbConnect();
  await TaskModel.deleteOne({ id });
}

// ── Team members ───────────────────────────────────────────────────────────

export async function getTeamMembers(ownerId: string): Promise<TeamMember[]> {
  await dbConnect();
  const docs = await TeamMemberModel.find({ ownerId });
  return docs.map((d) => toPlain<TeamMember>(d));
}

export async function createTeamMember(member: Omit<TeamMember, "id">): Promise<TeamMember> {
  await dbConnect();
  const newMember: TeamMember = { ...member, id: crypto.randomUUID() };
  await TeamMemberModel.create(newMember);
  return newMember;
}

export async function deleteTeamMember(id: string, ownerId: string): Promise<void> {
  await dbConnect();
  await TeamMemberModel.deleteOne({ id, ownerId });
}

// ── Website Leads (from edufin.com) ────────────────────────────────────────

export async function getWebsiteLeads(): Promise<WebsiteLead[]> {
  await dbConnect();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const docs = await WebsiteLeadModel.find().sort({ createdAt: -1 }).limit(500).lean() as any[];
  return docs.map((d) => ({
    id: String(d._id),
    name: d.name ?? "",
    mobile: d.mobile ?? "",
    state: d.state,
    neetStatus: d.neetStatus,
    budget: d.budget,
    preferredCountry: d.preferredCountry,
    remarks: d.remarks,
    source: d.source,
    createdAt: d.createdAt instanceof Date ? d.createdAt.toISOString() : String(d.createdAt ?? ""),
  }));
}

// ── Seed sample data ───────────────────────────────────────────────────────

export async function seedAccountData(_ownerId: string): Promise<void> {
  // Seeding disabled
  return;
}

// ── FXPertise Forex & Marketplace DB Helpers ─────────────────────────────

let branchesSeeded = false;
async function seedDefaultBranches() {
  if (branchesSeeded) return;
  branchesSeeded = true;
  try {
    // One-time migration fallback for legacy users created prior to branch selection
    await UserModel.updateMany(
      { $or: [{ branchId: { $exists: false } }, { branchId: null }, { branchId: "" }], email: { $regex: /mouparna/i } },
      { $set: { branchId: "br-kolkata-01", branchName: "Kolkata Branch" } }
    );
    await UserModel.updateMany(
      { $or: [{ branchId: { $exists: false } }, { branchId: null }, { branchId: "" }], email: { $regex: /sheeba/i } },
      { $set: { branchId: "br-delhi-01", branchName: "Delhi NCR Branch" } }
    );

    const defaultBranches = [
      {
        id: "br-delhi-01",
        name: "Delhi NCR Branch",
        city: "Delhi NCR",
        address: "Inner Circle, Connaught Place, New Delhi 110001",
        phone: "+91 98100 11223",
        email: "delhi@edufinservices.com",
        kycStatus: "verified",
        status: "active",
        walletBalance: 180000,
        createdAt: new Date().toISOString(),
      },
      {
        id: "br-kolkata-01",
        name: "Kolkata Branch",
        city: "Kolkata",
        address: "Park Street / Salt Lake Sector V, Kolkata 700016",
        phone: "+91 98300 55443",
        email: "kolkata@edufinservices.com",
        kycStatus: "verified",
        status: "active",
        walletBalance: 150000,
        createdAt: new Date().toISOString(),
      },
    ];

    for (const b of defaultBranches) {
      const existing = await BranchModel.findOne({ id: b.id }).lean();
      if (!existing) {
        await BranchModel.create(b).catch(() => {});
      } else if (existing.name !== b.name) {
        await BranchModel.updateOne({ id: b.id }, { $set: { name: b.name, city: b.city } }).catch(() => {});
      }
    }
  } catch (err) {
    console.error("[seedDefaultBranches] Error:", err);
  }
}

export async function getAllBranches() {
  await dbConnect();
  await seedDefaultBranches();

  const docs = await BranchModel.find({
    $or: [
      { id: "br-delhi-01" },
      { id: "br-kolkata-01" },
      { city: { $regex: /delhi/i } },
      { city: { $regex: /kolkata/i } },
    ],
  }).lean();
  return docs.map((d) => toPlain(d));
}

export async function getUsersByBranch(branchCityOrKey: string): Promise<User[]> {
  await dbConnect();
  const lower = branchCityOrKey.toLowerCase().trim();
  const isKolkata = lower.includes("kolkata");
  const isDelhi = lower.includes("delhi");

  const allUsers = await getAllUsers();
  return allUsers.filter((u) => {
    const bId = (u.branchId || "").toLowerCase();
    const bName = (u.branchName || "").toLowerCase();
    const comp = (u.company || "").toLowerCase();
    const email = (u.email || "").toLowerCase();
    const name = (u.name || "").toLowerCase();

    if (isKolkata) {
      return (
        bId.includes("kolkata") ||
        bName.includes("kolkata") ||
        comp.includes("kolkata") ||
        (!u.branchId && (email.includes("mouparna") || name.includes("mouparna")))
      );
    }
    if (isDelhi) {
      return (
        bId.includes("delhi") ||
        bName.includes("delhi") ||
        comp.includes("delhi") ||
        (!u.branchId && (email.includes("sheeba") || name.includes("sheeba")))
      );
    }
    return false;
  });
}

export async function getNextRoundRobinUser(): Promise<User | undefined> {
  await dbConnect();
  const allUsers = await getAllUsers();

  // Prefer counselor users (role === "user" or default).
  // Filter out any user whose lead directing is paused.
  let eligibleUsers = allUsers.filter(
    (u) => !u.isLeadPaused && ((u as any).role === "user" || !(u as any).role)
  );

  if (eligibleUsers.length === 0) {
    eligibleUsers = allUsers.filter((u) => !u.isLeadPaused);
  }

  // If only 1 user exists in CRM (e.g. Komal Jha), she receives all leads directly
  if (eligibleUsers.length === 1) {
    return eligibleUsers[0];
  }

  // When new users/counselors are created, rotate leads evenly via atomic round-robin counter
  if (eligibleUsers.length > 1) {
    const updatedSettings = await AdminSettingsModel.findOneAndUpdate(
      { id: "admin_settings" },
      { $inc: { metaRoundRobinIndex: 1 } },
      { upsert: true, returnDocument: "after" }
    );

    const counter = Math.abs((updatedSettings as any)?.metaRoundRobinIndex || 0);
    const idx = counter % eligibleUsers.length;
    return eligibleUsers[idx];
  }

  // Fallback if all users are paused: return first user so lead is not dropped
  if (allUsers.length > 0) return allUsers[0];
  return undefined;
}

export async function getNextBranchUserRoundRobin(branchCityOrKey: string): Promise<User | undefined> {
  await dbConnect();
  const lower = (branchCityOrKey || "").toLowerCase().trim();
  const isKolkata = lower.includes("kolkata");
  const isDelhi = lower.includes("delhi");

  const branchUsers = await getUsersByBranch(branchCityOrKey);
  // Filter out users who have paused lead directing
  const activeBranchUsers = branchUsers.filter((u) => !u.isLeadPaused);

  if (activeBranchUsers.length === 1) {
    return activeBranchUsers[0];
  }

  if (activeBranchUsers.length > 1) {
    const fieldToInc = isKolkata ? "kolkataRoundRobinIndex" : "delhiRoundRobinIndex";
    const updatedSettings = await AdminSettingsModel.findOneAndUpdate(
      { id: "admin_settings" },
      { $inc: { [fieldToInc]: 1 } },
      { upsert: true, returnDocument: "after" }
    );

    const idx = Math.abs((updatedSettings as any)?.[fieldToInc] || 0) % activeBranchUsers.length;
    return activeBranchUsers[idx];
  }

  // Fallback to global user round-robin
  return getNextRoundRobinUser();
}

export async function getBranchById(id: string) {
  await dbConnect();
  const doc = await BranchModel.findOne({ id });
  return doc ? toPlain(doc) : null;
}

export async function createOrUpdateBranch(branchData: {
  id?: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  status?: "active" | "suspended";
}) {
  await dbConnect();
  const id = branchData.id || `br-${branchData.city.toLowerCase().replace(/[^a-z0-9]/g, "-").slice(0, 10)}-${Date.now().toString().slice(-4)}`;
  const updated = await BranchModel.findOneAndUpdate(
    { id },
    {
      $set: {
        ...branchData,
        id,
        updatedAt: new Date().toISOString(),
      },
      $setOnInsert: {
        createdAt: new Date().toISOString(),
        kycStatus: "verified",
        walletBalance: 100000,
        margins: {},
      },
    },
    { upsert: true, returnDocument: "after" }
  );
  return toPlain(updated);
}

export async function updateBranchMargins(branchId: string, margins: Record<string, { buyMargin: number; sellMargin: number }>) {
  await dbConnect();
  await BranchModel.updateOne({ id: branchId }, { $set: { margins } });
}

export async function createForexOrder(orderData: Partial<Lead>) {
  await dbConnect();
  const id = `fx-${crypto.randomUUID().slice(0, 8)}`;
  const newOrder = {
    ...orderData,
    id,
    ownerId: orderData.ownerId || "public-user",
    createdAt: new Date().toISOString(),
    stage: orderData.stage || "Initial",
    value: orderData.sourceAmount || 1000,
    channel: orderData.channel || "WhatsApp",
  };
  const doc = await LeadModel.create(newOrder);
  queueAlert({ id: newOrder.id, name: newOrder.name || "Website order", channel: newOrder.channel, ownerId: newOrder.ownerId });
  return doc.toObject();
}

export async function getAllCorporates() {
  await dbConnect();
  const docs = await CorporateModel.find();
  return docs.map((d) => d.toObject());
}

export async function createCorporateRequest(data: { companyName: string; hodEmail: string; city: string; monthlyLimitINR: number }) {
  await dbConnect();
  const id = `corp-${crypto.randomUUID().slice(0, 8)}`;
  const doc = await CorporateModel.create({
    id,
    ...data,
    usedAmountINR: 0,
    verificationStatus: "pending",
    createdAt: new Date().toISOString(),
  });
  return doc.toObject();
}

export async function getSimPlans(country?: string) {
  await dbConnect();
  const query = country ? { country: new RegExp(country, "i") } : {};
  const docs = await SimPlanModel.find(query);

  if (docs.length === 0) {
    const seedPlans = [
      { id: "sim-usa-1", country: "United States", planName: "USA Unlimited 30 Days", dataAllowance: "Unlimited 5G", validityDays: 30, priceINR: 2499, provider: "AT&T Partner" },
      { id: "sim-uk-1", country: "United Kingdom", planName: "UK & Europe 12GB", dataAllowance: "12 GB 4G/5G", validityDays: 30, priceINR: 1899, provider: "O2 Europe" },
      { id: "sim-uae-1", country: "United Arab Emirates", planName: "Dubai Tourist Pass 10GB", dataAllowance: "10 GB 5G + 100 Mins", validityDays: 15, priceINR: 2199, provider: "du Dubai" },
      { id: "sim-sg-1", country: "Singapore", planName: "SG & SEA 20GB", dataAllowance: "20 GB High Speed", validityDays: 14, priceINR: 1499, provider: "Singtel" },
    ];
    await SimPlanModel.insertMany(seedPlans);
    return seedPlans;
  }

  return docs.map((d) => d.toObject());
}

export type AdminSettings = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role?: string;
  company?: string;
  companyWebsite?: string;
  companyIndustry?: string;
  companyTimezone?: string;
  passwordHash?: string;
  metaRoundRobinIndex?: number;
  globalRoundRobinIndex?: number;
  metaPageAccessToken?: string;
  metaSystemUserToken?: string;
  metaPageId?: string;
  metaPageName?: string;
  metaVerifyToken?: string;
};

export async function getAdminSettings(): Promise<AdminSettings> {
  await dbConnect();
  let doc = await AdminSettingsModel.findOne({ id: "admin_settings" });
  if (!doc) {
    const adminEmail = process.env.ADMIN_EMAIL || "admin@edufinservices.com";
    doc = await AdminSettingsModel.create({
      id: "admin_settings",
      name: "Administrator",
      email: adminEmail,
      phone: "+91 98765 43210",
      role: "Super Admin",
      company: "EduFin Services Pvt. Ltd.",
      companyWebsite: "https://edufinservices.com",
      companyIndustry: "Education & Admissions CRM",
      companyTimezone: "Asia/Kolkata (IST)",
    });
  }
  return toPlain<AdminSettings>(doc);
}

export async function updateAdminSettings(updates: Record<string, any>): Promise<AdminSettings> {
  await dbConnect();
  await AdminSettingsModel.updateOne(
    { id: "admin_settings" },
    { $set: updates },
    { upsert: true }
  );
  return getAdminSettings();
}

// ── Imported / Excel Leads ────────────────────────────────────────────────

export async function getImportedLeads(filter?: { status?: string }): Promise<ImportedLead[]> {
  await dbConnect();
  const query: Record<string, any> = {};
  if (filter?.status && filter.status !== "all") {
    query.status = filter.status;
  }
  const docs = await ImportedLeadModel.find(query).sort({ uploadedAt: -1 });
  return docs.map((d) => toPlain<ImportedLead>(d));
}

export async function getExistingLeadContacts(): Promise<{ phones: string[]; emails: string[] }> {
  await dbConnect();
  const [crmLeads, importedLeads] = await Promise.all([
    LeadModel.find({}).select("phone whatsappId email").lean(),
    ImportedLeadModel.find({}).select("phone email rawPhone").lean(),
  ]);

  const phoneSet = new Set<string>();
  const emailSet = new Set<string>();

  for (const l of crmLeads) {
    if (l.phone) {
      const p = String(l.phone).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) phoneSet.add(p);
    }
    if ((l as any).whatsappId) {
      const p = String((l as any).whatsappId).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) phoneSet.add(p);
    }
    if (l.email && typeof l.email === "string" && l.email.includes("@")) {
      emailSet.add(l.email.trim().toLowerCase());
    }
  }

  for (const l of importedLeads) {
    if (l.phone) {
      const p = String(l.phone).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) phoneSet.add(p);
    }
    if ((l as any).rawPhone) {
      const p = String((l as any).rawPhone).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) phoneSet.add(p);
    }
    if (l.email && typeof l.email === "string" && l.email.includes("@")) {
      emailSet.add(l.email.trim().toLowerCase());
    }
  }

  return {
    phones: Array.from(phoneSet),
    emails: Array.from(emailSet),
  };
}

export async function createImportedLeads(
  leads: Array<Omit<ImportedLead, "id" | "uploadedAt" | "status">>
): Promise<{ created: ImportedLead[]; skippedCount: number; duplicates: string[] }> {
  await dbConnect();
  const now = new Date().toISOString();

  // 1. Fetch ALL existing phones and emails from CRM leads (active + trash) and Imported leads
  const [existingCrmLeads, existingImported] = await Promise.all([
    LeadModel.find({}).select("phone whatsappId email name stage deletedAt").lean(),
    ImportedLeadModel.find({}).select("phone email rawPhone name").lean(),
  ]);

  const existingPhoneSet = new Set<string>();
  const existingEmailSet = new Set<string>();
  const trashPhoneSet = new Set<string>();
  const trashEmailSet = new Set<string>();

  for (const l of existingCrmLeads) {
    const isTrash = Boolean(l.deletedAt || l.stage === "Trash" || l.stage === "Closed");
    if (l.phone) {
      const p = String(l.phone).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) {
        existingPhoneSet.add(p);
        if (isTrash) trashPhoneSet.add(p);
      }
    }
    if ((l as any).whatsappId) {
      const p = String((l as any).whatsappId).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) {
        existingPhoneSet.add(p);
        if (isTrash) trashPhoneSet.add(p);
      }
    }
    if (l.email && typeof l.email === "string" && l.email.includes("@")) {
      const e = l.email.trim().toLowerCase();
      existingEmailSet.add(e);
      if (isTrash) trashEmailSet.add(e);
    }
  }

  for (const l of existingImported) {
    if (l.phone) {
      const p = String(l.phone).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) existingPhoneSet.add(p);
    }
    if ((l as any).rawPhone) {
      const p = String((l as any).rawPhone).replace(/\D/g, "").slice(-10);
      if (p.length >= 7) existingPhoneSet.add(p);
    }
    if (l.email && typeof l.email === "string" && l.email.includes("@")) {
      existingEmailSet.add(l.email.trim().toLowerCase());
    }
  }

  // 2. Deduplicate within the incoming batch and against DB
  const seenInBatchPhones = new Set<string>();
  const seenInBatchEmails = new Set<string>();
  const seenInBatchKeys = new Set<string>();

  const docsToInsert: any[] = [];
  const duplicates: string[] = [];

  for (const lead of leads) {
    const cleanPhone = String(lead.phone || "").replace(/\D/g, "").slice(-10);
    const cleanEmail = lead.email && typeof lead.email === "string" && lead.email.includes("@")
      ? lead.email.trim().toLowerCase()
      : "";
    const cleanName = String(lead.name || "").toLowerCase().trim();
    const fallbackKey = cleanPhone || cleanEmail || cleanName;

    let isDuplicate = false;
    let duplicateReason = "";

    // 1. Phone match against DB (active or trash)
    if (cleanPhone && cleanPhone.length >= 7 && existingPhoneSet.has(cleanPhone)) {
      isDuplicate = true;
      duplicateReason = trashPhoneSet.has(cleanPhone)
        ? `Phone ${cleanPhone} already exists in CRM (Trash)`
        : `Phone ${cleanPhone} already in CRM / Queue`;
    }
    // 2. Email match against DB (active or trash)
    else if (cleanEmail && existingEmailSet.has(cleanEmail)) {
      isDuplicate = true;
      duplicateReason = trashEmailSet.has(cleanEmail)
        ? `Email ${cleanEmail} already exists in CRM (Trash)`
        : `Email ${cleanEmail} already in CRM / Queue`;
    }
    // 3. Duplicate within the same incoming batch
    else if (cleanPhone && cleanPhone.length >= 7 && seenInBatchPhones.has(cleanPhone)) {
      isDuplicate = true;
      duplicateReason = `Duplicate phone ${cleanPhone} in this file`;
    } else if (cleanEmail && seenInBatchEmails.has(cleanEmail)) {
      isDuplicate = true;
      duplicateReason = `Duplicate email ${cleanEmail} in this file`;
    } else if (fallbackKey && seenInBatchKeys.has(fallbackKey)) {
      isDuplicate = true;
      duplicateReason = `Duplicate entry "${lead.name}" in this file`;
    }

    if (isDuplicate) {
      // Backfill missing metadata / form answers on existing records
      if (cleanPhone && cleanPhone.length >= 7) {
        if (lead.formNotes) {
          const updateFields: Record<string, any> = { formNotes: lead.formNotes };
          if (lead.email) updateFields.email = lead.email;
          if (lead.city) updateFields.city = lead.city;
          if (lead.state) updateFields.state = lead.state;
          if (lead.neetStatus) updateFields.neetStatus = lead.neetStatus;
          if (lead.preferredCountry) updateFields.preferredCountry = lead.preferredCountry;
          if (lead.notes) updateFields.notes = lead.notes;
          if (lead.campaign) updateFields.campaign = lead.campaign;
          if (lead.adset) updateFields.adset = lead.adset;
          if (lead.adName) updateFields.adName = lead.adName;
          if (lead.formName) updateFields.formName = lead.formName;

          await ImportedLeadModel.updateMany(
            {
              phone: { $regex: cleanPhone },
              $or: [{ formNotes: "" }, { formNotes: null }, { formNotes: { $exists: false } }],
            },
            { $set: updateFields }
          );

          await LeadModel.updateMany(
            {
              phone: { $regex: cleanPhone },
              $or: [{ formNotes: "" }, { formNotes: null }, { formNotes: { $exists: false } }],
            },
            {
              $set: {
                ...updateFields,
                ...(lead.preferredCountry ? { services: [lead.preferredCountry], serviceType: lead.preferredCountry } : {}),
              },
            }
          );
        }

        if (lead.adName) {
          const adMetaUpdate: Record<string, any> = { adName: lead.adName };
          if (lead.adset) adMetaUpdate.adset = lead.adset;
          if (lead.campaign) adMetaUpdate.campaign = lead.campaign;
          if (lead.formName) adMetaUpdate.formName = lead.formName;
          const emptyAdFilter = {
            phone: { $regex: cleanPhone },
            $or: [{ adName: "" }, { adName: null }, { adName: { $exists: false } }],
          };
          await Promise.all([
            ImportedLeadModel.updateMany(emptyAdFilter, { $set: adMetaUpdate }),
            LeadModel.updateMany(emptyAdFilter, { $set: adMetaUpdate }),
          ]);
        }
      }

      duplicates.push(`${lead.name} (${duplicateReason})`);
      continue;
    }

    // New lead: track in batch sets and existing sets
    if (cleanPhone && cleanPhone.length >= 7) {
      seenInBatchPhones.add(cleanPhone);
      existingPhoneSet.add(cleanPhone);
    }
    if (cleanEmail) {
      seenInBatchEmails.add(cleanEmail);
      existingEmailSet.add(cleanEmail);
    }
    if (fallbackKey) {
      seenInBatchKeys.add(fallbackKey);
    }

    docsToInsert.push({
      ...lead,
      id: crypto.randomUUID(),
      status: "pending",
      uploadedAt: now,
    });
  }

  if (docsToInsert.length === 0) {
    return { created: [], skippedCount: duplicates.length, duplicates };
  }

  const created = await ImportedLeadModel.insertMany(docsToInsert);
  return {
    created: created.map((d) => toPlain<ImportedLead>(d)),
    skippedCount: duplicates.length,
    duplicates,
  };
}

export async function assignImportedLead(
  id: string,
  userId: string,
  userName: string
): Promise<{ importedLead: ImportedLead; lead: Lead } | null> {
  await dbConnect();
  const doc = await ImportedLeadModel.findOne({ id });
  if (!doc) return null;

  const imp = toPlain<ImportedLead>(doc);
  const now = new Date().toISOString();

  // Check if lead already exists in CRM by phone to prevent duplicates
  const cleanP = String(imp.phone || "").replace(/\D/g, "").slice(-10);
  let targetLead: Lead | null = null;
  if (cleanP && cleanP.length >= 7) {
    const existing = await LeadModel.findOne({
      phone: { $regex: cleanP },
    });
    if (existing) {
      targetLead = toPlain<Lead>(existing);
      await LeadModel.updateOne(
        { id: existing.id },
        {
          $set: {
            ownerId: userId,
            assignAgent: userName,
            ...(await handOver(targetLead, userId)),
            ...(imp.formNotes && !existing.formNotes ? { formNotes: imp.formNotes } : {}),
            ...(imp.email && !existing.email ? { email: imp.email } : {}),
            ...(imp.city && !existing.city ? { city: imp.city } : {}),
            ...(imp.state && !existing.state ? { state: imp.state } : {}),
            ...(imp.campaign && !existing.campaign ? { campaign: imp.campaign } : {}),
            ...(imp.adset && !existing.adset ? { adset: imp.adset } : {}),
            ...(imp.adName && !existing.adName ? { adName: imp.adName } : {}),
            ...(imp.formName && !existing.formName ? { formName: imp.formName } : {}),
            ...(imp.preferredCountry && (!existing.services || existing.services.length === 0)
              ? { services: [imp.preferredCountry], serviceType: imp.preferredCountry }
              : {}),
          },
        }
      );
    }
  }

  // Create lead in CRM with initial stage if not already present
  if (!targetLead) {
    const leadServices = imp.preferredCountry ? [imp.preferredCountry] : [];
    targetLead = await createLead({
      ownerId: userId,
      assignAgent: userName,
      name: imp.name,
      phone: imp.phone,
      email: imp.email || undefined,
      city: imp.city || undefined,
      state: imp.state || undefined,
      neetStatus: imp.neetStatus || undefined,
      preferredCountry: imp.preferredCountry || undefined,
      channel: (imp.channel as Channel) || "Facebook",
      platform: imp.platform || undefined,
      campaign: imp.campaign || undefined,
      adset: imp.adset || undefined,
      adName: imp.adName || undefined,
      formName: imp.formName || undefined,
      stage: "Initial Contact",
      value: 0,
      notes: (imp.notes && !imp.notes.toLowerCase().startsWith("campaign:") && !imp.notes.toLowerCase().startsWith("imported via")) ? imp.notes : "",
      formNotes: imp.formNotes || undefined,
      services: leadServices,
      serviceType: imp.preferredCountry || undefined,
    });
  }

  // Update ImportedLead record
  await ImportedLeadModel.updateOne(
    { id },
    {
      $set: {
        status: "assigned",
        assignedToUserId: userId,
        assignedToUserName: userName,
        assignedLeadId: targetLead.id,
        assignedAt: now,
      },
    }
  );

  const updatedImp = await ImportedLeadModel.findOne({ id });
  return {
    importedLead: toPlain<ImportedLead>(updatedImp!),
    lead: targetLead,
  };
}

export async function bulkAssignImportedLeads(
  ids: string[],
  userId: string,
  userName: string
): Promise<{ assignedCount: number; leads: Lead[] }> {
  await dbConnect();
  const docs = await ImportedLeadModel.find({ id: { $in: ids } });
  const leads: Lead[] = [];
  const now = new Date().toISOString();

  for (const doc of docs) {
    const imp = toPlain<ImportedLead>(doc);
    const cleanP = String(imp.phone || "").replace(/\D/g, "").slice(-10);
    let targetLead: Lead | null = null;

    if (cleanP && cleanP.length >= 7) {
      const existing = await LeadModel.findOne({
        phone: { $regex: cleanP },
      });
      if (existing) {
        targetLead = toPlain<Lead>(existing);
        await LeadModel.updateOne(
          { id: existing.id },
          {
            $set: {
              ownerId: userId,
              assignAgent: userName,
              ...(await handOver(targetLead, userId)),
              ...(imp.formNotes && !existing.formNotes ? { formNotes: imp.formNotes } : {}),
              ...(imp.email && !existing.email ? { email: imp.email } : {}),
              ...(imp.city && !existing.city ? { city: imp.city } : {}),
              ...(imp.state && !existing.state ? { state: imp.state } : {}),
              ...(imp.campaign && !existing.campaign ? { campaign: imp.campaign } : {}),
              ...(imp.adset && !existing.adset ? { adset: imp.adset } : {}),
              ...(imp.adName && !existing.adName ? { adName: imp.adName } : {}),
              ...(imp.formName && !existing.formName ? { formName: imp.formName } : {}),
              ...(imp.preferredCountry && (!existing.services || existing.services.length === 0)
                ? { services: [imp.preferredCountry], serviceType: imp.preferredCountry }
                : {}),
            },
          }
        );
      }
    }

    if (!targetLead) {
      const leadServices = imp.preferredCountry ? [imp.preferredCountry] : [];
      targetLead = await createLead({
        ownerId: userId,
        assignAgent: userName,
        name: imp.name,
        phone: imp.phone,
        email: imp.email || undefined,
        city: imp.city || undefined,
        state: imp.state || undefined,
        neetStatus: imp.neetStatus || undefined,
        preferredCountry: imp.preferredCountry || undefined,
        channel: (imp.channel as Channel) || "Facebook",
        platform: imp.platform || undefined,
        campaign: imp.campaign || undefined,
        adset: imp.adset || undefined,
        adName: imp.adName || undefined,
        formName: imp.formName || undefined,
        stage: "Initial Contact",
        value: 0,
        notes: (imp.notes && !imp.notes.toLowerCase().startsWith("campaign:") && !imp.notes.toLowerCase().startsWith("imported via")) ? imp.notes : "",
        formNotes: imp.formNotes || undefined,
        services: leadServices,
        serviceType: imp.preferredCountry || undefined,
      });
    }

    leads.push(targetLead);

    await ImportedLeadModel.updateOne(
      { id: imp.id },
      {
        $set: {
          status: "assigned",
          assignedToUserId: userId,
          assignedToUserName: userName,
          assignedLeadId: targetLead.id,
          assignedAt: now,
        },
      }
    );
  }

  return { assignedCount: leads.length, leads };
}

export async function distributeImportedLeads(
  ids: string[],
  users: Array<{ id: string; name: string }>
): Promise<{ assignedCount: number; leads: Lead[] }> {
  if (!users.length || !ids.length) return { assignedCount: 0, leads: [] };
  await dbConnect();
  const docs = await ImportedLeadModel.find({ id: { $in: ids } });
  const leads: Lead[] = [];
  const now = new Date().toISOString();

  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    const user = users[i % users.length];
    const imp = toPlain<ImportedLead>(doc);
    const cleanP = String(imp.phone || "").replace(/\D/g, "").slice(-10);
    let targetLead: Lead | null = null;

    if (cleanP && cleanP.length >= 7) {
      const existing = await LeadModel.findOne({
        phone: { $regex: cleanP },
      });
      if (existing) {
        targetLead = toPlain<Lead>(existing);
        await LeadModel.updateOne(
          { id: existing.id },
          {
            $set: {
              ownerId: user.id,
              assignAgent: user.name,
              ...(await handOver(targetLead, user.id)),
              ...(imp.formNotes && !existing.formNotes ? { formNotes: imp.formNotes } : {}),
              ...(imp.email && !existing.email ? { email: imp.email } : {}),
              ...(imp.city && !existing.city ? { city: imp.city } : {}),
              ...(imp.state && !existing.state ? { state: imp.state } : {}),
              ...(imp.campaign && !existing.campaign ? { campaign: imp.campaign } : {}),
              ...(imp.adset && !existing.adset ? { adset: imp.adset } : {}),
              ...(imp.adName && !existing.adName ? { adName: imp.adName } : {}),
              ...(imp.formName && !existing.formName ? { formName: imp.formName } : {}),
              ...(imp.preferredCountry && (!existing.services || existing.services.length === 0)
                ? { services: [imp.preferredCountry], serviceType: imp.preferredCountry }
                : {}),
            },
          }
        );
      }
    }

    if (!targetLead) {
      const leadServices = imp.preferredCountry ? [imp.preferredCountry] : [];
      targetLead = await createLead({
        ownerId: user.id,
        assignAgent: user.name,
        name: imp.name,
        phone: imp.phone,
        email: imp.email || undefined,
        city: imp.city || undefined,
        state: imp.state || undefined,
        neetStatus: imp.neetStatus || undefined,
        preferredCountry: imp.preferredCountry || undefined,
        channel: (imp.channel as Channel) || "Facebook",
        platform: imp.platform || undefined,
        campaign: imp.campaign || undefined,
        adset: imp.adset || undefined,
        adName: imp.adName || undefined,
        formName: imp.formName || undefined,
        stage: "Initial Contact",
        value: 0,
        notes: (imp.notes && !imp.notes.toLowerCase().startsWith("campaign:") && !imp.notes.toLowerCase().startsWith("imported via")) ? imp.notes : "",
        formNotes: imp.formNotes || undefined,
        services: leadServices,
        serviceType: imp.preferredCountry || undefined,
      });
    }
    leads.push(targetLead);

    await ImportedLeadModel.updateOne(
      { id: imp.id },
      {
        $set: {
          status: "assigned",
          assignedToUserId: user.id,
          assignedToUserName: user.name,
          assignedLeadId: targetLead.id,
          assignedAt: now,
        },
      }
    );
  }

  return { assignedCount: leads.length, leads };
}

export async function deleteImportedLead(id: string): Promise<void> {
  await dbConnect();
  await ImportedLeadModel.deleteOne({ id });
}

export async function deleteImportedLeads(ids: string[]): Promise<number> {
  await dbConnect();
  const res = await ImportedLeadModel.deleteMany({ id: { $in: ids } });
  return res.deletedCount || 0;
}

// ── Automated Report Settings & Email Logs ─────────────────────────────────

export async function getReportSettings(): Promise<ReportSettings> {
  await dbConnect();
  let doc = await ReportSettingsModel.findOne({ id: "report_settings" });
  if (!doc) {
    doc = await ReportSettingsModel.create({
      id: "report_settings",
      dailyEnabled: true,
      weeklyEnabled: true,
      dailyReportTime: "20:00",
      weeklyReportDay: 0,
      lastDailySentAt: null,
      lastWeeklySentAt: null,
      recipientEmails: [],
      customRecipientEmail: "",
    });
  }
  const plain = toPlain<ReportSettings>(doc);
  // Ensure recipientEmails is an array of unique, trimmed email strings
  let emails: string[] = [];
  if (Array.isArray(plain.recipientEmails) && plain.recipientEmails.length > 0) {
    emails = plain.recipientEmails
      .flatMap((e) => (typeof e === "string" ? e.split(",") : []))
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 0 && e.includes("@"));
  }
  if (emails.length === 0 && plain.customRecipientEmail?.trim()) {
    emails = plain.customRecipientEmail
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.length > 0 && e.includes("@"));
  }
  plain.recipientEmails = Array.from(new Set(emails));
  return plain;
}

export function getRecipientsFromSettings(settings: ReportSettings): string[] {
  const list = (settings.recipientEmails ?? [])
    .flatMap((e) => (typeof e === "string" ? e.split(",") : []))
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.length > 0 && e.includes("@"));
  if (list.length === 0 && settings.customRecipientEmail?.trim()) {
    list.push(
      ...settings.customRecipientEmail
        .split(",")
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e.length > 0 && e.includes("@"))
    );
  }
  return Array.from(new Set(list));
}

export async function updateReportSettings(updates: Partial<ReportSettings>): Promise<ReportSettings> {
  await dbConnect();
  await ReportSettingsModel.updateOne(
    { id: "report_settings" },
    { $set: updates },
    { upsert: true }
  );
  return getReportSettings();
}

/**
 * Atomically claims the daily automated cron slot for today's IST schedule (slotKey).
 * Returns true if this invocation successfully acquired the lock, false if already claimed.
 */
export async function claimDailyCronSlot(slotKey: string): Promise<boolean> {
  await dbConnect();
  await getReportSettings();
  const res = await ReportSettingsModel.findOneAndUpdate(
    {
      id: "report_settings",
      lastDailyCronDate: { $ne: slotKey },
    },
    {
      $set: {
        lastDailyCronDate: slotKey,
        lastDailySentAt: new Date().toISOString(),
      },
    },
    { returnDocument: "after" }
  );
  return !!res;
}

/**
 * Atomically claims the weekly automated cron slot for this week's IST schedule (slotKey).
 * Returns true if this invocation successfully acquired the lock, false if already claimed.
 */
export async function claimWeeklyCronSlot(slotKey: string): Promise<boolean> {
  await dbConnect();
  await getReportSettings();
  const res = await ReportSettingsModel.findOneAndUpdate(
    {
      id: "report_settings",
      lastWeeklyCronDate: { $ne: slotKey },
    },
    {
      $set: {
        lastWeeklyCronDate: slotKey,
        lastWeeklySentAt: new Date().toISOString(),
      },
    },
    { returnDocument: "after" }
  );
  return !!res;
}

export async function logEmailReport(report: Omit<EmailReportLog, "id">): Promise<EmailReportLog> {
  await dbConnect();
  const entry: EmailReportLog = {
    ...report,
    id: crypto.randomUUID(),
  };
  await EmailReportLogModel.create(entry);
  return entry;
}

export async function getEmailReportLogs(limit = 50): Promise<EmailReportLog[]> {
  await dbConnect();
  const docs = await EmailReportLogModel.find().sort({ sentAt: -1 }).limit(limit);
  return docs.map((d) => toPlain<EmailReportLog>(d));
}

