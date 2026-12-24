"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { COUNTRY_OPTIONS, DEFAULT_REGISTRATION_SALE, PIPELINE_STAGES, SERVICES, STAGES, STAGE_LABELS, STAGE_META, getStageTransitionSteps, isWebsiteLead, normalizeStage, type Channel, type Stage } from "@/lib/constants";
import { LeadPlatformBadge } from "@/app/components/LeadPlatformBadge";
import ConfirmStageModal, { type StageSaleUpdates } from "@/app/components/ConfirmStageModal";
import { formatRelativeTime } from "@/lib/format";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import SetReminderModal from "./SetReminderModal";
import { extractFormAndUserNotes, formatQuestionKey, formatAnswerVal } from "./ViewNoteModal";

export type LeadDocument = {
  name: string;
  url: string;
  uploadedAt: string;
  label?: string;
  source?: "website" | "crm";
  docKey?: string;
  stepIndex?: number;
  docName?: string;
  status?: "submitted" | "approved" | "rejected";
  rejectionReason?: string;
};

export type DrawerLead = {
  id: string;
  name: string;
  channel: Channel;
  platform?: string;
  campaign?: string;
  adset?: string;
  adName?: string;
  formName?: string;
  stage: Stage;
  createdAt: string;
  ownerId?: string;
  whatsappId?: string;
  email?: string;
  secondaryEmail?: string;
  phone?: string;
  color?: string;
  notes?: string;
  formNotes?: string;
  services?: string[];
  serviceType?: string;
  sourceCurrency?: string;
  targetCurrency?: string;
  sourceAmount?: number;
  targetAmount?: number;
  panNumber?: string;
  passportNumber?: string;
  lrsPurpose?: string;
  city?: string;
  state?: string;
  neetStatus?: string;
  preferredCountry?: string;
  preferredUniversity1?: string;
  preferredUniversity2?: string;
  assignAgent?: string;
  firstPayment?: number;
  secondPayment?: number;
  thirdPaymentAmount?: number;
  otcAmount?: number;
  totalServiceCharge?: number;
  tuitionFee?: number;
  hostelFee?: number;
  documents?: LeadDocument[];
  proposalDoc?: LeadDocument | null;
  registrationDoc?: LeadDocument | null;
  admissionLetter?: LeadDocument | null;
  invoices?: LeadDocument[];
  otcInvoices?: LeadDocument[];
  invitationLetter?: LeadDocument | null;
  thirdPaymentInvoices?: LeadDocument[];
  visaDocuments?: LeadDocument[];
  reminderAt?: string;
  value?: number;
  // Client Visit Scope
  companyName?: string;
  designation?: string;
  yearlyVolume?: number;
  rateOfferedCN?: number;
  rateOfferedCard?: number;
  rateOfferedTTDD?: number;
  nextFollowUp?: string;
  feedback?: string;
  clientVisitStatus?: string;
};

export type LeadUpdate = {
  name: string; stage: Stage;
  email: string; secondaryEmail?: string; phone: string; color: string; notes: string;
  services?: string[];
  city: string; state: string; neetStatus: string;
  preferredCountry: string; preferredUniversity1: string; preferredUniversity2: string;
  assignAgent: string;
  ownerId: string;
  adName?: string; adset?: string; campaign?: string; formName?: string;
  firstPayment: number; secondPayment: number; thirdPaymentAmount: number;
  otcAmount: number; totalServiceCharge: number;
  tuitionFee?: number; hostelFee?: number;
  companyName?: string; designation?: string; yearlyVolume?: number;
  rateOfferedCN?: number; rateOfferedCard?: number; rateOfferedTTDD?: number;
  nextFollowUp?: string; feedback?: string; clientVisitStatus?: string;
  value?: number;
};

const LEAD_COLORS = [
  { value: "",        label: "Default", bg: "bg-white",         border: "border-zinc-200",    dot: "bg-zinc-400" },
  { value: "sky",     label: "Sky",     bg: "bg-sky-100/90",     border: "border-sky-400",     dot: "bg-sky-600" },
  { value: "emerald", label: "Green",   bg: "bg-emerald-100/90", border: "border-emerald-400", dot: "bg-emerald-600" },
  { value: "amber",   label: "Amber",   bg: "bg-amber-100/90",   border: "border-amber-400",   dot: "bg-amber-600" },
  { value: "violet",  label: "Violet",  bg: "bg-violet-100/90",  border: "border-violet-400",  dot: "bg-violet-600" },
  { value: "rose",    label: "Rose",    bg: "bg-rose-100/90",    border: "border-rose-400",    dot: "bg-rose-600" },
  { value: "orange",  label: "Orange",  bg: "bg-orange-100/90",  border: "border-orange-400",  dot: "bg-orange-600" },
];

const NEET_STATUS_OPTIONS = ["", "Appeared", "Passed", "Pending", "Not Applicable"];

const UNIVERSITY_GROUPS: { country: string; universities: string[] }[] = [
  {
    country: "Russian Federation",
    universities: [
      "Altai State Medical University",
      "Bashkir State Medical University",
      "Chuvash State University",
      "Crimean Federal University named after V.I. Vernadsky",
      "Far Eastern Federal University",
      "Immanuel Kant Baltic Federal University",
      "Ingush State University",
      "Ivanovo State Medical University",
      "Kabardino-Balkarian State University",
      "Kazan Federal University",
      "Kazan State Medical University",
      "Kemerovo State Medical University",
      "Kursk State Medical University",
      "Mari State University",
      "National Research Nuclear University MEPhI",
      "North-Caucasus Federal University",
      "North-Western State Medical University",
      "Northern State Medical University",
      "Obninsk Institute for Nuclear Power Engineering (IATE MEPhI)",
      "Orenburg State Medical University",
      "Perm State Medical University named after Academician E.A. Vagner",
      "Petrozavodsk State University",
      "Pitirim Sorokin Syktyvkar State University",
      "Pskov State University",
      "Rostov State Medical University",
      "Samara State Medical University",
      "Sevastopol State University",
      "Tambov State University",
      "Tver State Medical University",
      "Ulyanovsk State University",
      "Volgograd State Medical University",
      "Voronezh State Medical University",
      "Yaroslavl State Medical University",
    ],
  },
  {
    country: "Georgia",
    universities: [
      "Alte University",
      "BAU International University, Batumi",
      "Caucasus University",
      "David Tvildiani Medical University",
      "East European University",
      "East West University",
      "Geomedi Medical University",
      "Georgian American University",
      "Georgian National University SEU",
      "Grigol Robakidze University",
      "The University of Georgia",
    ],
  },
  {
    country: "Kazakhstan",
    universities: [
      "Al-Farabi Kazakh National University",
      "Caspian University (International School of Medicine)",
      "Kazakh National Medical University",
      "South Kazakhstan Medical Academy",
    ],
  },
  {
    country: "Kyrgyzstan",
    universities: [
      "Jalal-Abad International University",
      "Kyrgyz-Russian Slavic University",
      "Osh State University",
    ],
  },
  {
    country: "Uzbekistan",
    universities: [
      "Bukhara State Medical University",
      "Samarkand State Medical University",
      "Tashkent State Medical University",
    ],
  },
  {
    country: "China",
    universities: [
      "China Medical University",
      "China Three Gorges University",
      "Guangxi Medical University",
      "Guangzhou Medical University",
      "Kunming Medical University",
      "Nanjing Medical University",
      "Southeast University",
      "Wenzhou Medical University",
      "Xiamen University",
      "Xinjiang Medical University",
      "Xi’an Jiaotong University",
      "Zhejiang University",
    ],
  },
  {
    country: "Nepal",
    universities: [
      "Kathmandu Medical College",
      "Nobel Medical College",
    ],
  },
];

const POPULAR_UNIVERSITIES = UNIVERSITY_GROUPS.flatMap((g) => g.universities);

const stageColor: Record<string, string> = Object.fromEntries(
  STAGES.map((s) => [s, STAGE_META[s]?.bar || "bg-blue-500"])
);

function initials(name: string) {
  return name.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();
}

const avatarGradient: Record<string, string> = {
  A:"from-rose-400 to-rose-600",B:"from-pink-400 to-pink-600",C:"from-fuchsia-400 to-fuchsia-600",
  D:"from-violet-400 to-violet-600",E:"from-indigo-400 to-indigo-600",F:"from-blue-400 to-blue-600",
  G:"from-sky-400 to-sky-600",H:"from-cyan-400 to-cyan-600",I:"from-teal-400 to-teal-600",
  J:"from-emerald-400 to-emerald-600",K:"from-green-400 to-green-600",L:"from-lime-400 to-lime-600",
  M:"from-amber-400 to-amber-600",N:"from-orange-400 to-orange-600",O:"from-red-400 to-red-600",
  P:"from-rose-400 to-rose-600",Q:"from-purple-400 to-purple-600",R:"from-blue-400 to-blue-600",
  S:"from-sky-400 to-sky-600",T:"from-teal-400 to-teal-600",U:"from-cyan-400 to-cyan-600",
  V:"from-violet-400 to-violet-600",W:"from-fuchsia-400 to-fuchsia-600",X:"from-indigo-400 to-indigo-600",
  Y:"from-amber-400 to-amber-600",Z:"from-orange-400 to-orange-600",
};
function getGradient(name: string) {
  const f = name[0]?.toUpperCase() ?? "A";
  return avatarGradient[f] ?? "from-zinc-400 to-zinc-600";
}

// ── Inline field row ──────────────────────────────────────────────────────────

function FieldRow({ label, icon, children }: { label: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 min-h-[44px] border-b border-zinc-100/90 px-5 py-1.5 hover:bg-zinc-50/50 transition-colors">
      <div className="w-36 shrink-0 flex items-center gap-2">
        {icon}
        <span className="text-xs font-semibold text-zinc-500">{label}</span>
      </div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
}

const inputCls = "w-full text-xs font-semibold text-zinc-900 bg-zinc-50/70 border border-zinc-200/80 rounded-xl px-3 py-1.5 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all placeholder:text-zinc-400";
const selectCls = "w-full text-xs font-semibold text-zinc-900 bg-zinc-50/70 border border-zinc-200/80 rounded-xl px-3 py-1.5 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none cursor-pointer transition-all";
const numInputCls = "w-full text-xs font-semibold text-zinc-900 bg-zinc-50/70 border border-zinc-200/80 rounded-xl px-3 py-1.5 focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 outline-none transition-all";

// ── Website doc verification pill & Accept / Reject controls ────────────────

function isWebsiteUploadedDoc(doc: LeadDocument | null | undefined): boolean {
  if (!doc) return false;
  return (
    doc.source === "website" ||
    Boolean(doc.docKey) ||
    (doc.stepIndex !== undefined && doc.stepIndex !== null)
  );
}

function getDocItemKey(doc: LeadDocument): string {
  return doc.docKey || (doc.stepIndex !== undefined && doc.docName ? `${doc.stepIndex}:${doc.docName}` : doc.url);
}

function DocVerificationBlock({
  doc,
  reviewingKey,
  onReview,
}: {
  doc: LeadDocument;
  reviewingKey: string | null;
  onReview: (doc: LeadDocument, status: "approved" | "rejected", reason?: string) => Promise<void>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const itemKey = getDocItemKey(doc);
  const busy = reviewingKey === itemKey;
  const st = doc.status || "submitted";

  return (
    <div className="mt-1 space-y-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {st === "approved" ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
            ✓ Accepted
          </span>
        ) : st === "rejected" ? (
          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
            ✕ Rejected
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
            Pending Review
          </span>
        )}

        {st !== "approved" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setRejecting(false);
              onReview(doc, "approved");
            }}
            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 hover:bg-emerald-600 hover:text-white px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            {busy ? "…" : "✓ Accept"}
          </button>
        )}

        {st !== "rejected" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setRejecting((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 hover:bg-rose-600 hover:text-white px-2 py-0.5 text-[10.5px] font-bold text-rose-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            ✕ Reject
          </button>
        )}
      </div>

      {st === "rejected" && doc.rejectionReason && (
        <p className="text-[10.5px] font-medium text-rose-700 bg-rose-50/80 border border-rose-200/80 rounded-lg px-2 py-1">
          Reason: {doc.rejectionReason}
        </p>
      )}

      {rejecting && (
        <div className="flex items-center gap-1.5 pt-0.5">
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason for rejection (optional)"
            className="flex-1 min-w-0 rounded-lg border border-rose-200 bg-white px-2 py-1 text-[11px] text-zinc-900 placeholder:text-zinc-400 outline-none focus:border-rose-400"
          />
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              await onReview(doc, "rejected", reason);
              setRejecting(false);
              setReason("");
            }}
            className="rounded-lg bg-rose-600 hover:bg-rose-700 px-2.5 py-1 text-[10.5px] font-bold text-white transition-colors shrink-0 cursor-pointer disabled:opacity-50"
          >
            {busy ? "Saving…" : "Confirm"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setRejecting(false);
              setReason("");
            }}
            className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[10.5px] font-semibold text-zinc-600 hover:bg-zinc-50 shrink-0 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}

function getLeadFileViewUrl(leadId: string | undefined, doc: LeadDocument): string {
  if (!leadId) return doc.url;
  const params = new URLSearchParams();
  if (doc.url) params.set("url", doc.url);
  if (doc.docKey) params.set("docKey", doc.docKey);
  if (typeof doc.stepIndex === "number") params.set("stepIndex", String(doc.stepIndex));
  if (doc.docName) params.set("docName", doc.docName);
  if (doc.name) params.set("name", doc.name);
  return `/api/leads/${encodeURIComponent(leadId)}/view-file?${params.toString()}`;
}

// ── Single-doc upload row ────────────────────────────────────────────────────

function SingleDocRow({
  leadId, label, doc, uploading, inputRef, onUpload, onDelete, required, reviewingKey, onReview,
}: {
  leadId?: string;
  label: string; doc: LeadDocument | null | undefined; uploading: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>; onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDelete: () => void; required?: boolean;
  reviewingKey?: string | null;
  onReview?: (doc: LeadDocument, status: "approved" | "rejected", reason?: string) => Promise<void>;
}) {
  const showWebsiteControls = isWebsiteUploadedDoc(doc) && onReview;

  return (
    <div className="border-b border-zinc-100/90 px-5 py-2 hover:bg-zinc-50/50 transition-colors">
      <div className="flex items-center gap-3 min-h-[38px]">
        <div className="w-36 shrink-0 flex items-center gap-1.5">
          <span className="text-xs font-semibold text-zinc-500">{label}</span>
          {required && <span className="text-[9px] font-bold uppercase tracking-wide text-amber-700 bg-amber-100 rounded-full px-1.5 py-0.5">req</span>}
        </div>
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
          {doc ? (
            <div className="w-full space-y-1">
              {doc.label && doc.label !== doc.name && (
                <p className="text-[11px] font-extrabold text-zinc-800">{doc.label}</p>
              )}
              <div className="flex items-center justify-between gap-2 w-full">
                <a
                  href={getLeadFileViewUrl(leadId, doc)}
                  target="_blank"
                  rel="noreferrer"
                  className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-xl border transition-colors truncate max-w-[200px] ${
                    doc.status === "rejected"
                      ? "text-rose-700 bg-rose-50 border-rose-200 hover:text-rose-800"
                      : "text-emerald-700 hover:text-emerald-800 bg-emerald-50 border-emerald-200/80"
                  }`}
                  title={doc.name}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M10 13h4M10 17h4"/></svg>
                  View file <span className="font-normal opacity-75 text-[11px] truncate">({doc.name})</span>
                </a>
                <button type="button" onClick={onDelete} className="shrink-0 text-zinc-300 hover:text-red-500 p-1" title="Delete file">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
                </button>
              </div>
              {showWebsiteControls && doc && (
                <DocVerificationBlock
                  doc={doc}
                  reviewingKey={reviewingKey ?? null}
                  onReview={onReview}
                />
              )}
            </div>
          ) : (
            <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
              className="text-xs text-zinc-700 hover:text-zinc-900 font-bold disabled:opacity-50 border border-zinc-200 bg-white hover:bg-zinc-50 px-3 py-1 rounded-xl transition-colors shadow-2xs">
              {uploading ? "Uploading..." : "Upload"}
            </button>
          )}
          <input ref={inputRef} type="file" className="hidden" onChange={onUpload} />
        </div>
      </div>
    </div>
  );
}

// ── Array-doc upload row ──────────────────────────────────────────────────────

function ArrayDocRow({
  leadId, label, docs, uploading, inputRef, onUpload, onDelete, required, reviewingKey, onReview,
}: {
  leadId?: string;
  label: string; docs: LeadDocument[]; uploading: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>; onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDelete: (url: string) => void; required?: boolean;
  reviewingKey?: string | null;
  onReview?: (doc: LeadDocument, status: "approved" | "rejected", reason?: string) => Promise<void>;
}) {
  return (
    <div className="border-b border-zinc-100/90 px-5 py-2 hover:bg-zinc-50/50 transition-colors">
      <div className="flex items-center gap-3 min-h-[38px]">
        <div className="w-36 shrink-0 flex items-center gap-1.5">
          <span className="text-xs font-semibold text-zinc-500">{label}</span>
          {required && <span className="text-[9px] font-bold uppercase tracking-wide text-amber-700 bg-amber-100 rounded-full px-1.5 py-0.5">req</span>}
        </div>
        <div className="flex-1 flex items-center gap-2">
          <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading}
            className="text-xs text-zinc-700 hover:text-zinc-900 font-bold disabled:opacity-50 border border-zinc-200 bg-white hover:bg-zinc-50 px-3 py-1 rounded-xl transition-colors shadow-2xs">
            {uploading ? "Uploading..." : docs.length > 0 ? `+ Upload (${docs.length})` : "Upload"}
          </button>
          <input ref={inputRef} type="file" multiple className="hidden" onChange={onUpload} />
        </div>
      </div>
      {docs.length > 0 && (
        <div className="ml-36 pl-3 space-y-2.5 pt-2">
          {docs.map((doc, idx) => {
            const showWebsiteControls = isWebsiteUploadedDoc(doc) && onReview;
            return (
              <div
                key={`${doc.docKey || doc.url}-${idx}`}
                className={`rounded-xl border p-2 ${
                  doc.status === "rejected"
                    ? "border-rose-200 bg-rose-50/40"
                    : doc.status === "approved"
                    ? "border-emerald-200/80 bg-emerald-50/30"
                    : "border-zinc-200/70 bg-white"
                }`}
              >
                {doc.label && (
                  <p className="text-[11px] font-extrabold text-zinc-800 mb-1">
                    {doc.label}
                  </p>
                )}
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={getLeadFileViewUrl(leadId, doc)}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-xl border transition-colors truncate max-w-[200px] ${
                      doc.status === "rejected"
                        ? "text-rose-700 bg-rose-50 border-rose-200 hover:text-rose-800"
                        : "text-emerald-700 hover:text-emerald-800 bg-emerald-50 border-emerald-200/80"
                    }`}
                    title={doc.name}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="shrink-0"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M10 13h4M10 17h4"/></svg>
                    View file <span className="font-normal opacity-75 text-[11px] truncate">({doc.name})</span>
                  </a>
                  <button type="button" onClick={() => onDelete(doc.url)} className="shrink-0 text-zinc-300 hover:text-red-500 p-0.5" title="Delete file">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
                  </button>
                </div>
                {showWebsiteControls && (
                  <DocVerificationBlock
                    doc={doc}
                    reviewingKey={reviewingKey ?? null}
                    onReview={onReview}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Section header ─────────────────────────────────────────────────────────────

function SectionHeader({ label, icon, action }: { label: string; icon?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="px-5 pt-5 pb-2 flex items-center gap-2">
      {icon}
      <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{label}</p>
      <div className="flex-1 h-px bg-zinc-100" />
      {action}
    </div>
  );
}

// ── Main drawer component ──────────────────────────────────────────────────────

export default function LeadDrawer({
  lead, onClose, onSubmit, onDelete,
  onDocumentsChange, onProposalDocChange, onRegistrationDocChange,
  onAdmissionLetterChange, onInvoicesChange, onOtcInvoicesChange,
  onInvitationLetterChange, onThirdPaymentInvoicesChange, onVisaDocumentsChange,
}: {
  lead: DrawerLead;
  onClose: () => void;
  onSubmit: (data: Partial<LeadUpdate>) => Promise<{ error?: string }>;
  onDelete: () => void;
  onDocumentsChange: (docs: LeadDocument[]) => void;
  onProposalDocChange: (doc: LeadDocument | null) => void;
  onRegistrationDocChange: (doc: LeadDocument | null) => void;
  onAdmissionLetterChange: (doc: LeadDocument | null) => void;
  onInvoicesChange: (docs: LeadDocument[]) => void;
  onOtcInvoicesChange: (docs: LeadDocument[]) => void;
  onInvitationLetterChange: (doc: LeadDocument | null) => void;
  onThirdPaymentInvoicesChange: (docs: LeadDocument[]) => void;
  onVisaDocumentsChange: (docs: LeadDocument[]) => void;
}) {
  useBodyScrollLock();

  const [activeTab, setActiveTab] = useState<"main" | "statistics" | "media" | "tasks">("main");

  // ── Team members for agent assignment ────────────────────────────────────
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentUserName, setCurrentUserName] = useState<string>("");
  const [teamMembers, setTeamMembers] = useState<{ id: string; name: string; isLeadPaused?: boolean; leadPauseReason?: string }[]>([]);

  useEffect(() => {
    // Fetch current logged-in user name
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (d.user?.name) setCurrentUserName(d.user.name);
        if (d.user?.id) setCurrentUserId(d.user.id);
      })
      .catch(() => {});

    // Fetch ALL registered user accounts as agent options
    fetch("/api/agents")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.agents)) setTeamMembers(d.agents);
      })
      .catch(() => {});
  }, []);

  // ── Events (tasks) for this lead ─────────────────────────────────────────
  type TaskType = "call" | "email" | "meeting" | "message";
  type LeadTask = { id: string; title: string; contact: string; type: TaskType; dueDate: string; done: boolean; leadId?: string; leadName?: string };
  const [leadTasks, setLeadTasks] = useState<LeadTask[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const tasksLoadedRef = useRef(false);
  const [showNewEvent, setShowNewEvent] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState("");
  const [newEventType, setNewEventType] = useState<TaskType>("call");
  const [newEventDate, setNewEventDate] = useState(() => {
    const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
  });
  const [newEventSaving, setNewEventSaving] = useState(false);
  const [newEventError, setNewEventError] = useState("");

  // Chat state — must be declared before the useEffects that reference them
  const [convId, setConvId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<{ id: string; from: "me" | "them"; text: string; createdAt: string }[]>([]);
  const [chatLoading, setChatLoading] = useState(true);
  const [msgInput, setMsgInput] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTab !== "tasks" || tasksLoadedRef.current) return;
    tasksLoadedRef.current = true;
    setTasksLoading(true);
    fetch("/api/tasks")
      .then((r) => r.json())
      .then((data) => {
        const all: LeadTask[] = data.tasks ?? [];
        setLeadTasks(all.filter((t) => t.leadId === lead.id));
      })
      .finally(() => setTasksLoading(false));
  }, [activeTab, lead.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setChatLoading(true);
      try {
        const r = await fetch("/api/conversations");
        const { conversations = [] } = await r.json();
        const conv = (conversations as { id: string; name: string; whatsappId?: string }[]).find((c) =>
          lead.whatsappId ? c.whatsappId === lead.whatsappId : c.name.toLowerCase() === lead.name.toLowerCase()
        );
        if (cancelled || !conv) { if (!cancelled) setChatLoading(false); return; }
        setConvId(conv.id);
        const mr = await fetch(`/api/conversations/${conv.id}/messages`);
        const { messages = [] } = await mr.json();
        if (!cancelled) { setChatMessages(messages); setChatLoading(false); }
      } catch { if (!cancelled) setChatLoading(false); }
    })();
    return () => { cancelled = true; };
  }, [lead.id, lead.name, lead.whatsappId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  async function handleSend() {
    if (!msgInput.trim() || !convId || sending) return;
    const text = msgInput.trim();
    setMsgInput("");
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    setChatMessages((prev) => [...prev, { id: tempId, from: "me", text, createdAt: new Date().toISOString() }]);
    try {
      const res = await fetch(`/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (res.ok) setChatMessages((prev) => prev.map((m) => m.id === tempId ? data.message : m));
    } catch {}
    setSending(false);
  }

  async function handleToggleTask(id: string, done: boolean) {
    setLeadTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done } : t)));
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done }),
    });
  }

  async function handleDeleteTask(id: string) {
    setLeadTasks((prev) => prev.filter((t) => t.id !== id));
    await fetch(`/api/tasks/${id}`, { method: "DELETE" });
  }

  async function handleAddEvent(e: React.FormEvent) {
    e.preventDefault();
    setNewEventError("");
    setNewEventSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newEventTitle.trim(),
          contact: lead.name,
          type: newEventType,
          dueDate: new Date(newEventDate).toISOString(),
          leadId: lead.id,
          leadName: lead.name,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setLeadTasks((prev) => [...prev, data.task]);
        setNewEventTitle("");
        setShowNewEvent(false);
      } else {
        setNewEventError(data.error ?? "Failed to add task.");
      }
    } catch {
      setNewEventError("Failed to add task.");
    } finally {
      setNewEventSaving(false);
    }
  }

  // Contact fields
  const [name, setName] = useState(lead.name);
  const [email, setEmail] = useState(lead.email ?? "");
  const [secondaryEmail, setSecondaryEmail] = useState(lead.secondaryEmail ?? "");
  const [phone, setPhone] = useState(() => {
    const raw = lead.phone ?? "";
    if (raw === "—") return "";
    const digits = raw.replace(/\D/g, "");
    return digits.length >= 10 ? digits.slice(-10) : digits;
  });

  // Client Visit Scope fields
  const [companyName, setCompanyName] = useState(lead.companyName ?? "");
  const [designation, setDesignation] = useState(lead.designation ?? "");
  const [yearlyVolume, setYearlyVolume] = useState<number | "">(lead.yearlyVolume ?? "");
  const [rateOfferedCN, setRateOfferedCN] = useState<number | "">(lead.rateOfferedCN ?? "");
  const [rateOfferedCard, setRateOfferedCard] = useState<number | "">(lead.rateOfferedCard ?? "");
  const [rateOfferedTTDD, setRateOfferedTTDD] = useState<number | "">(lead.rateOfferedTTDD ?? "");
  const [nextFollowUp, setNextFollowUp] = useState(lead.nextFollowUp ?? "");
  const [feedback, setFeedback] = useState(lead.feedback ?? "");
  const [clientVisitStatus, setClientVisitStatus] = useState<string>(lead.clientVisitStatus ?? "Live");
  // Education fields
  const [city, setCity] = useState(lead.city ?? "");
  const [state, setState] = useState(lead.state ?? "");
  const [neetStatus, setNeetStatus] = useState(lead.neetStatus ?? "");
  const [preferredCountry, setPreferredCountry] = useState(
    (lead.preferredCountry && lead.preferredCountry.trim().toLowerCase() !== "others")
      ? lead.preferredCountry
      : ""
  );
  const [preferredUniversity1, setPreferredUniversity1] = useState(lead.preferredUniversity1 ?? "");
  const [preferredUniversity2, setPreferredUniversity2] = useState(lead.preferredUniversity2 ?? "");
  
  // Agent assignment: prioritize lead's existing ownerId, or match by name,
  // or default to current user if the user is a regular agent (never __admin__).
  const [assignAgentId, setAssignAgentId] = useState(() => lead.ownerId ?? "");
  const [adName, setAdName] = useState(lead.adName ?? "");

  useEffect(() => {
    if (!assignAgentId) {
      if (lead.ownerId) {
        setAssignAgentId(lead.ownerId);
      } else if (lead.assignAgent && teamMembers.length > 0) {
        const match = teamMembers.find(
          (m) => m.name.toLowerCase() === lead.assignAgent?.toLowerCase()
        );
        if (match) setAssignAgentId(match.id);
      } else if (currentUserId && currentUserId !== "__admin__") {
        setAssignAgentId(currentUserId);
      }
    }
  }, [currentUserId, assignAgentId, lead.ownerId, lead.assignAgent, teamMembers]);

  const { formNoteText, userNoteText } = useMemo(
    () => extractFormAndUserNotes(lead.notes, lead.formNotes),
    [lead.notes, lead.formNotes]
  );

  const customerFormAnswers = useMemo(() => {
    if (!formNoteText) return [];

    const list: Array<{ q: string; a: string }> = [];
    const lines = formNoteText.split("\n");

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.includes(":")) {
        const clean = line.replace(/^[•\s*-]+/, "").trim();
        const colonIdx = clean.indexOf(":");
        const qRaw = clean.slice(0, colonIdx);
        const aRaw = clean.slice(colonIdx + 1);

        const qNorm = qRaw.toLowerCase().replace(/[\s_-]+/g, "");
        const aLower = aRaw.toLowerCase();

        // Discard any inbox link/url, facebook thread links, and file/sheet names
        if (
          qNorm.includes("inbox") ||
          qNorm.includes("thread") ||
          qNorm.includes("file") ||
          qNorm.includes("sheet") ||
          aLower.includes("business.facebook.com") ||
          aLower.includes("facebook.com/latest") ||
          aLower.includes("nav_ref=thread_view") ||
          aLower.includes(".xls") ||
          aLower.includes(".xlsx") ||
          aLower.includes(".csv")
        ) {
          continue;
        }

        const q = formatQuestionKey(qRaw);
        const a = formatAnswerVal(aRaw);
        if (q) {
          list.push({ q, a: a || "—" });
        }
      } else {
        const clean = line.replace(/^[•\s*-]+/, "").trim();
        const cleanLower = clean.toLowerCase();
        if (
          cleanLower.includes("inbox") ||
          cleanLower.includes("business.facebook.com") ||
          cleanLower.includes("thread_view")
        ) {
          continue;
        }
        if (clean) {
          list.push({ q: clean, a: "" });
        }
      }
    }

    return list;
  }, [formNoteText]);

  // Pipeline fields
  const [color, setColor] = useState(lead.color ?? "");
  const [notes, setNotes] = useState(() => userNoteText);
  const [selectedServices, setSelectedServices] = useState<string[]>(() => {
    if (lead.preferredCountry && lead.preferredCountry.trim().toLowerCase() !== "others") return [lead.preferredCountry];
    if (lead.services && lead.services.length > 0) {
      const valid = lead.services.filter((s) => s && s.trim().toLowerCase() !== "others");
      if (valid.length > 0) return valid;
    }
    return [];
  });
  const [stage, setStage] = useState<Stage>(lead.stage);
  const [value, setValue] = useState<number>(lead.value ?? 0);
  // Payment fields
  const [firstPayment, setFirstPayment] = useState(lead.firstPayment ?? 0);
  const [secondPayment, setSecondPayment] = useState(lead.secondPayment ?? 0);
  const [thirdPaymentAmount, setThirdPaymentAmount] = useState(lead.thirdPaymentAmount ?? 0);
  const [otcAmount, setOtcAmount] = useState(lead.otcAmount ?? 0);
  const [totalServiceCharge, setTotalServiceCharge] = useState(lead.totalServiceCharge ?? 0);
  const [tuitionFee, setTuitionFee] = useState<number>(lead.tuitionFee ?? 0);
  const [hostelFee, setHostelFee] = useState<number>(lead.hostelFee ?? 0);

  // Document state
  const [documents, setDocuments] = useState<LeadDocument[]>(lead.documents ?? []);
  const [proposalDoc, setProposalDoc] = useState<LeadDocument | null>(lead.proposalDoc ?? null);
  const [registrationDoc, setRegistrationDoc] = useState<LeadDocument | null>(lead.registrationDoc ?? null);
  const [admissionLetter, setAdmissionLetter] = useState<LeadDocument | null>(lead.admissionLetter ?? null);
  const [invoices, setInvoices] = useState<LeadDocument[]>(lead.invoices ?? []);
  const [otcInvoices, setOtcInvoices] = useState<LeadDocument[]>(lead.otcInvoices ?? []);
  const [invitationLetter, setInvitationLetter] = useState<LeadDocument | null>(lead.invitationLetter ?? null);
  const [thirdPaymentInvoices, setThirdPaymentInvoices] = useState<LeadDocument[]>(lead.thirdPaymentInvoices ?? []);
  const [visaDocuments, setVisaDocuments] = useState<LeadDocument[]>(lead.visaDocuments ?? []);

  // Upload loading states
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [uploadingProposal, setUploadingProposal] = useState(false);
  const [uploadingRegistration, setUploadingRegistration] = useState(false);
  const [uploadingLetter, setUploadingLetter] = useState(false);
  const [uploadingInvoice, setUploadingInvoice] = useState(false);
  const [uploadingOtcInvoice, setUploadingOtcInvoice] = useState(false);
  const [uploadingInvitationLetter, setUploadingInvitationLetter] = useState(false);
  const [uploadingThirdPaymentInvoice, setUploadingThirdPaymentInvoice] = useState(false);
  const [uploadingVisaDoc, setUploadingVisaDoc] = useState(false);
  const [reviewingDocKey, setReviewingDocKey] = useState<string | null>(null);
  const [acceptingAllDocs, setAcceptingAllDocs] = useState(false);

  // Hydrate labels & live review statuses from edufin.processes for website leads
  useEffect(() => {
    if (!isWebsiteLead(lead)) return;
    let cancelled = false;
    fetch(`/api/leads/${lead.id}/doc-status`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        if (Array.isArray(data.documents)) {
          setDocuments(data.documents);
          onDocumentsChange(data.documents);
        }
        if (data.registrationDoc !== undefined) {
          setRegistrationDoc(data.registrationDoc);
          onRegistrationDocChange(data.registrationDoc);
        }
        if (Array.isArray(data.invoices)) {
          setInvoices(data.invoices);
          onInvoicesChange(data.invoices);
        }
        if (Array.isArray(data.otcInvoices)) {
          setOtcInvoices(data.otcInvoices);
          onOtcInvoicesChange(data.otcInvoices);
        }
        if (Array.isArray(data.thirdPaymentInvoices)) {
          setThirdPaymentInvoices(data.thirdPaymentInvoices);
          onThirdPaymentInvoicesChange(data.thirdPaymentInvoices);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id]);

  // Form state
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [savingUniversities, setSavingUniversities] = useState(false);
  const [showStageConfirm, setShowStageConfirm] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderAt, setReminderAt] = useState<string | undefined>(lead.reminderAt);

  // Refs
  const contentScrollRef = useRef<HTMLDivElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const proposalDocRef = useRef<HTMLInputElement>(null);
  const registrationDocRef = useRef<HTMLInputElement>(null);
  const letterInputRef = useRef<HTMLInputElement>(null);
  const invoiceInputRef = useRef<HTMLInputElement>(null);
  const otcInvoiceInputRef = useRef<HTMLInputElement>(null);
  const invitationLetterInputRef = useRef<HTMLInputElement>(null);
  const thirdPaymentInvoiceInputRef = useRef<HTMLInputElement>(null);
  const visaDocInputRef = useRef<HTMLInputElement>(null);

  // Stage info
  const normalizedLeadStage = normalizeStage(lead.stage);
  const isTrash = normalizedLeadStage === "Trash";
  const is2027 = normalizedLeadStage === "2027";
  const isNonPipeline = isTrash || is2027;
  const pipelineIndex = Math.max(0, PIPELINE_STAGES.indexOf(normalizedLeadStage as any));
  const nextStage = isNonPipeline || normalizedLeadStage === "Visa Process"
    ? undefined
    : (PIPELINE_STAGES[pipelineIndex + 1] as Stage | undefined);
  const isAtFinalStage = normalizedLeadStage === "Visa Process" || isNonPipeline;
  const progressPct = isNonPipeline ? 0 : Math.round(((pipelineIndex + 1) / PIPELINE_STAGES.length) * 100);
  const daysActive = Math.floor((Date.now() - new Date(lead.createdAt).getTime()) / (1000 * 60 * 60 * 24));

  // ── Upload handlers ─────────────────────────────────────────────────────────

  async function uploadSingle(
    url: string, file: File,
    setter: (d: LeadDocument | null) => void,
    parentSetter: (d: LeadDocument | null) => void,
    setUploading: (v: boolean) => void,
    responseKey: string,
  ) {
    setUploading(true);
    setError("");
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch(url, { method: "POST", body: form });
      const data = await res.json();
      if (res.ok) {
        setter(data[responseKey]);
        parentSetter(data[responseKey]);
      } else {
        setError(data.error ?? "Upload failed.");
      }
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function deleteSingle(
    url: string,
    setter: (d: null) => void,
    parentSetter: (d: null) => void,
  ) {
    await fetch(url, { method: "DELETE" });
    setter(null);
    parentSetter(null);
  }

  async function uploadArray(
    url: string, file: File,
    existing: LeadDocument[],
    setter: (d: LeadDocument[]) => void,
    parentSetter: (d: LeadDocument[]) => void,
    setUploading: (v: boolean) => void,
    responseKey: string,
  ) {
    setUploading(true);
    setError("");
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch(url, { method: "POST", body: form });
      const data = await res.json();
      if (res.ok) {
        const updated = [...existing, data[responseKey]];
        setter(updated);
        parentSetter(updated);
      } else {
        setError(data.error ?? "Upload failed.");
      }
    } catch {
      setError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function deleteArray(
    url: string, fileUrl: string,
    existing: LeadDocument[],
    setter: (d: LeadDocument[]) => void,
    parentSetter: (d: LeadDocument[]) => void,
  ) {
    await fetch(url, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: fileUrl }) });
    const updated = existing.filter((d) => d.url !== fileUrl);
    setter(updated);
    parentSetter(updated);
  }

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    if (docInputRef.current) docInputRef.current.value = "";
    for (const f of files) {
      await uploadArray(`/api/leads/${lead.id}/documents`, f, documents, setDocuments, onDocumentsChange, setUploadingDoc, "document");
    }
  };
  const handleDeleteDoc = (url: string) => deleteArray(`/api/leads/${lead.id}/documents`, url, documents, setDocuments, onDocumentsChange);

  const handleUploadProposal = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (proposalDocRef.current) proposalDocRef.current.value = "";
    uploadSingle(`/api/leads/${lead.id}/proposal-doc`, f, setProposalDoc, onProposalDocChange, setUploadingProposal, "proposalDoc");
  };
  const handleDeleteProposal = () => deleteSingle(`/api/leads/${lead.id}/proposal-doc`, setProposalDoc, onProposalDocChange);

  const handleUploadRegistration = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (registrationDocRef.current) registrationDocRef.current.value = "";
    uploadSingle(`/api/leads/${lead.id}/registration-doc`, f, setRegistrationDoc, onRegistrationDocChange, setUploadingRegistration, "registrationDoc");
  };
  const handleDeleteRegistration = () => deleteSingle(`/api/leads/${lead.id}/registration-doc`, setRegistrationDoc, onRegistrationDocChange);

  const handleUploadLetter = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (letterInputRef.current) letterInputRef.current.value = "";
    uploadSingle(`/api/leads/${lead.id}/admission-letter`, f, setAdmissionLetter, onAdmissionLetterChange, setUploadingLetter, "admissionLetter");
  };
  const handleDeleteLetter = () => deleteSingle(`/api/leads/${lead.id}/admission-letter`, setAdmissionLetter, onAdmissionLetterChange);

  const handleUploadInvoice = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (invoiceInputRef.current) invoiceInputRef.current.value = "";
    uploadArray(`/api/leads/${lead.id}/invoices`, f, invoices, setInvoices, onInvoicesChange, setUploadingInvoice, "invoice");
  };
  const handleDeleteInvoice = (url: string) => deleteArray(`/api/leads/${lead.id}/invoices`, url, invoices, setInvoices, onInvoicesChange);

  const handleUploadOtcInvoice = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (otcInvoiceInputRef.current) otcInvoiceInputRef.current.value = "";
    uploadArray(`/api/leads/${lead.id}/otc-invoices`, f, otcInvoices, setOtcInvoices, onOtcInvoicesChange, setUploadingOtcInvoice, "invoice");
  };
  const handleDeleteOtcInvoice = (url: string) => deleteArray(`/api/leads/${lead.id}/otc-invoices`, url, otcInvoices, setOtcInvoices, onOtcInvoicesChange);

  const handleUploadInvitationLetter = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (invitationLetterInputRef.current) invitationLetterInputRef.current.value = "";
    uploadSingle(`/api/leads/${lead.id}/invitation-letter`, f, setInvitationLetter, onInvitationLetterChange, setUploadingInvitationLetter, "invitationLetter");
  };
  const handleDeleteInvitationLetter = () => deleteSingle(`/api/leads/${lead.id}/invitation-letter`, setInvitationLetter, onInvitationLetterChange);

  const handleUploadThirdPaymentInvoice = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (thirdPaymentInvoiceInputRef.current) thirdPaymentInvoiceInputRef.current.value = "";
    uploadArray(`/api/leads/${lead.id}/third-payment-invoices`, f, thirdPaymentInvoices, setThirdPaymentInvoices, onThirdPaymentInvoicesChange, setUploadingThirdPaymentInvoice, "invoice");
  };
  const handleDeleteThirdPaymentInvoice = (url: string) => deleteArray(`/api/leads/${lead.id}/third-payment-invoices`, url, thirdPaymentInvoices, setThirdPaymentInvoices, onThirdPaymentInvoicesChange);

  const handleUploadVisaDoc = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (visaDocInputRef.current) visaDocInputRef.current.value = "";
    uploadArray(`/api/leads/${lead.id}/visa-documents`, f, visaDocuments, setVisaDocuments, onVisaDocumentsChange, setUploadingVisaDoc, "document");
  };
  const handleDeleteVisaDoc = (url: string) => deleteArray(`/api/leads/${lead.id}/visa-documents`, url, visaDocuments, setVisaDocuments, onVisaDocumentsChange);

  async function handleReviewWebsiteDoc(
    field: "documents" | "registrationDoc" | "invoices" | "otcInvoices" | "thirdPaymentInvoices" | "visaDocuments",
    doc: LeadDocument,
    status: "approved" | "rejected",
    rejectionReason?: string
  ) {
    const key = getDocItemKey(doc);
    setReviewingDocKey(key);
    setError("");
    try {
      const res = await fetch(`/api/leads/${lead.id}/doc-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field,
          docKey: doc.docKey,
          stepIndex: doc.stepIndex,
          docName: doc.docName,
          url: doc.url,
          status,
          rejectionReason: rejectionReason || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to update document status.");
        scrollContentToTop();
        return;
      }
      if (field === "registrationDoc" && data.registrationDoc !== undefined) {
        setRegistrationDoc(data.registrationDoc);
        onRegistrationDocChange(data.registrationDoc);
      } else if (field === "documents" && Array.isArray(data.documents)) {
        setDocuments(data.documents);
        onDocumentsChange(data.documents);
      } else if (field === "invoices" && Array.isArray(data.invoices)) {
        setInvoices(data.invoices);
        onInvoicesChange(data.invoices);
      } else if (field === "otcInvoices" && Array.isArray(data.otcInvoices)) {
        setOtcInvoices(data.otcInvoices);
        onOtcInvoicesChange(data.otcInvoices);
      } else if (field === "thirdPaymentInvoices" && Array.isArray(data.thirdPaymentInvoices)) {
        setThirdPaymentInvoices(data.thirdPaymentInvoices);
        onThirdPaymentInvoicesChange(data.thirdPaymentInvoices);
      } else if (field === "visaDocuments" && Array.isArray(data.visaDocuments)) {
        setVisaDocuments(data.visaDocuments);
        onVisaDocumentsChange(data.visaDocuments);
      }
    } catch {
      setError("Failed to update document status.");
      scrollContentToTop();
    } finally {
      setReviewingDocKey(null);
    }
  }

  async function handleAcceptAllWebsiteDocs() {
    setAcceptingAllDocs(true);
    setError("");
    try {
      const res = await fetch(`/api/leads/${lead.id}/doc-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "acceptAll" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to accept all documents.");
        scrollContentToTop();
        return;
      }
      if (data.registrationDoc !== undefined) {
        setRegistrationDoc(data.registrationDoc);
        onRegistrationDocChange(data.registrationDoc);
      }
      if (Array.isArray(data.documents)) {
        setDocuments(data.documents);
        onDocumentsChange(data.documents);
      }
      if (Array.isArray(data.invoices)) {
        setInvoices(data.invoices);
        onInvoicesChange(data.invoices);
      }
      if (Array.isArray(data.otcInvoices)) {
        setOtcInvoices(data.otcInvoices);
        onOtcInvoicesChange(data.otcInvoices);
      }
      if (Array.isArray(data.thirdPaymentInvoices)) {
        setThirdPaymentInvoices(data.thirdPaymentInvoices);
        onThirdPaymentInvoicesChange(data.thirdPaymentInvoices);
      }
      if (Array.isArray(data.visaDocuments)) {
        setVisaDocuments(data.visaDocuments);
        onVisaDocumentsChange(data.visaDocuments);
      }
    } catch {
      setError("Failed to accept all documents.");
      scrollContentToTop();
    } finally {
      setAcceptingAllDocs(false);
    }
  }

  function scrollContentToTop() {
    contentScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }

  const hasSavedUniversity = Boolean(
    (lead.preferredUniversity1 || "").trim() || (lead.preferredUniversity2 || "").trim()
  );

  const sortedUniversityGroups = useMemo(() => {
    const c = (preferredCountry || "").trim().toLowerCase();
    if (!c) return UNIVERSITY_GROUPS;
    return [...UNIVERSITY_GROUPS].sort((a, b) => {
      const aMatch = a.country.toLowerCase().includes(c) || c.includes(a.country.toLowerCase());
      const bMatch = b.country.toLowerCase().includes(c) || c.includes(b.country.toLowerCase());
      if (aMatch && !bMatch) return -1;
      if (!aMatch && bMatch) return 1;
      return 0;
    });
  }, [preferredCountry]);

  async function handleSaveUniversities() {
    if (!preferredUniversity1.trim() && !preferredUniversity2.trim()) {
      setError("Please select at least one university.");
      scrollContentToTop();
      return;
    }
    setSavingUniversities(true);
    setError("");
    const result = await onSubmit({
      preferredUniversity1: preferredUniversity1.trim(),
      preferredUniversity2: preferredUniversity2.trim(),
    });
    setSavingUniversities(false);
    if (result?.error) {
      setError(result.error);
      scrollContentToTop();
    }
  }

  // ── Submit ─────────────────────────────────────────────────────────────────

  async function handleSubmit() {
    setError("");

    if (phone) {
      const cleanPhone = phone.replace(/\D/g, "");
      if (cleanPhone.length > 0 && cleanPhone.length !== 10) {
        setError("Phone number must be exactly 10 digits.");
        scrollContentToTop();
        return;
      }
    }

    // If stage is changing, prompt for any required uploads / sale values or confirmation
    if (stage !== lead.stage) {
      setShowStageConfirm(true);
      return;
    }

    await doSubmit();
  }

  async function doSubmit(saleUpdates?: StageSaleUpdates) {
    setLoading(true);
    const chosenMember = teamMembers.find((m) => m.id === assignAgentId);
    const assignAgentName =
      chosenMember
        ? chosenMember.name
        : assignAgentId === currentUserId && currentUserId !== "__admin__"
        ? currentUserName
        : lead.assignAgent ?? "";

    const effectiveOwnerId = assignAgentId || lead.ownerId || "";

    const cleanCountry = (preferredCountry || selectedServices[0] || "").trim();
    const finalCountry = cleanCountry.toLowerCase() === "others" ? "" : cleanCountry;
    const cleanServices = selectedServices.filter((s) => s && s.trim().toLowerCase() !== "others");
    const effectiveSecond = saleUpdates?.secondPayment !== undefined ? saleUpdates.secondPayment : secondPayment;
    const effectiveOtc = saleUpdates?.otcAmount !== undefined ? saleUpdates.otcAmount : otcAmount;
    const effectiveThird = saleUpdates?.thirdPaymentAmount !== undefined ? saleUpdates.thirdPaymentAmount : thirdPaymentAmount;
    const effectiveValue =
      saleUpdates?.value !== undefined
        ? saleUpdates.value
        : normalizeStage(stage) === "Registration" && (!value || value <= 0) && (!lead.value || lead.value <= 0)
        ? DEFAULT_REGISTRATION_SALE
        : Number(value) || 0;

    const result = await onSubmit({
      name, stage, email, secondaryEmail, phone, color, notes, services: cleanServices,
      city, state, neetStatus, preferredCountry: finalCountry, preferredUniversity1, preferredUniversity2,
      assignAgent: assignAgentName,
      ownerId: effectiveOwnerId,
      adName: adName.trim(),
      firstPayment,
      secondPayment: effectiveSecond,
      thirdPaymentAmount: effectiveThird,
      otcAmount: effectiveOtc,
      totalServiceCharge,
      tuitionFee, hostelFee,
      companyName, designation,
      yearlyVolume: yearlyVolume !== "" ? Number(yearlyVolume) : 0,
      rateOfferedCN: rateOfferedCN !== "" ? Number(rateOfferedCN) : 0,
      rateOfferedCard: rateOfferedCard !== "" ? Number(rateOfferedCard) : 0,
      rateOfferedTTDD: rateOfferedTTDD !== "" ? Number(rateOfferedTTDD) : 0,
      nextFollowUp, feedback, clientVisitStatus,
      value: effectiveValue,
    });
    setLoading(false);
    if (result.error) {
      setError(result.error);
      scrollContentToTop();
    } else {
      onClose();
    }
  }

  const tabs = [
    { id: "main", label: "Main" },
    { id: "statistics", label: "Statistics" },
    { id: "media", label: "Media" },
    { id: "tasks", label: "Tasks" },
  ] as const;

  const needsPanDoc = (lead.stage as string) === "KYC Pending";
  const needsPassportDoc = (lead.stage as string) === "KYC Approved";
  const needsFormA2Doc = lead.serviceType === "Outward Remittance" && (lead.stage as string) === "Rate Locked";

  const totalDocs = documents.length + (proposalDoc ? 1 : 0) + (registrationDoc ? 1 : 0) +
    (admissionLetter ? 1 : 0) + invoices.length + otcInvoices.length +
    (invitationLetter ? 1 : 0) + thirdPaymentInvoices.length + visaDocuments.length;

  const hasUnacceptedWebsiteDocs = useMemo(() => {
    const all: Array<LeadDocument | null | undefined> = [
      registrationDoc,
      ...documents,
      ...invoices,
      ...otcInvoices,
      ...thirdPaymentInvoices,
      ...visaDocuments,
    ];
    return all.some((d) => isWebsiteUploadedDoc(d) && d?.status !== "approved");
  }, [registrationDoc, documents, invoices, otcInvoices, thirdPaymentInvoices, visaDocuments]);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-xs" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex justify-end overflow-hidden pointer-events-none">
        {/* Left Chat Link Panel */}
        <div className="hidden 2xl:flex flex-1 min-w-0 flex-col bg-zinc-50/80 border-r border-zinc-200 pointer-events-auto">
          <div className="flex-none px-4 py-3.5 flex items-center gap-3 border-b border-zinc-200 bg-white">
            <div className={`flex h-8 w-8 flex-none items-center justify-center rounded-xl bg-gradient-to-br ${getGradient(lead.name)} text-xs font-bold text-white shadow-2xs`}>
              {initials(lead.name)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full shrink-0 ${stageColor[lead.stage] ?? "bg-zinc-400"}`} />
                <p className="text-xs font-black text-zinc-900 truncate">{lead.stage}</p>
              </div>
              <p className="text-[11px] font-medium text-zinc-500 mt-0.5">{lead.channel} · Chat</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {chatLoading ? (
              <div className="space-y-4 pt-2">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
                    <div className={`h-8 rounded-2xl animate-pulse ${i % 2 === 0 ? "w-36 bg-zinc-200" : "w-28 bg-emerald-100"}`} />
                  </div>
                ))}
              </div>
            ) : !convId ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100 mb-3 border border-zinc-200/80">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-zinc-400">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <p className="text-xs font-bold text-zinc-700">No conversation linked</p>
                <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">Start a chat from the Chats page to link it here.</p>
              </div>
            ) : chatMessages.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <p className="text-xs text-zinc-400 font-medium">No messages yet</p>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.from === "me" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-xs leading-snug shadow-2xs ${
                    msg.from === "me"
                      ? "bg-emerald-600 text-white rounded-br-none"
                      : "bg-white text-zinc-800 border border-zinc-200/80 rounded-bl-none"
                  }`}>
                    <p>{msg.text}</p>
                    <p className={`text-[10px] mt-1 ${msg.from === "me" ? "text-emerald-100" : "text-zinc-400"}`}>
                      {new Date(msg.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                    </p>
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {convId && (
            <div className="flex-none border-t border-zinc-200 bg-white px-3 py-3 flex items-end gap-2">
              <textarea
                value={msgInput}
                onChange={(e) => setMsgInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                placeholder="Type a message…"
                rows={1}
                className="flex-1 resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 transition-all"
              />
              <button
                onClick={handleSend}
                disabled={!msgInput.trim() || sending}
                className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition-colors shadow-2xs"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2L11 13"/><path d="M22 2L15 22 11 13 2 9l20-7z"/>
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Right Drawer */}
        <div className="flex w-full max-w-lg min-w-0 shrink-0 flex-col bg-white shadow-2xl pointer-events-auto">
          {/* Header */}
          <div className="bg-white border-b border-zinc-200 flex-none">
            <div className="flex items-center gap-3 px-5 py-3.5">
              <button onClick={onClose} className="flex-none p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
              <div className={`flex h-10 w-10 flex-none items-center justify-center rounded-2xl bg-gradient-to-br ${getGradient(name || lead.name)} text-xs font-bold text-white shadow-2xs`}>
                {initials(name || lead.name)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold text-zinc-900 leading-tight truncate">{name || lead.name}</span>
                  <span className="text-[11px] font-medium text-zinc-400 shrink-0">({formatRelativeTime(lead.createdAt)})</span>
                </div>
                <div className="flex items-center flex-wrap gap-2 mt-1">
                  {(phone || lead.phone) && (
                    <a
                      href={`tel:${phone || lead.phone}`}
                      className="inline-flex items-center gap-1 text-[11.5px] font-bold text-zinc-700 hover:text-emerald-700 transition-colors"
                      title="Call lead"
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-zinc-400 shrink-0">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      <span>{phone || lead.phone}</span>
                    </a>
                  )}
                  {isWebsiteLead(lead) ? (
                    <LeadPlatformBadge channel={lead.channel} platform={lead.platform} />
                  ) : (
                    <span className="inline-flex items-center rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10.5px] font-bold text-zinc-700">
                      {lead.channel}
                    </span>
                  )}
                  {(adName || lead.adName) && (
                    <span
                      className="inline-flex items-center gap-1 rounded-md bg-indigo-50 border border-indigo-200/80 px-1.5 py-0.5 text-[10.5px] font-bold text-indigo-700 max-w-[200px] truncate"
                      title={`Ad: ${adName || lead.adName}`}
                    >
                      Ad: {adName || lead.adName}
                    </span>
                  )}
                  {!isAtFinalStage && (
                    <span className="text-[11px] font-extrabold text-emerald-600">{progressPct}%</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowReminderModal(true)}
                className={`relative flex h-8 w-8 items-center justify-center rounded-xl transition-all border shrink-0 ${
                  reminderAt
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 shadow-2xs"
                    : "bg-zinc-50 text-zinc-400 border-zinc-200 hover:bg-zinc-100 hover:text-zinc-700"
                }`}
                title={reminderAt ? `Reminder active: ${new Date(reminderAt).toLocaleString()}` : "Set reminder"}
                aria-label="Reminder"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={reminderAt ? "text-emerald-600" : "text-zinc-400"}>
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {reminderAt && (
                  <span className="absolute -top-1 -right-1 flex h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                )}
              </button>

              <button onClick={onClose} className="flex-none p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
              </button>
            </div>

            <div className="h-1 bg-zinc-100 overflow-hidden">
              <div
                className={`h-1 transition-all ${stageColor[lead.stage] ?? "bg-emerald-500"}`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Tab navigation */}
            <div className="flex border-t border-zinc-200 px-3 bg-zinc-50/50">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 py-2.5 text-xs font-bold transition-all border-b-2 ${
                    activeTab === tab.id
                      ? "text-emerald-800 border-emerald-600 font-extrabold"
                      : "text-zinc-500 border-transparent hover:text-zinc-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

        {/* ── Scrollable content ─────────────────────────────────────────────── */}
        <div ref={contentScrollRef} className="flex-1 overflow-y-auto">

          {/* Error banner */}
          {error && (
            <div className="mx-4 mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</div>
          )}

          {/* ── MAIN TAB ──────────────────────────────────────────────────── */}
          {activeTab === "main" && (
            <div className="pb-4">
              {/* ── Compact Customer Form Answers (Matches ViewNoteModal popup) ── */}
              {customerFormAnswers.length > 0 && (
                <div className="px-5 pt-3 pb-1">
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 px-3.5 py-2.5 shadow-2xs">
                    <span className="text-[9.5px] font-black uppercase tracking-wider text-indigo-800 block mb-1.5">
                      Customer Form Answers
                    </span>
                    <div className="divide-y divide-indigo-100/60 text-xs">
                      {customerFormAnswers.map((ans, idx) => (
                        <div
                          key={idx}
                          className="flex items-start justify-between gap-2.5 py-1 first:pt-0 last:pb-0 min-w-0"
                        >
                          <span className="font-semibold text-zinc-600 text-[11.5px] max-w-[50%] shrink-0 break-words">{ans.q}:</span>
                          <span className="font-extrabold text-zinc-900 text-right text-[11.5px] max-w-[50%] break-words">
                            {ans.a || "—"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── Choose University Prompt (Website leads only, hides once saved) ── */}
              {isWebsiteLead(lead) && !hasSavedUniversity && (
                <div className="px-5 pt-3 pb-1">
                  <div className="rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-3 shadow-2xs space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-wider text-sky-800 block">
                          Choose University
                        </span>
                        <p className="text-[11px] text-sky-900/75 mt-0.5 leading-snug">
                          Select university options to update Step 2 (Selection of University) on the student&apos;s website portal.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      <div>
                        <label className="block text-[10.5px] font-bold text-zinc-600 mb-1">
                          University 1
                        </label>
                        <select
                          value={preferredUniversity1}
                          onChange={(e) => setPreferredUniversity1(e.target.value)}
                          className="w-full rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all"
                        >
                          <option value="">Select University 1</option>
                          {sortedUniversityGroups.map((group) => (
                            <optgroup key={group.country} label={group.country}>
                              {group.universities.map((uni) => (
                                <option key={uni} value={uni}>{uni}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10.5px] font-bold text-zinc-600 mb-1">
                          University 2 (Optional)
                        </label>
                        <select
                          value={preferredUniversity2}
                          onChange={(e) => setPreferredUniversity2(e.target.value)}
                          className="w-full rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900 outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all"
                        >
                          <option value="">Select University 2 (Optional)</option>
                          {sortedUniversityGroups.map((group) => (
                            <optgroup key={group.country} label={group.country}>
                              {group.universities.map((uni) => (
                                <option key={uni} value={uni}>{uni}</option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex justify-end pt-0.5">
                      <button
                        type="button"
                        onClick={handleSaveUniversities}
                        disabled={savingUniversities || (!preferredUniversity1.trim() && !preferredUniversity2.trim())}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-sky-700 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                      >
                        {savingUniversities ? "Saving..." : "Save Universities"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <SectionHeader
                label="Notes"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                }
              />
              <div className="px-5 py-2">
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                  placeholder="Add notes about this lead..."
                  className="w-full resize-none text-xs font-medium text-zinc-900 bg-zinc-50/70 border border-zinc-200/80 rounded-xl px-3 py-2.5 outline-none focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100 placeholder:text-zinc-400 transition-all"
                />
              </div>

              <SectionHeader
                label="Contact Information"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-zinc-400">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
                  </svg>
                }
              />
              <FieldRow
                label="Contact name"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <circle cx="12" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                  </svg>
                }
              >
                <input value={name} onChange={(e) => setName(e.target.value)} required className={inputCls} placeholder="Name" />
              </FieldRow>

              <FieldRow
                label="Phone"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                  </svg>
                }
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="tel"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                    className={inputCls}
                    placeholder="e.g. 9876543210"
                  />
                  {phone && (
                    <a
                      href={`https://wa.me/91${phone.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-none p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors border border-emerald-200/80"
                      title="Open WhatsApp chat"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/>
                      </svg>
                    </a>
                  )}
                </div>
              </FieldRow>

              <FieldRow
                label="Email"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                  </svg>
                }
              >
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="email@example.com" />
              </FieldRow>

              <FieldRow
                label="Email ID (Secondary)"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                  </svg>
                }
              >
                <input type="email" value={secondaryEmail} onChange={(e) => setSecondaryEmail(e.target.value)} className={inputCls} placeholder="secondary@example.com" />
              </FieldRow>

              <FieldRow
                label="City"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                  </svg>
                }
              >
                <input value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} placeholder="City name" />
              </FieldRow>

              <FieldRow
                label="State"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                  </svg>
                }
              >
                <input value={state} onChange={(e) => setState(e.target.value)} className={inputCls} placeholder="State name" />
              </FieldRow>

              <SectionHeader
                label="Education & Preferences"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-zinc-400">
                    <path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>
                  </svg>
                }
              />

              <FieldRow
                label="NEET Status"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
                  </svg>
                }
              >
                <select value={neetStatus} onChange={(e) => setNeetStatus(e.target.value)} className={selectCls}>
                  <option value="">Select NEET Status</option>
                  {NEET_STATUS_OPTIONS.filter(Boolean).map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </FieldRow>

              <FieldRow
                label="Preferred Country"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
                  </svg>
                }
              >
                <select
                  value={preferredCountry}
                  onChange={(e) => {
                    const c = e.target.value;
                    setPreferredCountry(c);
                    if (c && !selectedServices.includes(c)) {
                      setSelectedServices((prev) => [c, ...prev.filter((x) => x !== c)]);
                    }
                  }}
                  className={selectCls}
                >
                  <option value="">Select Preferred Country</option>
                  {COUNTRY_OPTIONS.filter((c) => c.toLowerCase() !== "others").map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </FieldRow>

              <FieldRow
                label="Preferred University 1"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M3 21h18M5 21V7l7-4 7 4v14M9 10v4M15 10v4"/>
                  </svg>
                }
              >
                <input
                  list="universities-list"
                  value={preferredUniversity1}
                  onChange={(e) => setPreferredUniversity1(e.target.value)}
                  className={inputCls}
                  placeholder="Select or enter University 1"
                />
              </FieldRow>

              <FieldRow
                label="Preferred University 2"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M3 21h18M5 21V7l7-4 7 4v14M9 10v4M15 10v4"/>
                  </svg>
                }
              >
                <input
                  list="universities-list"
                  value={preferredUniversity2}
                  onChange={(e) => setPreferredUniversity2(e.target.value)}
                  className={inputCls}
                  placeholder="Select or enter University 2"
                />
              </FieldRow>
              <datalist id="universities-list">
                {POPULAR_UNIVERSITIES.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>

              <SectionHeader
                label="Pipeline & Assignment"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-zinc-400">
                    <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
                  </svg>
                }
              />

              <FieldRow
                label="Sale"
                icon={
                  <span className="text-xs font-bold text-zinc-400">₹</span>
                }
              >
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={value === 0 ? "" : value}
                    onChange={(e) => setValue(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <FieldRow
                label="Assign agent"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/>
                  </svg>
                }
              >
                <select
                  value={assignAgentId}
                  onChange={(e) => setAssignAgentId(e.target.value)}
                  className={selectCls}
                >
                  <option value="">Select agent</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} {m.id === currentUserId && currentUserId !== "__admin__" ? "(You)" : ""} {m.isLeadPaused ? `(Paused${m.leadPauseReason ? `: ${m.leadPauseReason}` : ""})` : ""}
                    </option>
                  ))}
                  {!teamMembers.length && currentUserId && currentUserId !== "__admin__" && (
                    <option value={currentUserId}>{currentUserName} (You)</option>
                  )}
                  {!teamMembers.length && !currentUserId && (
                    <option value="">Loading...</option>
                  )}
                </select>
                {lead.ownerId && assignAgentId && assignAgentId !== lead.ownerId && (
                  <p role="status" className="mt-1 text-xs text-amber-600">Saving moves this lead back to Initial Contact.</p>
                )}
              </FieldRow>

              <FieldRow
                label="Channel"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                  </svg>
                }
              >
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-2.5 py-1 text-xs font-bold text-zinc-800">
                  {lead.channel}
                </span>
              </FieldRow>

              <FieldRow
                label="Ad Name"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="m3 11 18-5v12L3 13v-2z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>
                  </svg>
                }
              >
                <input
                  value={adName}
                  onChange={(e) => setAdName(e.target.value)}
                  className={inputCls}
                  placeholder="e.g. Komal Airport (B)"
                />
              </FieldRow>

              <FieldRow
                label="Stage"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>
                  </svg>
                }
              >
                <select
                  value={stage}
                  onChange={(e) => {
                    const newStage = e.target.value as Stage;
                    setStage(newStage);
                    if (normalizeStage(newStage) === "Registration" && (!value || value <= 0)) {
                      setValue(DEFAULT_REGISTRATION_SALE);
                    }
                    const reqSteps = getStageTransitionSteps(
                      { ...lead, admissionLetter, invitationLetter, secondPayment, otcAmount, thirdPaymentAmount },
                      lead.stage,
                      newStage
                    );
                    if (reqSteps.length > 0 && normalizeStage(newStage) !== normalizeStage(lead.stage)) {
                      setShowStageConfirm(true);
                    }
                  }}
                  className={selectCls}
                >
                  {STAGES.map((s) => (
                    <option key={s} value={s}>
                      {s} {s === lead.stage ? "(current)" : ""}
                    </option>
                  ))}
                </select>
              </FieldRow>

              <FieldRow
                label="Card colour"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
                  </svg>
                }
              >
                <div className="flex items-center gap-1.5 py-1">
                  {LEAD_COLORS.map((c) => (
                    <button key={c.value} type="button" title={c.label} onClick={() => setColor(c.value)}
                      className={`h-5 w-5 rounded-full border-2 ${c.dot} transition-all hover:scale-110 ${color === c.value ? "border-zinc-700 scale-110 ring-2 ring-offset-1 ring-zinc-400" : "border-white shadow"}`}
                    />
                  ))}
                </div>
              </FieldRow>

              <FieldRow
                label="Set Reminder"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                  </svg>
                }
              >
                <button
                  type="button"
                  onClick={() => setShowReminderModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition-all shadow-2xs"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                  Set Reminder Alert
                </button>
              </FieldRow>

              <SectionHeader
                label="Fees & Payments"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <rect x="2" y="4" width="20" height="16" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>
                  </svg>
                }
              />
              <FieldRow label="1st Payment" icon={<span className="text-xs font-bold text-zinc-400">₹</span>}>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={firstPayment === 0 ? "" : firstPayment}
                    onChange={(e) => setFirstPayment(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <FieldRow label="2nd Payment" icon={<span className="text-xs font-bold text-zinc-400">₹</span>}>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={secondPayment === 0 ? "" : secondPayment}
                    onChange={(e) => setSecondPayment(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <FieldRow label="3rd Payment" icon={<span className="text-xs font-bold text-zinc-400">₹</span>}>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={thirdPaymentAmount === 0 ? "" : thirdPaymentAmount}
                    onChange={(e) => setThirdPaymentAmount(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <FieldRow label="OTC" icon={<span className="text-xs font-bold text-zinc-400">₹</span>}>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={otcAmount === 0 ? "" : otcAmount}
                    onChange={(e) => setOtcAmount(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <FieldRow label="Total Service Charge" icon={<span className="text-xs font-bold text-zinc-400">₹</span>}>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={totalServiceCharge === 0 ? "" : totalServiceCharge}
                    onChange={(e) => setTotalServiceCharge(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <FieldRow label="Tuition Fee" icon={<span className="text-xs font-bold text-zinc-400">₹</span>}>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={tuitionFee === 0 ? "" : tuitionFee}
                    onChange={(e) => setTuitionFee(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <FieldRow label="Hostel Fee" icon={<span className="text-xs font-bold text-zinc-400">₹</span>}>
                <div className="relative flex items-center">
                  <span className="absolute left-2.5 text-xs font-bold text-zinc-400 select-none">₹</span>
                  <input
                    type="number"
                    min="0"
                    value={hostelFee === 0 ? "" : hostelFee}
                    onChange={(e) => setHostelFee(e.target.value === "" ? 0 : Number(e.target.value))}
                    className={`${inputCls} pl-6 font-bold`}
                    placeholder="0"
                  />
                </div>
              </FieldRow>

              <SectionHeader
                label="Stage Documents & Invoices"
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-zinc-400">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>
                  </svg>
                }
                action={
                  isWebsiteLead(lead) && hasUnacceptedWebsiteDocs ? (
                    <button
                      type="button"
                      onClick={handleAcceptAllWebsiteDocs}
                      disabled={acceptingAllDocs}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[10.5px] font-bold text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {acceptingAllDocs ? "Accepting..." : "✓ Accept All"}
                    </button>
                  ) : undefined
                }
              />
              <SingleDocRow leadId={lead?.id} label="Upload Proposal Documents" doc={proposalDoc} uploading={uploadingProposal} inputRef={proposalDocRef} onUpload={handleUploadProposal} onDelete={handleDeleteProposal} />
              <SingleDocRow leadId={lead?.id} label="Upload Registration Invoice" doc={registrationDoc} uploading={uploadingRegistration} inputRef={registrationDocRef} onUpload={handleUploadRegistration} onDelete={handleDeleteRegistration} reviewingKey={reviewingDocKey} onReview={(doc, st, reason) => handleReviewWebsiteDoc("registrationDoc", doc, st, reason)} />
              <SingleDocRow leadId={lead?.id} label="Admission Letter/Offer Letter Upload" doc={admissionLetter} uploading={uploadingLetter} inputRef={letterInputRef} onUpload={handleUploadLetter} onDelete={handleDeleteLetter} />
              <ArrayDocRow leadId={lead?.id} label="2nd Payment invoice Upload" docs={invoices} uploading={uploadingInvoice} inputRef={invoiceInputRef} onUpload={handleUploadInvoice} onDelete={handleDeleteInvoice} reviewingKey={reviewingDocKey} onReview={(doc, st, reason) => handleReviewWebsiteDoc("invoices", doc, st, reason)} />
              <ArrayDocRow leadId={lead?.id} label="OTC Payment Invoice Upload" docs={otcInvoices} uploading={uploadingOtcInvoice} inputRef={otcInvoiceInputRef} onUpload={handleUploadOtcInvoice} onDelete={handleDeleteOtcInvoice} reviewingKey={reviewingDocKey} onReview={(doc, st, reason) => handleReviewWebsiteDoc("otcInvoices", doc, st, reason)} />
              <SingleDocRow leadId={lead?.id} label="Invitation letter upload" doc={invitationLetter} uploading={uploadingInvitationLetter} inputRef={invitationLetterInputRef} onUpload={handleUploadInvitationLetter} onDelete={handleDeleteInvitationLetter} />
              <ArrayDocRow leadId={lead?.id} label="3rd Payment invoice upload" docs={thirdPaymentInvoices} uploading={uploadingThirdPaymentInvoice} inputRef={thirdPaymentInvoiceInputRef} onUpload={handleUploadThirdPaymentInvoice} onDelete={handleDeleteThirdPaymentInvoice} reviewingKey={reviewingDocKey} onReview={(doc, st, reason) => handleReviewWebsiteDoc("thirdPaymentInvoices", doc, st, reason)} />
              <ArrayDocRow leadId={lead?.id} label="Visa upload" docs={visaDocuments} uploading={uploadingVisaDoc} inputRef={visaDocInputRef} onUpload={handleUploadVisaDoc} onDelete={handleDeleteVisaDoc} reviewingKey={reviewingDocKey} onReview={(doc, st, reason) => handleReviewWebsiteDoc("visaDocuments", doc, st, reason)} />
              <ArrayDocRow leadId={lead?.id} label="General Documents" docs={documents} uploading={uploadingDoc} inputRef={docInputRef} onUpload={handleUploadDoc} onDelete={handleDeleteDoc} reviewingKey={reviewingDocKey} onReview={(doc, st, reason) => handleReviewWebsiteDoc("documents", doc, st, reason)} />
            </div>
          )}

          {/* ── STATISTICS TAB ─────────────────────────────────────────────── */}
          {activeTab === "statistics" && (
            <div className="pb-4">
              <SectionHeader label="Activity" />
              <div className="px-5 py-4">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-5xl font-bold text-indigo-500">{daysActive}</span>
                </div>
                <p className="text-sm text-indigo-400 font-medium">Days active</p>
              </div>

              <div className="space-y-0">
                {[
                  { label: "Total documents", value: String(totalDocs) },
                  { label: "General files", value: String(documents.length) },
                  { label: "Stage invoices", value: String(invoices.length + otcInvoices.length + thirdPaymentInvoices.length) },
                  { label: "Visa documents", value: String(visaDocuments.length) },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between px-5 py-2.5 border-b border-zinc-100">
                    <span className="text-sm text-zinc-600">{row.label}</span>
                    <span className="text-sm font-semibold text-zinc-900">{row.value}</span>
                  </div>
                ))}
              </div>

              <SectionHeader label="Pipeline Progress" />
              <div className="px-5 py-3 space-y-2.5">
                {PIPELINE_STAGES.map((s, i) => (
                  <div key={s} className="flex items-center gap-3">
                    <div className={`h-2 w-2 rounded-full flex-none ${!isNonPipeline && i <= pipelineIndex ? (stageColor[s] ?? "bg-zinc-400") : "bg-zinc-200"}`} />
                    <span className={`text-xs flex-1 ${!isNonPipeline && i === pipelineIndex ? "font-semibold text-zinc-900" : !isNonPipeline && i < pipelineIndex ? "text-zinc-500 line-through" : "text-zinc-400"}`}>{s}</span>
                    {!isNonPipeline && i === pipelineIndex && <span className="text-[10px] font-semibold text-brand-600 bg-brand-50 rounded-full px-2 py-0.5">Current</span>}
                    {!isNonPipeline && i < pipelineIndex && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-brand-500"><path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                  </div>
                ))}
              </div>

              <SectionHeader label="Lead Info" />
              <div className="px-5 py-1 space-y-0">
                {[
                  { label: "Created", value: formatRelativeTime(lead.createdAt) },
                  { label: "Channel", value: lead.channel },
                  ...(lead.platform ? [{ label: "Platform", value: lead.platform === "fb" ? "Facebook" : lead.platform === "ig" ? "Instagram" : lead.platform.toUpperCase() }] : []),
                  ...(lead.campaign ? [{ label: "Campaign", value: lead.campaign }] : []),
                  ...(lead.adset ? [{ label: "AdSet", value: lead.adset }] : []),
                  ...((adName || lead.adName) ? [{ label: "Ad Name", value: adName || lead.adName! }] : []),
                  { label: "ID", value: lead.id.slice(0, 8).toUpperCase() },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2.5 border-b border-zinc-100">
                    <span className="text-sm text-zinc-500">{row.label}</span>
                    <span className="text-sm text-zinc-900 font-medium">{row.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── MEDIA TAB ──────────────────────────────────────────────────── */}
          {activeTab === "media" && (
            <div className="pb-4">
              <SectionHeader label="General Documents" />
              <div className="px-5 pt-1">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <p className="text-xs text-zinc-400">{documents.length} of 10 files uploaded</p>
                  <div className="flex items-center gap-2">
                    {isWebsiteLead(lead) && documents.some((d) => isWebsiteUploadedDoc(d) && d.status !== "approved") && (
                      <button
                        type="button"
                        onClick={handleAcceptAllWebsiteDocs}
                        disabled={acceptingAllDocs}
                        className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        {acceptingAllDocs ? "Accepting..." : "✓ Accept All"}
                      </button>
                    )}
                    {documents.length < 10 && (
                      <button type="button" onClick={() => docInputRef.current?.click()} disabled={uploadingDoc}
                        className="flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>
                        {uploadingDoc ? "Uploading..." : "Upload file"}
                      </button>
                    )}
                  </div>
                  <input ref={docInputRef} type="file" className="hidden" onChange={handleUploadDoc} />
                </div>
                {documents.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center rounded-xl border border-dashed border-zinc-200">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-zinc-300 mb-2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                    <p className="text-sm text-zinc-400">No files uploaded yet</p>
                    <p className="text-xs text-zinc-300 mt-0.5">Click Upload to add files</p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {documents.map((doc, idx) => (
                      <li key={`${doc.docKey || doc.url}-${idx}`} className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 space-y-1.5">
                        <div className="flex items-center gap-3">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-zinc-400"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                          <div className="flex-1 min-w-0">
                            {doc.label && (
                              <p className="text-[11px] font-extrabold text-zinc-800 truncate">{doc.label}</p>
                            )}
                            <a href={getLeadFileViewUrl(lead?.id, doc)} target="_blank" rel="noreferrer" className="block truncate text-xs text-brand-600 hover:underline">{doc.name}</a>
                          </div>
                          <span className="shrink-0 text-[10px] text-zinc-400">{formatRelativeTime(doc.uploadedAt)}</span>
                          <button type="button" onClick={() => handleDeleteDoc(doc.url)} className="shrink-0 text-zinc-300 hover:text-red-500">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
                          </button>
                        </div>
                        {isWebsiteUploadedDoc(doc) && (
                          <DocVerificationBlock
                            doc={doc}
                            reviewingKey={reviewingDocKey}
                            onReview={(d, st, reason) => handleReviewWebsiteDoc("documents", d, st, reason)}
                          />
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
          {/* ── EVENTS TAB ────────────────────────────────────────────────── */}
          {activeTab === "tasks" && (
            <div className="pb-4">
              <div className="flex items-center justify-between px-5 pt-4 pb-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">Tasks</p>
                  <p className="text-xs text-zinc-500 mt-0.5">{leadTasks.length} linked task{leadTasks.length !== 1 ? "s" : ""}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewEvent((v) => !v)}
                  className="flex items-center gap-1.5 rounded-xl bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-700 transition-colors"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>
                  New task
                </button>
              </div>

              {/* New event form */}
              {showNewEvent && (
                <form onSubmit={handleAddEvent} className="mx-4 mb-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
                  {newEventError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{newEventError}</div>
                  )}
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Title</label>
                    <input
                      required
                      value={newEventTitle}
                      onChange={(e) => setNewEventTitle(e.target.value)}
                      placeholder="e.g. Follow-up call"
                      className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 transition-colors"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Type</label>
                      <select
                        value={newEventType}
                        onChange={(e) => setNewEventType(e.target.value as TaskType)}
                        className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 transition-colors"
                      >
                        <option value="call">Call</option>
                        <option value="email">Email</option>
                        <option value="meeting">Meeting</option>
                        <option value="message">Message</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-zinc-500">Date &amp; time</label>
                      <input
                        required
                        type="datetime-local"
                        value={newEventDate}
                        onChange={(e) => setNewEventDate(e.target.value)}
                        className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-brand-400 focus:outline-none focus:ring-2 focus:ring-brand-100 transition-colors"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => { setShowNewEvent(false); setNewEventError(""); }}
                      className="flex-1 rounded-xl border border-zinc-200 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={newEventSaving}
                      className="flex-1 rounded-xl bg-brand-600 py-2 text-xs font-semibold text-white hover:bg-brand-700 disabled:opacity-60 transition-colors"
                    >
                      {newEventSaving ? "Adding..." : "Add task"}
                    </button>
                  </div>
                </form>
              )}

              {/* Event list */}
              {tasksLoading ? (
                <div className="space-y-2 px-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex gap-3 items-center animate-pulse rounded-2xl border border-zinc-100 p-3">
                      <div className="h-8 w-8 rounded-xl bg-zinc-200" />
                      <div className="flex-1 space-y-1.5">
                        <div className="h-3 w-32 rounded bg-zinc-200" />
                        <div className="h-2.5 w-20 rounded bg-zinc-100" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : leadTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-14 text-center px-4">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-zinc-100">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-zinc-400">
                      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  </div>
                  <p className="text-xs font-semibold text-zinc-500">No tasks yet</p>
                  <p className="mt-1 text-xs text-zinc-400">Add a call, meeting, or reminder for this lead.</p>
                </div>
              ) : (
                <ul className="space-y-2 px-4">
                  {leadTasks.map((task) => {
                    const typeColor: Record<string, string> = { call: "bg-blue-50 text-blue-600", email: "bg-amber-50 text-amber-600", meeting: "bg-violet-50 text-violet-600", message: "bg-brand-50 text-brand-600" };
                    const typeIcon: Record<string, string> = {
                      call: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.71 3.41 2 2 0 0 1 3.68 1h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 9A16 16 0 0 0 15 16.09l1.36-1.37a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 23 16.92z",
                      email: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z",
                      meeting: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2",
                      message: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
                    };
                    const due = new Date(task.dueDate);
                    const isPast = due < new Date() && !task.done;
                    return (
                      <li key={task.id} className={`group flex items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors ${task.done ? "border-zinc-100 bg-zinc-50/50 opacity-60" : isPast ? "border-red-100 bg-red-50/30" : "border-zinc-200 bg-white"}`}>
                        <input
                          type="checkbox"
                          checked={task.done}
                          onChange={(e) => handleToggleTask(task.id, e.target.checked)}
                          className="h-4 w-4 flex-none rounded border-zinc-300 accent-brand-600"
                        />
                        <span className={`flex h-8 w-8 flex-none items-center justify-center rounded-xl ${typeColor[task.type]}`}>
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d={typeIcon[task.type]} />
                          </svg>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className={`truncate text-xs font-semibold ${task.done ? "text-zinc-400 line-through" : "text-zinc-900"}`}>{task.title}</p>
                          <p className={`text-[11px] mt-0.5 ${isPast && !task.done ? "text-red-500 font-semibold" : "text-zinc-400"}`}>
                            {due.toLocaleDateString(undefined, { month: "short", day: "numeric" })} {due.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          className="flex-none text-zinc-200 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-all"
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* ── Stage change confirmation overlay ─────────────────────────────── */}
        {showStageConfirm && (
          <ConfirmStageModal
            lead={{
              id: lead.id,
              name: name || lead.name,
              channel: lead.channel,
              platform: lead.platform,
              value,
              admissionLetter,
              invitationLetter,
              secondPayment,
              otcAmount,
              thirdPaymentAmount,
            }}
            from={lead.stage}
            to={stage}
            loading={loading}
            onDocUploaded={(docPatch) => {
              if ("admissionLetter" in docPatch) {
                setAdmissionLetter(docPatch.admissionLetter);
                onAdmissionLetterChange(docPatch.admissionLetter);
              } else {
                setInvitationLetter(docPatch.invitationLetter);
                onInvitationLetterChange(docPatch.invitationLetter);
              }
            }}
            onConfirm={(saleUpdates) => {
              setShowStageConfirm(false);
              if (typeof saleUpdates.value === "number") setValue(saleUpdates.value);
              if (typeof saleUpdates.secondPayment === "number") setSecondPayment(saleUpdates.secondPayment);
              if (typeof saleUpdates.otcAmount === "number") setOtcAmount(saleUpdates.otcAmount);
              if (typeof saleUpdates.thirdPaymentAmount === "number") setThirdPaymentAmount(saleUpdates.thirdPaymentAmount);
              doSubmit(saleUpdates);
            }}
            onCancel={() => setShowStageConfirm(false)}
          />
        )}

        {/* ── Footer ─────────────────────────────────────────────────────────── */}
        <div className="flex-none flex items-center justify-between gap-3 px-5 py-3.5 border-t border-zinc-200/80 bg-zinc-50/50 backdrop-blur-xs">
          <button
            type="button"
            onClick={onDelete}
            className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
            </svg>
            Delete
          </button>
          <div className="flex items-center gap-2.5">
            {error && (
              <span className="text-xs font-semibold text-red-600 truncate max-w-[180px]" title={error}>
                {error}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 px-4 py-2 text-xs font-bold text-zinc-700 shadow-2xs transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white transition-all shadow-sm shadow-emerald-600/20 active:scale-[0.98] disabled:opacity-60 flex items-center gap-1.5"
            >
              {loading ? (
                <>
                  <svg className="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Saving...
                </>
              ) : (
                "Save changes"
              )}
            </button>
          </div>
        </div>
        </div>{/* end lead drawer */}
      </div>{/* end split container */}

      {showReminderModal && (
        <SetReminderModal
          leadId={lead.id}
          leadName={lead.name}
          initialReminderAt={reminderAt}
          initialNote={notes || lead.notes}
          onClose={() => setShowReminderModal(false)}
          onSaved={(newReminderAt, note) => {
            setReminderAt(newReminderAt);
            setNotes(note);
            lead.reminderAt = newReminderAt;
          }}
          onCleared={() => {
            setReminderAt(undefined);
            lead.reminderAt = undefined;
          }}
        />
      )}
    </>
  );
}
