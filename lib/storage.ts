import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";

const STORAGE_UPLOAD_URL = process.env.STORAGE_UPLOAD_URL;
const STORAGE_SECRET_KEY = process.env.STORAGE_SECRET_KEY || "edufin_storage_secret_2026";
const WEBSITE_URL = process.env.WEBSITE_URL || "https://edufinservices.com";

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

  // 1. Try remote Hostinger storage API if configured
  if (STORAGE_UPLOAD_URL) {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", folder);
      formData.append("secret", STORAGE_SECRET_KEY);

      const res = await fetch(STORAGE_UPLOAD_URL, {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          const fullUrl = data.url.startsWith("http")
            ? data.url
            : `${WEBSITE_URL.replace(/\/+$/, "")}/${data.url.replace(/^\/+/, "")}`;
          return {
            name: file.name,
            url: fullUrl,
            uploadedAt,
          };
        }
      } else {
        console.warn("[Storage] Remote storage API returned status", res.status);
      }
    } catch (err) {
      console.warn("[Storage] Remote storage upload failed, attempting fallback:", err);
    }
  }

  // 2. Fallback to local storage (for local development or persistent servers)
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = path.extname(file.name) || "";
    const safeName = `${prefix}-${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const cleanFolder = folder.replace(/[^a-zA-Z0-9_\-\/]/g, "").replace(/\.\./g, "");
    const dir = path.join(process.cwd(), "public", "uploads", cleanFolder);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, safeName), buffer);

    return {
      name: file.name,
      url: `/uploads/${cleanFolder}/${safeName}`.replace(/\/+/g, "/"),
      uploadedAt,
    };
  } catch (err: any) {
    console.error("[Storage] Local file save failed:", err);
    throw new Error(
      "File upload failed. If running in a serverless environment like Vercel, please configure STORAGE_UPLOAD_URL pointing to the Hostinger storage API."
    );
  }
}

export async function deleteLeadFile(fileUrl?: string | null): Promise<void> {
  if (!fileUrl) return;

  // If remote URL, try calling remote delete
  if (STORAGE_UPLOAD_URL && fileUrl.startsWith("http")) {
    try {
      const urlObj = new URL(fileUrl);
      const relativePath = urlObj.pathname;
      await fetch(STORAGE_UPLOAD_URL, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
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
