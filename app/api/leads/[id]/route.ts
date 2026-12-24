import { NextRequest, NextResponse } from "next/server";
import { ALL_VALID_STAGES, DEFAULT_REGISTRATION_SALE, STAGES, normalizeStage } from "@/lib/constants";
import { changesOwner, deleteLead, deleteLeadAdmin, getLeadById, getLeadByIdAdmin, getUserById, permanentlyDeleteLead, permanentlyDeleteLeadAdmin, updateLead, updateLeadAdmin } from "@/lib/db";
import { EMAIL_STAGES, sendStageEmail } from "@/lib/email";
import { getSession } from "@/lib/session";
import { syncLeadToWebsiteProcess } from "@/lib/website-sync";

export async function PATCH(request: NextRequest, ctx: RouteContext<"/api/leads/[id]">) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);
  const {
    name, value, stage, email, secondaryEmail, phone, color, notes, formNotes, services,
    city, state, neetStatus, preferredCountry, preferredUniversity1, preferredUniversity2, assignAgent, ownerId,
    adName, adset, campaign, formName,
    firstPayment, secondPayment, thirdPaymentAmount, otcAmount, totalServiceCharge, tuitionFee, hostelFee,
    companyName, designation, yearlyVolume, rateOfferedCN, rateOfferedCard, rateOfferedTTDD, nextFollowUp, feedback, clientVisitStatus,
  } = body ?? {};

  const updates: Partial<{
    name: string; value: number; stage: typeof STAGES[number];
    email: string; secondaryEmail: string; phone: string; color: string; notes: string; formNotes: string; reminderAt: string; services: string[];
    city: string; state: string; neetStatus: string; preferredCountry: string;
    preferredUniversity1: string; preferredUniversity2: string; assignAgent: string; ownerId: string;
    adName: string; adset: string; campaign: string; formName: string;
    firstPayment: number; secondPayment: number; thirdPaymentAmount: number;
    otcAmount: number; totalServiceCharge: number; tuitionFee: number; hostelFee: number;
    companyName: string; designation: string; yearlyVolume: number;
    rateOfferedCN: number; rateOfferedCard: number; rateOfferedTTDD: number;
    nextFollowUp: string; feedback: string; clientVisitStatus: string;
  }> = {};

  if (body?.reminderAt !== undefined) {
    updates.reminderAt = typeof body.reminderAt === "string" ? body.reminderAt : "";
  }

  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim()) return NextResponse.json({ error: "Invalid name." }, { status: 400 });
    updates.name = name.trim();
  }
  if (value !== undefined) {
    if (typeof value !== "number" || value < 0) return NextResponse.json({ error: "Invalid value." }, { status: 400 });
    updates.value = value;
  }
  if (email !== undefined) {
    updates.email = typeof email === "string" ? email.trim() : "";
  }
  if (secondaryEmail !== undefined) {
    updates.secondaryEmail = typeof secondaryEmail === "string" ? secondaryEmail.trim() : "";
  }
  if (phone !== undefined) {
    const digits = typeof phone === "string" ? phone.replace(/\D/g, "") : "";
    if (phone && digits.length !== 10) {
      return NextResponse.json({ error: "Phone number must be exactly 10 digits." }, { status: 400 });
    }
    updates.phone = digits;
  }
  if (color !== undefined) {
    updates.color = typeof color === "string" ? color.trim() : "";
  }
  if (notes !== undefined) {
    updates.notes = typeof notes === "string" ? notes : "";
  }
  if (formNotes !== undefined) {
    updates.formNotes = typeof formNotes === "string" ? formNotes : "";
  }
  if (services !== undefined && Array.isArray(services)) {
    updates.services = services;
  }
  if (city !== undefined) updates.city = typeof city === "string" ? city.trim() : "";
  if (state !== undefined) updates.state = typeof state === "string" ? state.trim() : "";
  if (neetStatus !== undefined) updates.neetStatus = typeof neetStatus === "string" ? neetStatus.trim() : "";
  if (body?.platform !== undefined) (updates as any).platform = typeof body.platform === "string" ? body.platform.trim() : "";
  if (preferredCountry !== undefined) updates.preferredCountry = typeof preferredCountry === "string" ? preferredCountry.trim() : "";
  if (preferredUniversity1 !== undefined) updates.preferredUniversity1 = typeof preferredUniversity1 === "string" ? preferredUniversity1.trim() : "";
  if (preferredUniversity2 !== undefined) updates.preferredUniversity2 = typeof preferredUniversity2 === "string" ? preferredUniversity2.trim() : "";
  const resolvedAdName = adName !== undefined ? adName : body?.ad_name;
  if (resolvedAdName !== undefined) updates.adName = typeof resolvedAdName === "string" ? resolvedAdName.trim() : "";
  if (adset !== undefined) updates.adset = typeof adset === "string" ? adset.trim() : "";
  if (campaign !== undefined) updates.campaign = typeof campaign === "string" ? campaign.trim() : "";
  if (formName !== undefined) updates.formName = typeof formName === "string" ? formName.trim() : "";
  if (assignAgent !== undefined) updates.assignAgent = typeof assignAgent === "string" ? assignAgent.trim() : "";
  if (ownerId !== undefined) {
    if (typeof ownerId !== "string" || !ownerId.trim()) return NextResponse.json({ error: "Invalid agent." }, { status: 400 });
    if (!session.isAdmin && ownerId !== session.userId && !await getUserById(ownerId)) {
      return NextResponse.json({ error: "Agent not found." }, { status: 404 });
    }
    updates.ownerId = ownerId;
  }
  if (firstPayment !== undefined && typeof firstPayment === "number") updates.firstPayment = firstPayment;
  if (secondPayment !== undefined && typeof secondPayment === "number") updates.secondPayment = secondPayment;
  if (thirdPaymentAmount !== undefined && typeof thirdPaymentAmount === "number") updates.thirdPaymentAmount = thirdPaymentAmount;
  if (otcAmount !== undefined && typeof otcAmount === "number") updates.otcAmount = otcAmount;
  if (totalServiceCharge !== undefined && typeof totalServiceCharge === "number") updates.totalServiceCharge = totalServiceCharge;
  if (tuitionFee !== undefined && typeof tuitionFee === "number") updates.tuitionFee = tuitionFee;
  if (hostelFee !== undefined && typeof hostelFee === "number") updates.hostelFee = hostelFee;

  if (companyName !== undefined) updates.companyName = typeof companyName === "string" ? companyName.trim() : "";
  if (designation !== undefined) updates.designation = typeof designation === "string" ? designation.trim() : "";
  if (yearlyVolume !== undefined) updates.yearlyVolume = Number(yearlyVolume) || 0;
  if (rateOfferedCN !== undefined) updates.rateOfferedCN = Number(rateOfferedCN) || 0;
  if (rateOfferedCard !== undefined) updates.rateOfferedCard = Number(rateOfferedCard) || 0;
  if (rateOfferedTTDD !== undefined) updates.rateOfferedTTDD = Number(rateOfferedTTDD) || 0;
  if (nextFollowUp !== undefined) updates.nextFollowUp = typeof nextFollowUp === "string" ? nextFollowUp : "";
  if (feedback !== undefined) updates.feedback = typeof feedback === "string" ? feedback : "";
  if (clientVisitStatus !== undefined) updates.clientVisitStatus = typeof clientVisitStatus === "string" ? clientVisitStatus : "Live";

  if (stage !== undefined) {
    if (!ALL_VALID_STAGES.includes(stage as any)) return NextResponse.json({ error: "Invalid stage." }, { status: 400 });

    const existing = session.isAdmin
      ? await getLeadByIdAdmin(id)
      : await getLeadById(id, session.userId!);
    if (!existing) return NextResponse.json({ error: "Lead not found." }, { status: 404 });

    const normStage = normalizeStage(stage);
    updates.stage = normStage;
    if (
      normStage === "Registration" &&
      !changesOwner(existing, updates.ownerId) && // a reassigned lead restarts, so no sale is added
      normalizeStage(existing.stage) !== "Registration" &&
      (updates.value === undefined || updates.value <= 0) &&
      (!existing.value || existing.value <= 0)
    ) {
      updates.value = DEFAULT_REGISTRATION_SALE;
    }

    const lead = session.isAdmin
      ? await updateLeadAdmin(id, updates)
      : await updateLead(id, session.userId!, updates);
    if (!lead) return NextResponse.json({ error: "Lead not found." }, { status: 404 });

    // Fire email (non-blocking)
    if (lead.stage === normStage && EMAIL_STAGES.has(normStage) && lead.email) {
      sendStageEmail(lead.name, lead.email, normStage).catch((err) =>
        console.error("[email] Stage email failed:", err)
      );
    }

    // Sync to student's process page on main website
    await syncLeadToWebsiteProcess(lead).catch((err) =>
      console.error("[website-sync] Error syncing lead stage to website:", err)
    );

    return NextResponse.json({ lead });
  }

  const lead = session.isAdmin
    ? await updateLeadAdmin(id, updates)
    : await updateLead(id, session.userId!, updates);
  if (!lead) return NextResponse.json({ error: "Lead not found." }, { status: 404 });

  // Sync to student's process page on main website
  await syncLeadToWebsiteProcess(lead).catch((err) =>
    console.error("[website-sync] Error syncing lead updates to website:", err)
  );

  return NextResponse.json({ lead });
}

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/leads/[id]">) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  const permanent = new URL(request.url).searchParams.get("permanent") === "true";
  if (permanent) {
    if (session.isAdmin) {
      await permanentlyDeleteLeadAdmin(id);
    } else {
      await permanentlyDeleteLead(id, session.userId!);
    }
    return NextResponse.json({ success: true, permanent: true });
  }
  if (session.isAdmin) {
    await deleteLeadAdmin(id);
  } else {
    await deleteLead(id, session.userId!);
  }
  return NextResponse.json({ success: true });
}
