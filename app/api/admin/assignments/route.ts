import { NextResponse } from "next/server";
import { getLeadActivities } from "@/lib/db";
import { getSession } from "@/lib/session";

// Reassignment history, newest first (used by the mobile app; the website reads it on the Audit page).
export async function GET() {
  const session = await getSession();
  if (!session?.isAdmin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  return NextResponse.json({ assignments: await getLeadActivities({ type: "lead_assigned", limit: 300 }) });
}
