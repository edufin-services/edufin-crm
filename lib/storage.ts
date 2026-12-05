import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { dbConnect } from "@/lib/mongoose";

const WEBSITE_URL = (process.env.WEBSITE_URL || "https://edufinservices.com").replace(/\/+$/, "");
const STORAGE_UPLOAD_URL =
  process.env.STORAGE_UPLOAD_URL || `${WEBSITE_URL}/api/storage/upload`;
const STORAGE_SECRET_KEY = process.env.STORAGE_SECRET_KEY || "edufin_storage_secret_2026";
const MAX_MONGO_BYTES = 14 * 1024 * 1024;

async function persistFileToMongo(params: {
  relativeUrl: string;
  folder: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}) {
  if (params.buffer.length > MAX_MONGO_BYTES) return;
  try {
    const conn = await dbConnect();
    const db = conn.connection.getClient().db("edufin");
    await db.collection("stored_files").updateOne(
      { relativeUrl: params.relativeUrl },
      {
        $set: {
          relativeUrl: params.relativeUrl,
          folder: params.folder,
          fileName: params.fileName,
          safeFileName: path.posix.basename(params.relativeUrl),
          mimeType: params.mimeType,
          size: params.buffer.length,
          data: params.buffer,
          uploadedAt: new Date(),
        },
      },
      { upsert: true }
    );
  } catch (err) {
    console.warn("[Storage] MongoDB backup write failed:", err);
  }
}

async function deleteFileFromMongo(fileUrl: string) {
  try {
    const pathname = fileUrl.startsWith("http")
      ? new URL(fileUrl).pathname
      : `/${fileUrl.replace(/^\/+/, "")}`;
    if (!pathname.startsWith("/uploads/")) return;
    const conn = await dbConnect();
    const db = conn.connection.getClient().db("edufin");
    await db.collection("stored_files").deleteOne({ relativeUrl: pathname });
  } catch (err) {
    console.warn("[Storage] MongoDB delete failed:", err);
  }
}

export async function uploadLeadFile({
  file,
  folder,
  prefix = "doc",
}: {
  file: File;
  folder: string;
  prefix?: string;
}): Promise<{ name: string; url: string; uploadedAt: string }> {
  const uploadedAt = new Date().toISOString();
  const fileBuffer = Buffer.from(await file.arrayBuffer());
  const mimeType = file.type || "application/octet-stream";
  const cleanFolder = folder.replace(/[^a-zA-Z0-9_\-\/]/g, "").replace(/\.\./g, "");
  let remoteErrorMsg = "";

  // 1. Try remote Hostinger storage API (configured or default edufinservices.com endpoint)
  if (STORAGE_UPLOAD_URL) {
    try {
      const formData = new FormData();
      const blob = new Blob([fileBuffer], { type: mimeType });
      formData.append("file", blob, file.name);
      formData.append("folder", folder);
      formData.append("secret", STORAGE_SECRET_KEY);

      const res = await fetch(STORAGE_UPLOAD_URL, {
        method: "POST",
        headers: {
          "x-storage-secret": STORAGE_SECRET_KEY,
        },
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          const fullUrl = data.url.startsWith("http")
            ? data.url
            : `${WEBSITE_URL}/${data.url.replace(/^\/+/, "")}`;
          if (!data.storedInDb) {
            const relPath = data.url.startsWith("http")
              ? new URL(data.url).pathname
              : `/${data.url.replace(/^\/+/, "")}`;
            await persistFileToMongo({
              relativeUrl: relPath,
              folder: cleanFolder,
              fileName: file.name,
              mimeType,
              buffer: fileBuffer,
            });
          }
          return {
            name: file.name,
            url: fullUrl,
            uploadedAt,
          };
        }
        remoteErrorMsg = "Remote storage API returned success without a URL.";
      } else {
        const errText = await res.text().catch(() => "");
        remoteErrorMsg = `Remote storage returned HTTP ${res.status}${errText ? `: ${errText.slice(0, 160)}` : ""}`;
        console.warn("[Storage]", remoteErrorMsg);
      }
    } catch (err: any) {
      remoteErrorMsg = err?.message || "Remote storage request failed";
      console.warn("[Storage] Remote storage upload failed, attempting local fallback:", err);
    }
  }

  // 2. Fallback to local storage + MongoDB stored_files
  const safeName = `${prefix}-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const relUrl = `/uploads/${cleanFolder}/${safeName}`.replace(/\/+/g, "/");
  let savedLocally = false;

  try {
    const dir = path.join(process.cwd(), "public", "uploads", cleanFolder);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, safeName), fileBuffer);
    savedLocally = true;
  } catch (err: any) {
    console.warn("[Storage] Local file save failed:", err);
  }

  await persistFileToMongo({
    relativeUrl: relUrl,
    folder: cleanFolder,
    fileName: file.name,
    mimeType,
    buffer: fileBuffer,
  });

  if (savedLocally || fileBuffer.length <= MAX_MONGO_BYTES) {
    return {
      name: file.name,
      url: relUrl,
      uploadedAt,
    };
  }

  throw new Error(
    remoteErrorMsg
      ? `File upload failed (${remoteErrorMsg}).`
      : "File upload failed. Check STORAGE_UPLOAD_URL and STORAGE_SECRET_KEY."
  );
}

export async function deleteLeadFile(fileUrl?: string | null): Promise<void> {
  if (!fileUrl) return;

  await deleteFileFromMongo(fileUrl);

  // If remote URL, try calling remote delete
  if (STORAGE_UPLOAD_URL && fileUrl.startsWith("http")) {
    try {
      const urlObj = new URL(fileUrl);
      const relativePath = urlObj.pathname;
      await fetch(`${STORAGE_UPLOAD_URL}?path=${encodeURIComponent(relativePath)}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-storage-secret": STORAGE_SECRET_KEY,
        },
        body: JSON.stringify({
          path: relativePath,
          secret: STORAGE_SECRET_KEY,
        }),
      });
      return;
    } catch (err) {
      console.warn("[Storage] Remote delete failed:", err);
    }
  }

  // Local fallback
  try {
    const localRel = fileUrl.replace(/^https?:\/\/[^\/]+/, "").replace(/^\//, "");
    if (localRel.startsWith("uploads/")) {
      const localPath = path.join(process.cwd(), "public", localRel);
      await unlink(localPath).catch(() => {});
    }
  } catch {
    // Ignore error
  }
}
