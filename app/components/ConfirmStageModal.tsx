"use client";

import { useMemo, useRef, useState } from "react";
import {
  DEFAULT_REGISTRATION_SALE,
  getStageTransitionSteps,
  normalizeStage,
  type Stage,
} from "@/lib/constants";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";

export type StageTransitionLead = {
  id: string;
  name: string;
  channel?: string;
  platform?: string;
  value?: number;
  admissionLetter?: { name: string; url: string; uploadedAt: string } | null;
  invitationLetter?: { name: string; url: string; uploadedAt: string } | null;
  secondPayment?: number;
  otcAmount?: number;
  thirdPaymentAmount?: number;
};

export type StageSaleUpdates = {
  value?: number;
  secondPayment?: number;
  otcAmount?: number;
  thirdPaymentAmount?: number;
};

export default function ConfirmStageModal({
  lead,
  from,
  to,
  loading,
  onDocUploaded,
  onConfirm,
  onCancel,
}: {
  lead: StageTransitionLead;
  from: Stage;
  to: Stage;
  loading: boolean;
  onDocUploaded?: (
    patch:
      | { admissionLetter: { name: string; url: string; uploadedAt: string } }
      | { invitationLetter: { name: string; url: string; uploadedAt: string } }
  ) => void;
  onConfirm: (saleUpdates: StageSaleUpdates) => void;
  onCancel: () => void;
}) {
  useBodyScrollLock();

  const normTo = normalizeStage(to);
  const initialSteps = useMemo(
    () => getStageTransitionSteps(lead, from, to),
    // Freeze initial sequence for this modal session so uploading step 1 doesn't mutate indices mid-flow
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lead.id, from, to]
  );

  const [stepIdx, setStepIdx] = useState(0);
  const [collectedSales, setCollectedSales] = useState<StageSaleUpdates>({});
  const [saleInput, setSaleInput] = useState<number | "">(() => {
    const first = initialSteps[0];
    if (first?.kind === "sale" && first.stage === "Visa Process" && (lead.value ?? 0) > 0) {
      return lead.value!;
    }
    return "";
  });

  // Document upload state for "doc" steps
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [stepError, setStepError] = useState("");

  const currentStep = initialSteps[stepIdx];
  const isLastStep = stepIdx >= initialSteps.length - 1;
  const totalSteps = initialSteps.length;
  const busy = loading || uploading;

  function initNextSaleInput(nextIndex: number) {
    const nextStep = initialSteps[nextIndex];
    if (nextStep?.kind === "sale" && nextStep.stage === "Visa Process" && (lead.value ?? 0) > 0) {
      setSaleInput(lead.value!);
    } else {
      setSaleInput("");
    }
  }

  async function handleDocStepSubmit() {
    if (currentStep?.kind !== "doc") return;
    if (!selectedFile) {
      setStepError(`Please select the ${currentStep.docType === "Admission Letter" ? "Admission Letter" : "Invitation Letter"} file first.`);
      return;
    }

    const isAdmission = currentStep.docType === "Admission Letter";
    const endpoint = isAdmission
      ? `/api/leads/${lead.id}/admission-letter`
      : `/api/leads/${lead.id}/invitation-letter`;
    const responseKey = isAdmission ? "admissionLetter" : "invitationLetter";

    setStepError("");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      const res = await fetch(endpoint, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data[responseKey]) {
        throw new Error(data.error || `Failed to upload ${currentStep.docType}.`);
      }

      if (onDocUploaded) {
        onDocUploaded(
          isAdmission
            ? { admissionLetter: data[responseKey] }
            : { invitationLetter: data[responseKey] }
        );
      }

      setSelectedFile(null);
      if (isLastStep) {
        onConfirm(collectedSales);
      } else {
        const nextIdx = stepIdx + 1;
        setStepIdx(nextIdx);
        initNextSaleInput(nextIdx);
      }
    } catch (err: any) {
      setStepError(err?.message || "Failed to upload file.");
    } finally {
      setUploading(false);
    }
  }

  function handleSaleStepSubmit() {
    if (currentStep?.kind !== "sale") return;
    const isVisa = currentStep.stage === "Visa Process";
    if (!isVisa && (saleInput === "" || Number(saleInput) < 0)) {
      setStepError(`Please enter a valid sale amount for ${currentStep.stage}.`);
      return;
    }

    const numericVal = saleInput === "" ? 0 : Number(saleInput);
    const nextSales: StageSaleUpdates = {
      ...collectedSales,
      value: numericVal,
      ...(currentStep.stage === "2nd Payment" ? { secondPayment: numericVal } : {}),
      ...(currentStep.stage === "OTC" ? { otcAmount: numericVal } : {}),
      ...(currentStep.stage === "3rd Payment" ? { thirdPaymentAmount: numericVal } : {}),
    };

    setCollectedSales(nextSales);
    setStepError("");

    if (isLastStep) {
      onConfirm(nextSales);
    } else {
      const nextIdx = stepIdx + 1;
      setStepIdx(nextIdx);
      initNextSaleInput(nextIdx);
    }
  }

  // Fallback simple confirm when no docs/sales are needed (e.g. Initial Contact -> Connected or Proposal -> Registration)
  if (!currentStep) {
    const isRegistrationAuto = normTo === "Registration" && (lead.value ?? 0) <= 0;
    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 overscroll-contain"
        onClick={() => !busy && onCancel()}
        onWheel={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
      >
        <div
          className="w-full max-w-sm rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-200"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 pt-5 pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full mb-3 bg-amber-100 text-amber-600">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 9v4M12 17h.01" />
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-zinc-900 mb-1">Move to next stage?</h3>
            <p className="text-sm text-zinc-500">
              This will advance <span className="font-semibold text-zinc-800">{lead.name}</span> from{" "}
              <span className="font-semibold text-zinc-800">{from}</span> →{" "}
              <span className="font-semibold text-emerald-600">{to}</span>.
            </p>
            {isRegistrationAuto && (
              <p className="mt-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700">
                Sale will automatically be set to ₹{DEFAULT_REGISTRATION_SALE.toLocaleString("en-IN")}.
              </p>
            )}
          </div>
          <div className="flex gap-2 px-5 pb-5">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="flex-1 rounded-xl border border-zinc-200 py-2.5 text-sm font-semibold text-zinc-600 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => onConfirm({})}
              disabled={busy}
              className="flex-1 rounded-xl bg-zinc-900 hover:bg-zinc-800 py-2.5 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? "Moving…" : "Confirm"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isDocStep = currentStep.kind === "doc";
  const isVisaStep = currentStep.kind === "sale" && currentStep.stage === "Visa Process";
  const isPaymentSaleStep = currentStep.kind === "sale" && !isVisaStep;
  const docLabel =
    currentStep.kind === "doc"
      ? currentStep.docType === "Admission Letter"
        ? "Admission Letter"
        : "Invitation Letter"
      : "";

  const canConfirmSale = !isPaymentSaleStep || (saleInput !== "" && Number(saleInput) >= 0);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 overscroll-contain"
      onClick={() => !busy && onCancel()}
      onWheel={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 pt-5 pb-4 border-b border-zinc-100">
          {(totalSteps > 1 || isDocStep) && (
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                {totalSteps > 1 && (
                  <span className="inline-flex items-center rounded-full bg-zinc-900 px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                    Step {stepIdx + 1} of {totalSteps}
                  </span>
                )}
                {isDocStep && (
                  <span className="inline-flex items-center gap-1.5 rounded-md bg-sky-100 border border-sky-300 px-2 py-0.5 text-[10.5px] font-bold text-sky-800">
                    <img src="/logo-icon.png" alt="EduFin" className="h-3.5 w-3.5 object-contain shrink-0" />
                    <span>Website Lead</span>
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition-colors disabled:opacity-40 cursor-pointer"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M6 18L18 6" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          )}

          {totalSteps > 1 && (
            <div className="flex items-center gap-1.5 mb-3 flex-wrap">
              {initialSteps.map((s, idx) => {
                const done = idx < stepIdx;
                const active = idx === stepIdx;
                const pillLabel =
                  s.kind === "doc"
                    ? s.docType === "Admission Letter"
                      ? "Admission Letter"
                      : "Invitation Letter"
                    : `${s.stage} Sale`;
                return (
                  <span
                    key={`${s.stage}-${idx}`}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold border ${
                      done
                        ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                        : active
                        ? "bg-sky-50 border-sky-300 text-sky-800"
                        : "bg-zinc-50 border-zinc-200 text-zinc-400"
                    }`}
                  >
                    {done ? "✓ " : `${idx + 1}. `}
                    {pillLabel}
                  </span>
                );
              })}
            </div>
          )}

          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold text-zinc-900">
              {isDocStep
                ? `Upload ${docLabel}`
                : isVisaStep
                ? "Deal Confirmed!"
                : `Enter Sale for ${currentStep.stage}`}
            </h3>
            {!(totalSteps > 1 || isDocStep) && (
              <button
                type="button"
                onClick={onCancel}
                disabled={busy}
                className="-mt-0.5 -mr-1 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition-colors disabled:opacity-40 cursor-pointer shrink-0"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M6 18L18 6" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>

          <p className="mt-1 text-xs text-zinc-500 leading-relaxed">
            Moving <span className="font-semibold text-zinc-800">{lead.name}</span> from{" "}
            <span className="font-semibold text-zinc-700">{from}</span> →{" "}
            <span className="font-semibold text-emerald-700">{to}</span>.{" "}
            {isDocStep
              ? `Upload the ${docLabel.toLowerCase()} so it reflects on the student's process page.`
              : isVisaStep
              ? "Enter the confirmed revenue for this deal below."
              : `Enter the ${currentStep.stage} sale amount below.`}
          </p>
        </div>

        <div className="p-5 space-y-4">
          {stepError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {stepError}
            </div>
          )}

          {isDocStep ? (
            <div>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setStepError("");
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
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
                    <p className="text-xs font-bold text-zinc-800">Click to select {docLabel}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">PDF, PNG, JPG or WEBP</p>
                  </div>
                )}
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-zinc-700">
                  {isVisaStep ? "Deal Revenue (₹)" : `${currentStep.stage} Sale (₹) *`}
                </label>
                {isPaymentSaleStep && (lead.value ?? 0) > 0 && (
                  <span className="text-[11px] font-medium text-zinc-400">
                    Current sale: ₹{(lead.value ?? 0).toLocaleString("en-IN")}
                  </span>
                )}
              </div>
              <div className="relative flex items-center rounded-xl border border-zinc-300 bg-zinc-50 px-3.5 py-2.5 focus-within:border-emerald-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-emerald-100 transition-all">
                <span className="text-base font-bold text-zinc-400 mr-2 select-none">₹</span>
                <input
                  key={`sale-step-${stepIdx}`}
                  type="number"
                  min="0"
                  autoFocus
                  value={saleInput}
                  onChange={(e) => {
                    setSaleInput(e.target.value === "" ? "" : Number(e.target.value));
                    setStepError("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !busy && canConfirmSale) {
                      e.preventDefault();
                      handleSaleStepSubmit();
                    }
                  }}
                  placeholder={isVisaStep ? "e.g. 50000" : `Enter ${currentStep.stage} sale`}
                  className="w-full bg-transparent text-base font-bold text-zinc-900 outline-none placeholder:text-zinc-400 [appearance:textfield]"
                />
              </div>
              {typeof saleInput === "number" && saleInput > 0 && (
                <p className="mt-1.5 text-xs font-semibold text-emerald-600">
                  ₹{saleInput.toLocaleString("en-IN")}
                </p>
              )}
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="flex-1 rounded-xl border border-zinc-200 py-2.5 text-xs font-bold text-zinc-600 hover:bg-zinc-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={isDocStep ? handleDocStepSubmit : handleSaleStepSubmit}
              disabled={busy || (isDocStep ? !selectedFile : !canConfirmSale)}
              className={`flex-1 rounded-xl py-2.5 text-xs font-bold text-white transition-colors cursor-pointer disabled:opacity-50 ${
                isVisaStep
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-sky-600 hover:bg-sky-700"
              }`}
            >
              {uploading
                ? "Uploading…"
                : loading
                ? "Moving…"
                : !isLastStep
                ? isDocStep
                  ? "Upload & Next →"
                  : "Next →"
                : isDocStep
                ? `Upload & Move to ${to}`
                : isVisaStep
                ? "Confirm Deal"
                : `Move to ${to}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
