import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { getLeadById, getLeadByIdAdmin, type LeadDocument } from "@/lib/db";
import { dbConnect } from "@/lib/mongoose";
import { getSession } from "@/lib/session";

const PROFILE_DOC_KEYS = [
  "passportUpload",
  "aadharUpload",
  "parentAadharUpload",
  "marksheet10Upload",
  "marksheet12Upload",
  "neetScorecardUpload",
  "visaPhotoUpload",
];

const MIME_BY_EXT: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".bmp": "image/bmp",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

function inferMimeType(fileName: string, fallback?: string): string {
  if (fallback && fallback !== "application/octet-stream") return fallback;
  const ext = path.extname(fileName).toLowerCase();
  return MIME_BY_EXT[ext] || fallback || "application/octet-stream";
}

function decodeDataField(raw: unknown): { buffer: Buffer; mimeType?: string } | null {
  if (!raw) return null;
  if (Buffer.isBuffer(raw)) return { buffer: raw };
  if (raw instanceof Uint8Array) return { buffer: Buffer.from(raw) };
  if (typeof (raw as any)?.buffer === "object" && (raw as any)._bsontype === "Binary") {
    return { buffer: Buffer.from((raw as any).buffer) };
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (trimmed.startsWith("data:")) {
      const commaIdx = trimmed.indexOf(",");
      if (commaIdx < 0) return null;
      const meta = trimmed.slice(5, commaIdx);
      const mimeType = meta.split(";")[0]?.trim() || undefined;
      const b64 = trimmed.slice(commaIdx + 1);
      if (!b64) return null;
      return { buffer: Buffer.from(b64, "base64"), mimeType };
    }
    if (!trimmed.startsWith("/") && !trimmed.startsWith("http")) {
      return { buffer: Buffer.from(trimmed, "base64") };
    }
  }
  return null;
}

function extractRelativePath(rawUrl: string): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith("/")) return rawUrl.split("?")[0];
  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
    try {
      return new URL(rawUrl).pathname;
    } catch {
      return null;
    }
  }
  return null;
}

function buildFileResponse(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  asDownload: boolean
) {
  const cleanName = path.basename(fileName || "document").replace(/"/g, "");
  const encoded = encodeURIComponent(cleanName).replace(/['()]/g, escape).replace(/\*/g, "%2A");
  const disposition = asDownload ? "attachment" : "inline";
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": mimeType,
      "Content-Disposition": `${disposition}; filename="${cleanName}"; filename*=UTF-8''${encoded}`,
      "Cache-Control": "private, max-age=300",
    },
  });
}

function collectLeadDocUrls(lead: any): Set<string> {
  const urls = new Set<string>();
  const addDoc = (d?: LeadDocument | null) => {
    if (d?.url) urls.add(d.url);
  };
  addDoc(lead.proposalDoc);
  addDoc(lead.registrationDoc);
  addDoc(lead.admissionLetter);
  addDoc(lead.invitationLetter);
  for (const arr of [
    lead.documents,
    lead.invoices,
    lead.otcInvoices,
    lead.thirdPaymentInvoices,
    lead.visaDocuments,
  ]) {
    if (Array.isArray(arr)) {
      for (const d of arr) addDoc(d);
    }
  }
  return urls;
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session?.userId && !session?.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await ctx.params;
  const lead = session.isAdmin
    ? await getLeadByIdAdmin(id)
    : await getLeadById(id, session.userId!);

  if (!lead) {
    return NextResponse.json({ error: "Lead not found." }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const urlParam = searchParams.get("url")?.trim() || "";
  const docKey = searchParams.get("docKey")?.trim() || "";
  const stepIndexStr = searchParams.get("stepIndex");
  const stepIndex = stepIndexStr != null && stepIndexStr !== "" ? Number(stepIndexStr) : null;
  const docName = searchParams.get("docName")?.trim() || "";
  const nameParam = searchParams.get("name")?.trim() || "";
  const asDownload = searchParams.get("download") === "1";

  const relPath = extractRelativePath(urlParam);
  const decodedRelPath = relPath ? decodeURIComponent(relPath) : null;
  const relFileName = decodedRelPath ? path.posix.basename(decodedRelPath) : "";
  const displayName = nameParam || docName || relFileName || "document";

  const conn = await dbConnect();
  const edufinDb = conn.connection.getClient().db("edufin");

  // 1. Check data: URI directly if present
  if (urlParam.startsWith("data:")) {
    const decoded = decodeDataField(urlParam);
    if (decoded?.buffer) {
      return buildFileResponse(
        decoded.buffer,
        displayName,
        inferMimeType(displayName, decoded.mimeType),
        asDownload
      );
    }
  }

  // 2. Check edufin.processes in MongoDB (website-uploaded docs carry base64 payloads here)
  const email = String(lead.email || lead.secondaryEmail || "").trim().toLowerCase();
  let proc: any = null;
  if (email) {
    const escEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    proc = await edufinDb.collection("processes").findOne({
      $or: [{ email }, { email: { $regex: new RegExp(`^${escEmail}$`, "i") } }],
    });
  }

  if (!proc && relPath) {
    const pathCandidates = Array.from(new Set([relPath, decodedRelPath].filter(Boolean)));
    proc = await edufinDb.collection("processes").findOne({
      $or: [
        ...PROFILE_DOC_KEYS.map((k) => ({ [`${k}.fileUrl`]: { $in: pathCandidates } })),
        { "docs.fileUrl": { $in: pathCandidates } },
      ],
    });
  }

  if (proc) {
    let matchedDoc: any = null;
    if (docKey && proc[docKey]) {
      matchedDoc = proc[docKey];
    }

    const processDocs: any[] = Array.isArray(proc.docs) ? proc.docs : [];
    const profileDocs: any[] = PROFILE_DOC_KEYS.map((k) => proc[k]).filter(Boolean);
    const allDocs = [...processDocs, ...profileDocs];

    if (!matchedDoc && relPath) {
      matchedDoc = allDocs.find(
        (d) =>
          d?.fileUrl === relPath ||
          d?.fileUrl === decodedRelPath ||
          (d?.fileUrl && decodeURIComponent(String(d.fileUrl)) === decodedRelPath)
      );
    }

    if (!matchedDoc && stepIndex != null && !Number.isNaN(stepIndex) && stepIndex >= 0) {
      matchedDoc = processDocs.find(
        (d) =>
          Number(d?.stepIndex) === stepIndex &&
          (!docName || String(d?.docName || "").toLowerCase() === docName.toLowerCase())
      );
    }

    if (!matchedDoc && docName) {
      matchedDoc = processDocs.find(
        (d) => String(d?.docName || "").toLowerCase() === docName.toLowerCase()
      );
    }

    if (!matchedDoc && (nameParam || relFileName)) {
      matchedDoc = allDocs.find(
        (d) =>
          (nameParam && d?.fileName === nameParam) ||
          (relFileName && d?.fileName === relFileName)
      );
    }

    if (matchedDoc) {
      const decoded = decodeDataField(matchedDoc.data);
      if (decoded?.buffer) {
        const finalName = matchedDoc.fileName || displayName;
        const mime = inferMimeType(finalName, decoded.mimeType || matchedDoc.mimeType);
        return buildFileResponse(decoded.buffer, finalName, mime, asDownload);
      }
    }
  }

  // 3. Check edufin.stored_files in MongoDB (CRM-uploaded & storage-synced docs)
  if (relPath) {
    const pathCandidates = Array.from(new Set([relPath, decodedRelPath].filter(Boolean)));
    const stored = await edufinDb.collection("stored_files").findOne({
      $or: [
        { relativeUrl: { $in: pathCandidates } },
        ...(relFileName ? [{ safeFileName: relFileName }] : []),
      ],
    });
    if (stored) {
      const decoded = decodeDataField(stored.data);
      if (decoded?.buffer) {
        const finalName = stored.fileName || displayName;
        const mime = inferMimeType(finalName, decoded.mimeType || stored.mimeType);
        return buildFileResponse(decoded.buffer, finalName, mime, asDownload);
      }
    }
  }

  // 4. Check CRM local public/uploads disk
  if (decodedRelPath && decodedRelPath.startsWith("/uploads/")) {
    const cleanRel = decodedRelPath.replace(/^\/+/, "");
    const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
    const targetPath = path.resolve(process.cwd(), "public", cleanRel);
    if (targetPath.startsWith(uploadsRoot + path.sep)) {
      try {
        const diskBuf = await fs.readFile(targetPath);
        return buildFileResponse(diskBuf, displayName, inferMimeType(displayName), asDownload);
      } catch {
        // Not on CRM local disk
      }
    }
  }

  // 5. Fallback: fetch remote URL if it is actually linked on this lead
  if (urlParam.startsWith("http://") || urlParam.startsWith("https://")) {
    const knownUrls = collectLeadDocUrls(lead);
    if (knownUrls.has(urlParam)) {
      try {
        const remoteRes = await fetch(urlParam, { redirect: "follow" });
        if (remoteRes.ok) {
          const contentType = remoteRes.headers.get("content-type") || "";
          if (!contentType.toLowerCase().includes("text/html")) {
            const buf = Buffer.from(await remoteRes.arrayBuffer());
            const mime = inferMimeType(displayName, contentType.split(";")[0]?.trim());
            return buildFileResponse(buf, displayName, mime, asDownload);
          }
        }
      } catch (err) {
        console.warn("[view-file] Remote fetch fallback failed:", err);
      }
    }
  }

  return NextResponse.json(
    {
      error: "File not found in storage or database.",
      file: displayName,
    },
    { status: 404 }
  );
}
