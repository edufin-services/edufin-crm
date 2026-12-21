import { NextRequest, NextResponse } from "next/server";
import { ALL_VALID_STAGES, CHANNELS, DEFAULT_REGISTRATION_SALE, normalizeStage } from "@/lib/constants";
import { createLead, getAllLeads, getLeadsByOwner } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const ownerId = request.nextUrl.searchParams.get("ownerId");
  let leads = ownerId ? await getLeadsByOwner(ownerId) : await getAllLeads();

  const q = request.nextUrl.searchParams.get("q")?.trim().toLowerCase();
  if (q) {
    leads = leads.filter((l) => l.name.toLowerCase().includes(q) || (l.phone && l.phone.includes(q)));
  }

  return NextResponse.json({ leads });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null);
  const { ownerId, name, channel, stage, phone, services, notes, city, state, value, adName, ad_name, adset, campaign, formName } = body ?? {};
  const cleanPhone = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
  const normStage = normalizeStage(stage);

  if (
    !ownerId || typeof ownerId !== "string" ||
    typeof name !== "string" || !name.trim() ||
    !CHANNELS.includes(channel) ||
    !ALL_VALID_STAGES.includes(stage as any) ||
    cleanPhone.length !== 10
  ) {
    return NextResponse.json({ error: "Please enter a valid agent, name, channel, stage, and 10-digit phone number." }, { status: 400 });
  }

  const parsedValue = typeof value === "number" ? value : Number(value);
  const resolvedValue =
    !Number.isNaN(parsedValue) && parsedValue > 0
      ? parsedValue
      : normStage === "Registration"
        ? DEFAULT_REGISTRATION_SALE
        : 0;

  const resolvedAdName = typeof adName === "string" ? adName.trim() : typeof ad_name === "string" ? ad_name.trim() : "";

  const lead = await createLead({
    ownerId,
    name: name.trim(),
    channel,
    value: resolvedValue,
    stage: normStage,
    phone: cleanPhone,
    services: Array.isArray(services) ? services : [],
    notes: typeof notes === "string" ? notes : "",
    city: typeof city === "string" ? city.trim() : undefined,
    state: typeof state === "string" ? state.trim() : undefined,
    adName: resolvedAdName || undefined,
    adset: typeof adset === "string" ? adset.trim() || undefined : undefined,
    campaign: typeof campaign === "string" ? campaign.trim() || undefined : undefined,
    formName: typeof formName === "string" ? formName.trim() || undefined : undefined,
  });

  return NextResponse.json({ lead });
}
