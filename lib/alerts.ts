import "server-only";
import { after } from "next/server";
import { buildAlerts, type AlertItem } from "./alert-text";
import { sendAlertEmail } from "./email";
import { PushTokenModel, UserModel } from "./models";
import { dbConnect } from "./mongoose";
import { parseServiceAccount, sendPush, type ServiceAccount } from "./push-fcm";

// The app re-registers on every launch; a phone silent for longer than a login session lasts is skipped.
const ACTIVE_MS = 30 * 24 * 60 * 60 * 1000;
const pending: AlertItem[] = [];

/** Tells the owner, by email and on their phone, about a new or reassigned lead. Never throws and never delays saving. */
export function queueAlert({ id, name, ownerId, channel, byName, fromName }: AlertItem) {
  pending.push({ id, name, ownerId, channel, byName, fromName });
  // after() runs once the response is sent, so everything saved by one request is grouped into one alert.
  // shortcut: the website's bulk assign saves one lead per request, so it alerts once per lead; add a bulk endpoint if that gets noisy.
  try { after(flush); } catch { setTimeout(flush, 1000); }
}

async function flush() {
  const items = pending.splice(0);
  if (!items.length) return;
  try {
    await dbConnect();
    const account = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
    for (const alert of buildAlerts(items)) {
      const user = await UserModel.findOne({ id: alert.ownerId }).lean<{ email?: string }>();
      const to = user?.email || process.env.ADMIN_EMAIL;
      const results = await Promise.allSettled([
        to ? sendAlertEmail(to, alert.subject, alert.lines) : null,
        account ? push(account, alert, !!user) : null,
      ]);
      for (const r of results) if (r.status === "rejected") console.error("[alerts]", r.reason);
    }
  } catch (err) {
    console.error("[alerts]", err);
  }
}

async function push(account: ServiceAccount, alert: ReturnType<typeof buildAlerts>[number], isUser: boolean) {
  // A new lead also rings admins' phones (they see every lead); a reassignment rings only the new owner.
  const who: Record<string, unknown>[] = isUser ? [{ userId: alert.ownerId }] : [{ isAdmin: true }];
  if (isUser && !alert.reassigned) who.push({ isAdmin: true });
  const devices = await PushTokenModel.find({ updatedAt: { $gte: new Date(Date.now() - ACTIVE_MS).toISOString() }, $or: who }).lean();
  const dead = await sendPush(account, devices.map((d) => d.token as string), { title: alert.title, message: alert.body, leadId: alert.leadId });
  if (dead.length) await PushTokenModel.deleteMany({ token: { $in: dead } });
}
