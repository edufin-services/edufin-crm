import "server-only";
import { after } from "next/server";
import { dbConnect } from "./mongoose";
import { PushTokenModel } from "./models";
import { parseServiceAccount, sendNewLead } from "./push-fcm";

// The app re-registers on every launch; a phone silent for longer than a login session lasts is skipped.
const ACTIVE_MS = 30 * 24 * 60 * 60 * 1000;

type NewLead = { id: string; name: string; channel?: string; ownerId: string };

async function notify(lead: NewLead) {
  const account = parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT);
  if (!account) return;
  await dbConnect();
  // Same visibility as GET /api/leads: admins see every lead, others only their own.
  const devices = await PushTokenModel.find({
    updatedAt: { $gte: new Date(Date.now() - ACTIVE_MS).toISOString() },
    $or: [{ isAdmin: true }, { userId: lead.ownerId }],
  }).lean();
  const dead = await sendNewLead(account, devices.map((d) => d.token as string), lead);
  if (dead.length) await PushTokenModel.deleteMany({ token: { $in: dead } });
}

// Never throws and never delays saving the lead.
// shortcut: one alert per lead, so a large sync alerts once for each; batch them if that gets noisy.
export function queueNewLeadPush(lead: NewLead) {
  const run = () => notify(lead).catch((err) => console.error("[push]", err));
  // after() keeps the request alive until the alert is sent; it throws outside a request (schedulers).
  try { after(run); } catch { void run(); }
}
