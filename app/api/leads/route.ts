import { NextRequest, NextResponse } from "next/server";
import { ALL_VALID_STAGES, CHANNELS, DEFAULT_REGISTRATION_SALE, normalizeStage } from "@/lib/constants";
import { createLead, getAllLeads, getLeadsByOwner } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let leads = session.isAdmin ? await getAllLeads() : await getLeadsByOwner(session.userId!);

  const q = new URL(request.url).searchParams.get("q")?.trim().toLowerCase();
  if (q) {
    leads = leads.filter((l) => l.name.toLowerCase().includes(q));
  }

  return NextResponse.json({ leads });
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  const body = await request.json().catch(() => null);
  const ownerId = (session?.isAdmin && body?.ownerId) ? body.ownerId : (session?.userId || (session?.isAdmin ? "admin" : null));
  if (!ownerId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const {
    name, channel, platform, stage, phone, services, notes, email, value, city, state,
    neetStatus, preferredCountry, preferredUniversity1, preferredUniversity2,
    assignAgent, firstPayment, secondPayment, thirdPaymentAmount, otcAmount, totalServiceCharge,
    adName, ad_name, adset, campaign, formName,
  } = body ?? {};
  const cleanPhone = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
  const normStage = normalizeStage(stage);

  if (
    typeof name !== "string" || !name.trim() ||
    !CHANNELS.includes(channel) ||
    !ALL_VALID_STAGES.includes(stage as any) ||
    cleanPhone.length !== 10
  ) {
    return NextResponse.json({ error: "Please enter a valid name, channel, stage, and 10-digit phone number." }, { status: 400 });
  }

  const parsedValue = typeof value === "number" ? value : Number(value);
  const resolvedValue =
    !Number.isNaN(parsedValue) && parsedValue > 0
      ? parsedValue
      : normStage === "Registration"
        ? DEFAULT_REGISTRATION_SALE
        : 0;

  const lead = await createLead({
    ownerId,
    name: name.trim(),
    channel,
    platform: typeof platform === "string" ? platform.trim() : undefined,
    value: resolvedValue,
    stage: normStage,
    phone: cleanPhone,
    email: typeof email === "string" ? email.trim() : undefined,
    city: typeof city === "string" ? city.trim() : undefined,
    state: typeof state === "string" ? state.trim() : undefined,
    services: Array.isArray(services) ? services : [],
    notes: typeof notes === "string" ? notes : "",
    neetStatus: typeof neetStatus === "string" ? neetStatus : undefined,
    preferredCountry: typeof preferredCountry === "string" ? preferredCountry : undefined,
    preferredUniversity1: typeof preferredUniversity1 === "string" ? preferredUniversity1 : undefined,
    preferredUniversity2: typeof preferredUniversity2 === "string" ? preferredUniversity2 : undefined,
    assignAgent: typeof assignAgent === "string" ? assignAgent : undefined,
    adName: typeof adName === "string" ? adName.trim() || undefined : typeof ad_name === "string" ? ad_name.trim() || undefined : undefined,
    adset: typeof adset === "string" ? adset.trim() || undefined : undefined,
    campaign: typeof campaign === "string" ? campaign.trim() || undefined : undefined,
    formName: typeof formName === "string" ? formName.trim() || undefined : undefined,
    firstPayment: typeof firstPayment === "number" ? firstPayment : Number(firstPayment) || 0,
    secondPayment: typeof secondPayment === "number" ? secondPayment : Number(secondPayment) || 0,
    thirdPaymentAmount: typeof thirdPaymentAmount === "number" ? thirdPaymentAmount : Number(thirdPaymentAmount) || 0,
    otcAmount: typeof otcAmount === "number" ? otcAmount : Number(otcAmount) || 0,
    totalServiceCharge: typeof totalServiceCharge === "number" ? totalServiceCharge : Number(totalServiceCharge) || 0,
  });
  return NextResponse.json({ lead });
}
