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
    const document = await uploadLeadFile({
      file,
      folder: `leads/${id}`,
      prefix: "visa-doc",
    });

    lead.visaDocuments = [...(lead.visaDocuments ?? []), document];
    await lead.save();

    // Sync to student's process page
    await syncLeadToWebsiteProcess(lead).catch((err) =>
      console.error("[website-sync] Error syncing visa documents:", err)
    );

    return NextResponse.json({ document });
  } catch (err: any) {
    console.error("[visa-documents upload error]:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to upload visa document." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest, ctx: Ctx) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await ctx.params;
  const { url } = await request.json().catch(() => ({ url: null }));
  if (!url) return NextResponse.json({ error: "Missing url." }, { status: 400 });

  await dbConnect();
  const lead = await LeadModel.findOne(session.isAdmin ? { id } : { id, ownerId: session.userId });
  if (!lead) return NextResponse.json({ error: "Lead not found." }, { status: 404 });

  lead.visaDocuments = (lead.visaDocuments ?? []).filter((d: { url: string }) => d.url !== url);
  await lead.save();

  await deleteLeadFile(url);

  // Sync to student's process page
  await syncLeadToWebsiteProcess(lead).catch((err) =>
    console.error("[website-sync] Error syncing visa document deletion:", err)
  );

  return NextResponse.json({ success: true });
}
