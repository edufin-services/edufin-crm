import { NextRequest, NextResponse } from "next/server";
import { getLeadById, getLeadByIdAdmin, type LeadDocument } from "@/lib/db";
import { LeadModel } from "@/lib/models";
import { dbConnect } from "@/lib/mongoose";
import { getSession } from "@/lib/session";

const PROFILE_DOC_MAP: Array<{ key: string; label: string }> = [
  { key: "passportUpload", label: "Passport" },
  { key: "aadharUpload", label: "Aadhar Card" },
  { key: "parentAadharUpload", label: "Parent's Aadhar Card" },
  { key: "marksheet10Upload", label: "10th Marksheet" },
  { key: "marksheet12Upload", label: "12th Marksheet" },
  { key: "neetScorecardUpload", label: "NEET Scorecard" },
  { key: "visaPhotoUpload", label: "Visa Photo" },
];

const VALID_PROFILE_KEYS = new Set(PROFILE_DOC_MAP.map((p) => p.key));

const WEBSITE_BASE_URL = (
  process.env.NEXT_PUBLIC_WEBSITE_URL ||
  process.env.WEBSITE_URL ||
  "https://edufinservices.com"
).replace(/\/+$/, "");

function resolveWebsiteUrl(doc: any, fallbackLabel: string): string {
  if (typeof doc?.fileUrl === "string" && doc.fileUrl.trim()) {
    const rel = doc.fileUrl.trim();
    return rel.startsWith("http") ? rel : `${WEBSITE_BASE_URL}/${rel.replace(/^\/+/, "")}`;
  }
  const raw = doc?.data || doc?.url;
  if (typeof raw === "string" && raw.trim()) {
    if (raw.startsWith("http")) return raw.trim();
    if (raw.startsWith("/")) return `${WEBSITE_BASE_URL}${raw}`;
  }
  return `${WEBSITE_BASE_URL}/uploads/${encodeURIComponent(doc?.fileName || fallbackLabel)}`;
}

async function getAuthorizedLeadAndProcess(id: string) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  const lead = session.isAdmin
    ? await getLeadByIdAdmin(id)
    : await getLeadById(id, session.userId!);
  if (!lead) {
    return { error: NextResponse.json({ error: "Lead not found." }, { status: 404 }) };
  }

  const conn = await dbConnect();
  const client = conn.connection.getClient();
  const edufinDb = client.db("edufin");
  const processesCol = edufinDb.collection("processes");

  const email = String(lead.email || lead.secondaryEmail || "").trim().toLowerCase();
  let proc: any = null;
  if (email) {
    const escEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    proc = await processesCol.findOne({
      $or: [{ email }, { email: { $regex: new RegExp(`^${escEmail}$`, "i") } }],
    });
  }

  return { lead, proc, processesCol };
}

function isRegPaymentName(name: any): boolean {
  const n = String(name || "").toLowerCase();
  return (
    n.includes("payment screenshot") ||
    n.includes("payment proof") ||
    n.includes("payment") ||
    n.includes("receipt") ||
    n.includes("slip")
  );
}

function isCrmIssuedName(name: any): boolean {
  const n = String(name || "").trim().toLowerCase();
  return (
    n === "admission letter" ||
    n === "invitation letter" ||
    n === "2nd installment receipt" ||
    n === "otc receipt" ||
    n === "visa charges receipt" ||
    n === "visa document"
  );
}

// Hydrate website-uploaded document labels & live statuses (backfills legacy unlabeled entries)
export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/api/leads/[id]/doc-status">
) {
  const { id } = await ctx.params;
  const ctxRes = await getAuthorizedLeadAndProcess(id);
  if ("error" in ctxRes) return ctxRes.error;

  const { lead, proc } = ctxRes;
  if (!proc) {
    return NextResponse.json({
      documents: lead.documents ?? [],
      registrationDoc: lead.registrationDoc ?? null,
      invoices: lead.invoices ?? [],
      otcInvoices: lead.otcInvoices ?? [],
      thirdPaymentInvoices: lead.thirdPaymentInvoices ?? [],
    });
  }

  const processDocs: any[] = Array.isArray(proc.docs) ? proc.docs : [];
  const profileWebsiteDocs: LeadDocument[] = [];
  const profileUrls = new Set<string>();
  const profileKeysSeen = new Set<string>();

  for (const item of PROFILE_DOC_MAP) {
    const pDoc = proc[item.key];
    if (!pDoc || !(pDoc.fileUrl || pDoc.data || pDoc.url || pDoc.fileName)) continue;
    const resolvedUrl = resolveWebsiteUrl(pDoc, item.label);
    profileUrls.add(resolvedUrl);
    profileKeysSeen.add(item.key);
    profileWebsiteDocs.push({
      name: pDoc.fileName || item.label,
      label: item.label,
      url: resolvedUrl,
      uploadedAt: pDoc.uploadedAt ? new Date(pDoc.uploadedAt).toISOString() : lead.createdAt,
      source: "website",
      docKey: item.key,
      stepIndex: -1,
      docName: item.label,
      status: pDoc.status || "submitted",
      rejectionReason: pDoc.rejectionReason || "",
    });
  }

  // Registration slip from process.docs step 0
  const regSlips = processDocs.filter(
    (d) => Number(d?.stepIndex) === 0 && isRegPaymentName(d?.docName)
  );
  const latestRegSlip = regSlips.length > 0 ? regSlips[regSlips.length - 1] : null;
  let nextRegDoc = lead.registrationDoc ?? null;
  const regSlipUrls = new Set(regSlips.map((s) => resolveWebsiteUrl(s, "Registration Payment Slip")));
  if (
    latestRegSlip &&
    (!nextRegDoc?.url ||
      !String(nextRegDoc.url).includes("/uploads/leads/"))
  ) {
    nextRegDoc = {
      name: latestRegSlip.fileName || latestRegSlip.docName || "Registration Payment Slip",
      label: "Registration Payment Slip",
      url: resolveWebsiteUrl(latestRegSlip, "Registration Payment Slip"),
      uploadedAt: latestRegSlip.uploadedAt
        ? new Date(latestRegSlip.uploadedAt).toISOString()
        : lead.createdAt,
      source: "website",
      stepIndex: 0,
      docName: latestRegSlip.docName || "Registration Payment Slip",
      status: latestRegSlip.status || "submitted",
      rejectionReason: latestRegSlip.rejectionReason || "",
    };
  }

  const toStepLeadDoc = (d: any, fallbackLabel: string): LeadDocument => ({
    name: d.fileName || d.docName || fallbackLabel,
    label: d.docName || fallbackLabel,
    url: resolveWebsiteUrl(d, fallbackLabel),
    uploadedAt: d.uploadedAt ? new Date(d.uploadedAt).toISOString() : lead.createdAt,
    source: "website",
    stepIndex: Number(d.stepIndex),
    docName: d.docName || fallbackLabel,
    status: d.status || "submitted",
    rejectionReason: d.rejectionReason || "",
  });

  const step2Docs = processDocs
    .filter((d) => Number(d?.stepIndex) === 3 && !isCrmIssuedName(d?.docName))
    .map((d) => toStepLeadDoc(d, "2nd Payment Proof"));
  const stepOtcDocs = processDocs
    .filter((d) => Number(d?.stepIndex) === 4 && !isCrmIssuedName(d?.docName))
    .map((d) => toStepLeadDoc(d, "OTC Payment Proof"));
  const step3Docs = processDocs
    .filter((d) => Number(d?.stepIndex) === 6 && !isCrmIssuedName(d?.docName))
    .map((d) => toStepLeadDoc(d, "Visa Charges Payment Proof"));
  const otherWebsiteStepDocs = processDocs
    .filter((d) => ![0, 3, 4, 6].includes(Number(d?.stepIndex)) && !isCrmIssuedName(d?.docName))
    .map((d) => toStepLeadDoc(d, d.docName || "Submitted Document"));

  // Preserve manual CRM-uploaded docs while replacing/deduping unlabeled legacy website copies
  const existingGeneral = Array.isArray(lead.documents) ? lead.documents : [];
  const manualGeneralDocs = existingGeneral.filter(
    (d) =>
      d.source !== "website" &&
      !d.docKey &&
      !profileUrls.has(d.url) &&
      !regSlipUrls.has(d.url) &&
      !(profileWebsiteDocs.some((pw) => pw.name === d.name && pw.uploadedAt === d.uploadedAt))
  );

  // Also strip unlabeled duplicates if count matches exact profile uploads from initial sync
  const dedupedManual = manualGeneralDocs.filter((d) => {
    if (!d.docKey && d.url?.includes("/uploads/") && !d.url.includes("/uploads/leads/")) {
      return false;
    }
    return true;
  });

  const nextDocuments = [...profileWebsiteDocs, ...otherWebsiteStepDocs, ...dedupedManual];

  const mergeArr = (existing: LeadDocument[] = [], incoming: LeadDocument[]) => {
    const out = [...existing.filter((e) => e.source !== "website")];
    for (const inc of incoming) {
      const idx = out.findIndex((o) => o.url === inc.url || (o.stepIndex === inc.stepIndex && o.docName === inc.docName));
      if (idx >= 0) out[idx] = inc;
      else out.push(inc);
    }
    return out;
  };

  const nextInvoices = mergeArr(lead.invoices, step2Docs);
  const nextOtcInvoices = mergeArr(lead.otcInvoices, stepOtcDocs);
  const nextThirdInvoices = mergeArr(lead.thirdPaymentInvoices, step3Docs);

  await LeadModel.updateOne(
    { id: lead.id },
    {
      $set: {
        documents: nextDocuments,
        ...(nextRegDoc ? { registrationDoc: nextRegDoc } : {}),
        invoices: nextInvoices,
        otcInvoices: nextOtcInvoices,
        thirdPaymentInvoices: nextThirdInvoices,
        updatedAt: new Date().toISOString(),
      },
    }
  );

  return NextResponse.json({
    documents: nextDocuments,
    registrationDoc: nextRegDoc,
    invoices: nextInvoices,
    otcInvoices: nextOtcInvoices,
    thirdPaymentInvoices: nextThirdInvoices,
  });
}

// Accept or Reject a website-uploaded document on CRM and sync status back to edufin.processes
export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/leads/[id]/doc-status">
) {
  const { id } = await ctx.params;
  const ctxRes = await getAuthorizedLeadAndProcess(id);
  if ("error" in ctxRes) return ctxRes.error;

  const { lead, proc, processesCol } = ctxRes;
  const body = await request.json().catch(() => null);
  const {
    action,
    field = "documents",
    docKey,
    stepIndex,
    docName,
    url,
    status,
    rejectionReason = "",
  } = body ?? {};

  const isWebsiteLeadDoc = (d: any) =>
    Boolean(
      d &&
        (d.source === "website" ||
          d.docKey ||
          (d.stepIndex !== undefined && d.stepIndex !== null))
    );

  // Bulk approve ALL website-uploaded documents on this lead & sync to edufin.processes
  if (action === "acceptAll") {
    const nowIso = new Date().toISOString();
    const approveArr = (arr: any) =>
      Array.isArray(arr)
        ? arr.map((d: any) =>
            isWebsiteLeadDoc(d) ? { ...d, status: "approved", rejectionReason: "" } : d
          )
        : [];

    const crmUpdate: Record<string, any> = {
      updatedAt: nowIso,
      documents: approveArr(lead.documents),
      invoices: approveArr(lead.invoices),
      otcInvoices: approveArr(lead.otcInvoices),
      thirdPaymentInvoices: approveArr(lead.thirdPaymentInvoices),
      visaDocuments: approveArr(lead.visaDocuments),
    };
    if (lead.registrationDoc && isWebsiteLeadDoc(lead.registrationDoc)) {
      crmUpdate.registrationDoc = {
        ...lead.registrationDoc,
        status: "approved",
        rejectionReason: "",
      };
    }

    await LeadModel.updateOne({ id: lead.id }, { $set: crmUpdate });

    if (proc) {
      const procSet: Record<string, any> = { updatedAt: new Date() };
      for (const item of PROFILE_DOC_MAP) {
        if (proc[item.key]) {
          procSet[`${item.key}.status`] = "approved";
          procSet[`${item.key}.rejectionReason`] = "";
        }
      }
      if (Array.isArray(proc.docs)) {
        const updatedProcDocs = proc.docs.map((d: any) => ({
          ...d,
          status: "approved",
          rejectionReason: "",
        }));
        procSet.docs = updatedProcDocs;

        const hasValidRegSlip = updatedProcDocs.some(
          (d: any) => Number(d.stepIndex) === 0 && isRegPaymentName(d.docName)
        );
        if (hasValidRegSlip && (proc.progressStep ?? 0) < 1) {
          procSet.progressStep = 1;
        }
      }
      await processesCol.updateOne({ _id: proc._id }, { $set: procSet });
    }

    return NextResponse.json({
      ok: true,
      ...crmUpdate,
    });
  }

  if (!["approved", "rejected", "submitted"].includes(status)) {
    return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
  }

  const cleanReason = status === "rejected" ? String(rejectionReason || "").trim() : "";
  const crmUpdate: Record<string, any> = { updatedAt: new Date().toISOString() };

  const matchesDoc = (d: any) =>
    (docKey && d.docKey === docKey) ||
    (stepIndex !== undefined &&
      docName &&
      Number(d.stepIndex) === Number(stepIndex) &&
      d.docName === docName) ||
    (url && d.url === url);

  if (field === "registrationDoc" && lead.registrationDoc) {
    crmUpdate.registrationDoc = {
      ...lead.registrationDoc,
      status,
      rejectionReason: cleanReason,
    };
  } else if (
    ["documents", "invoices", "otcInvoices", "thirdPaymentInvoices", "visaDocuments"].includes(field)
  ) {
    const arr = Array.isArray((lead as any)[field]) ? [...(lead as any)[field]] : [];
    const updatedArr = arr.map((d: any) =>
      matchesDoc(d) ? { ...d, status, rejectionReason: cleanReason } : d
    );
    crmUpdate[field] = updatedArr;
  } else {
    return NextResponse.json({ error: "Invalid document field." }, { status: 400 });
  }

  await LeadModel.updateOne({ id: lead.id }, { $set: crmUpdate });

  // Sync status back to edufin.processes
  if (proc) {
    if (docKey && VALID_PROFILE_KEYS.has(docKey) && proc[docKey]) {
      await processesCol.updateOne(
        { _id: proc._id },
        {
          $set: {
            [`${docKey}.status`]: status,
            [`${docKey}.rejectionReason`]: cleanReason,
            updatedAt: new Date(),
          },
        }
      );
    } else {
      const targetStep =
        field === "registrationDoc" ? 0 : stepIndex !== undefined ? Number(stepIndex) : undefined;
      const procDocs: any[] = Array.isArray(proc.docs) ? proc.docs : [];
      let matched = false;
      const updatedProcDocs = procDocs.map((d: any) => {
        const sameStep = targetStep === undefined || Number(d.stepIndex) === targetStep;
        const sameName = docName && String(d.docName || "").trim() === String(docName).trim();
        const sameUrl = url && resolveWebsiteUrl(d, d.docName || "") === url;
        if (sameStep && (sameName || sameUrl || (targetStep === 0 && isRegPaymentName(d.docName)))) {
          matched = true;
          return {
            ...d,
            status,
            rejectionReason: cleanReason,
          };
        }
        return d;
      });

      if (matched) {
        const procSet: Record<string, any> = {
          docs: updatedProcDocs,
          updatedAt: new Date(),
        };

        // If registration payment slip (step 0) is rejected and no accepted/submitted slip remains,
        // revert progressStep 1 -> 0 (unless university selection already happened) so Step 1 prompts reupload too
        if (targetStep === 0 && status === "rejected") {
          const anyValidRegSlip = updatedProcDocs.some(
            (d: any) =>
              Number(d.stepIndex) === 0 &&
              d.status !== "rejected" &&
              isRegPaymentName(d.docName)
          );
          if (!anyValidRegSlip && proc.progressStep === 1 && !proc.university1 && !proc.university2) {
            procSet.progressStep = 0;
          }
        } else if (targetStep === 0 && status === "approved" && (proc.progressStep ?? 0) < 1) {
          procSet.progressStep = 1;
        }

        await processesCol.updateOne({ _id: proc._id }, { $set: procSet });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    ...crmUpdate,
  });
}
