"use client";

import { useRef, useState } from "react";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";

export type UploadedLeadDoc = { name: string; url: string; uploadedAt: string };

export default function WebsiteStageDocModal({
  leadId,
  leadName,
  fromStage,
  docType,
  onComplete,
  onCancel,
}: {
  leadId: string;
  leadName: string;
  fromStage: string;
  docType: "Admission Letter" | "Invitation";
  onComplete: (doc: UploadedLeadDoc) => Promise<void> | void;
  onCancel: () => void;
}) {
  useBodyScrollLock();

  const isAdmission = docType === "Admission Letter";
  const label = isAdmission ? "Admission Letter" : "Invitation Letter";
  const targetStage = isAdmission ? "Admission Letter" : "Invitation";
  const endpoint = isAdmission
    ? `/api/leads/${leadId}/admission-letter`
    : `/api/leads/${leadId}/invitation-letter`;
  const responseKey = isAdmission ? "admissionLetter" : "invitationLetter";

  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleUploadAndMove(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError(`Please select the ${label} file first.`);
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);

      const res = await fetch(endpoint, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data[responseKey]) {
        throw new Error(data.error || `Failed to upload ${label}.`);
      }

      await onComplete(data[responseKey]);
    } catch (err: any) {
      setError(err?.message || `Failed to upload ${label}.`);
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overscroll-contain"
      onClick={() => !submitting && onCancel()}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4 border-b border-zinc-100">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-100 border border-sky-300 px-2 py-0.5 text-[10.5px] font-bold text-sky-800">
              <img src="/logo-icon.png" alt="EduFin" className="h-3.5 w-3.5 object-contain shrink-0" />
              <span>Website Lead</span>
            </span>
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition-colors disabled:opacity-40"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M6 6l12 12M6 18L18 6" strokeLinecap="round" />
              </svg>
            </button>
          </div>

          <h3 className="text-base font-bold text-zinc-900">
            Upload {label}
          </h3>
          <p className="mt-1 text-xs text-zinc-500 leading-relaxed">
            Moving <span className="font-semibold text-zinc-800">{leadName}</span> from{" "}
            <span className="font-semibold text-zinc-700">{fromStage}</span> →{" "}
            <span className="font-semibold text-emerald-700">{targetStage}</span>.
            Upload the {label.toLowerCase()} so it reflects on the student&apos;s process page.
          </p>
        </div>

        <form onSubmit={handleUploadAndMove} className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setSelectedFile(file);
                setError("");
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={submitting}
              className="w-full rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/50 hover:bg-sky-50 hover:border-sky-400 px-4 py-6 text-center transition-all cursor-pointer disabled:opacity-60"
            >
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-sky-200 text-sky-600 shadow-2xs">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points="17 8 12 3 7 8" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              {selectedFile ? (
                <div>
                  <p className="text-xs font-bold text-zinc-900 truncate px-2">{selectedFile.name}</p>
                  <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
                    {(selectedFile.size / 1024).toFixed(0)} KB · Click to change file
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-xs font-bold text-zinc-800">Click to select {label}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-400">PDF, PNG, JPG or WEBP</p>
                </div>
              )}
            </button>
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="flex-1 rounded-xl border border-zinc-200 py-2.5 text-xs font-bold text-zinc-600 hover:bg-zinc-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedFile}
              className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-bold text-white transition-colors disabled:opacity-50 shadow-sm shadow-emerald-600/20"
            >
              {submitting ? "Uploading & Moving…" : `Upload & Move`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
