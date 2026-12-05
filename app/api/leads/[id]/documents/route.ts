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

  const docs: { name: string; url: string; uploadedAt: string }[] = lead.documents ?? [];
  if (docs.length >= 10) {
    return NextResponse.json({ error: "Maximum 10 documents allowed per lead." }, { status: 400 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data." }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  if (!file) return NextResponse.json({ error: "No file provided." }, { status: 400 });

  try {
    const doc = await uploadLeadFile({
      file,
      folder: `leads/${id}`,
      prefix: "doc",
    });

    lead.documents = [...docs, doc];
    await lead.save();

    await syncLeadToWebsiteProcess(lead).catch((err) =>
      console.error("[website-sync] Error syncing generic document:", err)
    );

    return NextResponse.json({ document: doc });
  } catch (err: any) {
    console.error("[documents upload error]:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to upload document." },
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

  lead.documents = (lead.documents ?? []).filter((d: { url: string }) => d.url !== url);
  await lead.save();

  await deleteLeadFile(url);

  await syncLeadToWebsiteProcess(lead).catch((err) =>
    console.error("[website-sync] Error syncing generic document deletion:", err)
  );

  return NextResponse.json({ success: true });
}
