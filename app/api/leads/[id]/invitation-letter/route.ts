import { NextRequest, NextResponse } from "next/server";
import { dbConnect } from "@/lib/mongoose";
import { LeadModel } from "@/lib/models";
import { getSession } from "@/lib/session";
import { uploadLeadFile, deleteLeadFile } from "@/lib/storage";
import { syncLeadToWebsiteProcess } from "@/lib/website-sync";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, ctx: Ctx) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  await dbConnect();

  const lead = await LeadModel.findOne(session.isAdmin ? { id } : { id, ownerId: session.userId });
  if (!lead) return NextResponse.json({ error: "Lead not found." }, { status: 404 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "No file provided." }, { status: 400 });

  try {
    // Delete old file if exists
    if (lead.invitationLetter?.url) {
      await deleteLeadFile(lead.invitationLetter.url);
    }

    const invitationLetter = await uploadLeadFile({
      file,
      folder: `leads/${id}`,
      prefix: "invitation",
    });

    lead.invitationLetter = invitationLetter;
    await lead.save();

    // Sync to student's process page
    await syncLeadToWebsiteProcess(lead).catch((err) =>
      console.error("[website-sync] Error syncing invitation letter:", err)
    );

    return NextResponse.json({ invitationLetter });
  } catch (err: any) {
    console.error("[invitation-letter upload error]:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to upload invitation letter." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: NextRequest, ctx: Ctx) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  await dbConnect();

  const lead = await LeadModel.findOne(session.isAdmin ? { id } : { id, ownerId: session.userId });
  if (!lead) return NextResponse.json({ error: "Lead not found." }, { status: 404 });

  if (lead.invitationLetter?.url) {
    await deleteLeadFile(lead.invitationLetter.url);
  }

  lead.invitationLetter = null;
  await lead.save();

  // Sync removal to website
  await syncLeadToWebsiteProcess(lead).catch((err) =>
    console.error("[website-sync] Error syncing invitation letter removal:", err)
  );

  return NextResponse.json({ success: true });
}
