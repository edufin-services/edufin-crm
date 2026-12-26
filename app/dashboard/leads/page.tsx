"use client";

import { useCallback, useEffect, useMemo, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CHANNELS, COUNTRY_OPTIONS, DEFAULT_REGISTRATION_SALE, SERVICES, STAGES, STAGE_LABELS, STAGE_META, getStageTransitionSteps, isPaymentSaleStage, isWebsiteLead, normalizeStage, stageRequiresSaleInput, type Channel, type Stage } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/format";
import { LeadPlatformBadge } from "@/app/components/LeadPlatformBadge";
import LeadDrawer, { type DrawerLead, type LeadDocument, type LeadUpdate } from "./LeadDrawer";
import SetReminderModal from "./SetReminderModal";
import ViewNoteModal, { getNoteStatus } from "./ViewNoteModal";
import { playReminderChime, sendBrowserNotification } from "@/lib/sound";
import ConfirmModal from "@/app/components/ConfirmModal";
import BulkActionBar from "@/app/components/BulkActionBar";
import ConfirmStageModal, { type StageSaleUpdates } from "@/app/components/ConfirmStageModal";
import DragStageBar from "@/app/components/DragStageBar";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { useKanbanDragScroll } from "@/lib/useKanbanDragScroll";

type Lead = DrawerLead & { value: number };

// ── Stage meta & labels ────────────────────────────────────────────────────────
const stageMeta = STAGE_META;

// ── Country options list ────────────────────────────────────────────────────────
const COUNTRY_SERVICES = COUNTRY_OPTIONS;

// ── Card colour styling ────────────────────────────────────────────────────────
const LEAD_COLORS = [
  { value: "",        bg: "bg-white",          border: "border-zinc-200/90",   accent: "" },
  { value: "sky",     bg: "bg-[#0284c7]",      border: "border-[#0369a1]",    accent: "" },
  { value: "emerald", bg: "bg-[#059669]",      border: "border-[#047857]",    accent: "" },
  { value: "amber",   bg: "bg-[#d97706]",      border: "border-[#b45309]",    accent: "" },
  { value: "violet",  bg: "bg-[#7c3aed]",      border: "border-[#6d28d9]",    accent: "" },
  { value: "rose",    bg: "bg-[#e11d48]",      border: "border-[#be123c]",    accent: "" },
  { value: "orange",  bg: "bg-[#ea580c]",      border: "border-[#c2410c]",    accent: "" },
];

function isColoredCard(color?: string): boolean {
  return Boolean(color && color !== "");
}

function cardBg(color?: string, isWebsite?: boolean) {
  const c = LEAD_COLORS.find((x) => x.value === (color ?? "")) ?? LEAD_COLORS[0];
  if (c.value === "") {
    if (isWebsite) {
      return "bg-gradient-to-br from-sky-50/95 via-white to-cyan-50/75 border-sky-300 text-zinc-900 shadow-[0_2px_10px_rgba(14,165,233,0.12)] hover:border-sky-400 hover:shadow-[0_4px_14px_rgba(14,165,233,0.18)]";
    }
    return "bg-white border-zinc-200/90 text-zinc-900 shadow-2xs hover:shadow-md";
  }
  return `${c.bg} ${c.border} text-white shadow-md shadow-zinc-900/10`;
}

function tableRowBg(color?: string, isWebsite?: boolean) {
  switch (color) {
    case "sky":
      return "bg-[#0284c7] text-white hover:bg-[#0369a1]";
    case "emerald":
      return "bg-[#059669] text-white hover:bg-[#047857]";
    case "amber":
      return "bg-[#d97706] text-white hover:bg-[#b45309]";
    case "violet":
      return "bg-[#7c3aed] text-white hover:bg-[#6d28d9]";
    case "rose":
      return "bg-[#e11d48] text-white hover:bg-[#be123c]";
    case "orange":
      return "bg-[#ea580c] text-white hover:bg-[#c2410c]";
    default:
      if (isWebsite) {
        return "bg-sky-50/40 hover:bg-sky-50/80 text-zinc-900 border-l-4 border-l-transparent";
      }
      return "bg-white hover:bg-zinc-50/90 text-zinc-900 border-l-4 border-l-transparent";
  }
}

// ── Avatar helpers ─────────────────────────────────────────────────────────────
const GRADIENTS: Record<string, string> = {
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
const grad = (name: string) => GRADIENTS[name[0]?.toUpperCase() ?? "A"] ?? "from-zinc-400 to-zinc-600";
const initials = (name: string) => name.split(" ").slice(0, 2).map((n) => n[0]).join("").toUpperCase();

export function getReminderStatus(reminderAt?: string | null): {
  state: "none" | "overdue" | "duesoon" | "today" | "future";
  label: string;
  relativeText: string;
  dateText: string;
} {
  if (!reminderAt) {
    return { state: "none", label: "Set reminder", relativeText: "", dateText: "" };
  }
  const fireTime = new Date(reminderAt).getTime();
  if (isNaN(fireTime)) {
    return { state: "none", label: "Set reminder", relativeText: "", dateText: "" };
  }
  const now = Date.now();
  const diffMs = fireTime - now;

  const dateObj = new Date(reminderAt);
  const dateText = dateObj.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  const isToday =
    dateObj.getDate() === new Date().getDate() &&
    dateObj.getMonth() === new Date().getMonth() &&
    dateObj.getFullYear() === new Date().getFullYear();

  if (diffMs <= 0) {
    const pastMinutes = Math.floor(Math.abs(diffMs) / (60 * 1000));
    const overdueText =
      pastMinutes < 1
        ? "Due now"
        : pastMinutes < 60
        ? `${pastMinutes}m overdue`
        : pastMinutes < 1440
        ? `${Math.floor(pastMinutes / 60)}h overdue`
        : `${Math.floor(pastMinutes / 1440)}d overdue`;

    return { state: "overdue", label: overdueText, relativeText: overdueText, dateText };
  }

  if (diffMs <= 2 * 60 * 60 * 1000) {
    const inMinutes = Math.max(1, Math.floor(diffMs / (60 * 1000)));
    return { state: "duesoon", label: `Due in ${inMinutes}m`, relativeText: `In ${inMinutes}m`, dateText };
  }

  if (isToday) {
    const timeOnly = dateObj.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
    return { state: "today", label: `Today ${timeOnly}`, relativeText: `Today ${timeOnly}`, dateText };
  }

  const shortDate = dateObj.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
  const timeOnly = dateObj.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  return { state: "future", label: `${shortDate}, ${timeOnly}`, relativeText: `${shortDate}, ${timeOnly}`, dateText };
}

// ── Skeleton card ──────────────────────────────────────────────────────────────
function SkeletonCard() {
  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-4 w-28 rounded bg-zinc-200" />
        <div className="h-3 w-12 rounded bg-zinc-100" />
      </div>
      <div className="mt-3 h-3 w-24 rounded bg-zinc-100" />
      <div className="mt-3 flex gap-2">
        <div className="h-5 w-14 rounded-lg bg-zinc-100" />
        <div className="h-5 w-20 rounded-lg bg-zinc-100" />
      </div>
      <div className="mt-4 flex items-center justify-between pt-2 border-t border-zinc-100">
        <div className="flex gap-2">
          <div className="h-7 w-7 rounded-xl bg-zinc-100" />
          <div className="h-7 w-7 rounded-xl bg-zinc-100" />
        </div>
        <div className="h-7 w-20 rounded-xl bg-zinc-200" />
      </div>
    </div>
  );
}

// ── Main page content ──────────────────────────────────────────────────────────
function LeadsPageContent() {
  const searchParams = useSearchParams();
  const targetLeadId = searchParams.get("leadId") || searchParams.get("id");

  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("leads_view_mode");
      if (saved === "kanban" || saved === "table") {
        setViewMode(saved);
      }
    } catch {}
  }, []);

  function handleSetViewMode(mode: "kanban" | "table") {
    setViewMode(mode);
    try {
      localStorage.setItem("leads_view_mode", mode);
    } catch {}
  }

  // ── Sideways scrolling (3 stages at a time) ──────────────────────────────
  const kanbanBoardRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScroll = useCallback(() => {
    const el = kanbanBoardRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 10);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 10);
  }, []);

  useEffect(() => {
    const el = kanbanBoardRef.current;
    if (!el) return;
    checkScroll();
    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);
    return () => {
      el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [viewMode, leads, checkScroll]);

  const scrollBoard = (direction: "left" | "right") => {
    const el = kanbanBoardRef.current;
    if (!el) return;
    // Each column is 290px + 12px gap = 302px. 3 stages = 906px
    const distance = 302 * 3;
    el.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  const [modalStage, setModalStage] = useState<Stage | null>(null);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<Stage | null>(null);
  useKanbanDragScroll(kanbanBoardRef, Boolean(draggingId));
  const [leadToDelete, setLeadToDelete] = useState<{ id: string; name: string; stage?: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters State
  const [showFilterPopover, setShowFilterPopover] = useState(false);
  const [stageFilter, setStageFilter] = useState<string>("All Stages");
  const [channelFilter, setChannelFilter] = useState<Channel | "All">("All");
  const [serviceFilter, setServiceFilter] = useState<string>("All Services");
  const [locationFilter, setLocationFilter] = useState<string>("All Locations");
  const [datePreset, setDatePreset] = useState<"All Time" | "Today" | "Yesterday" | "7 Days" | "30 Days" | "Custom">("All Time");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");

  const [pendingStage, setPendingStage] = useState<{ id: string; from: Stage; to: Stage } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [viewingNoteLead, setViewingNoteLead] = useState<Lead | null>(null);
  const [reminderLead, setReminderLead] = useState<Lead | null>(null);
  const [myId, setMyId] = useState<string>("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  // Ensure body scroll is unlocked
  useEffect(() => {
    document.body.style.overflow = "";
    document.body.classList.remove("modal-open");
  }, []);

  // ── Reminder notifications ──────────────────────────────────────────────────
  type ReminderAlert = { leadId: string; leadName: string; note: string; firedAt: Date };
  const [reminderAlerts, setReminderAlerts] = useState<ReminderAlert[]>([]);
  const firedReminderIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    fetch("/api/leads")
      .then((r) => r.json())
      .then((d) => setLeads(d.leads ?? []))
      .finally(() => setLoading(false));

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => { if (d.user?.id) setMyId(d.user.id); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (targetLeadId && leads.length > 0) {
      const matched = leads.find((l) => l.id === targetLeadId);
      if (matched) {
        setEditingLead(matched);
      }
    }
  }, [targetLeadId, leads]);

  useEffect(() => {
    function checkReminders() {
      const now = Date.now();
      let hasFiredNew = false;

      leads.forEach((lead) => {
        if (!lead.reminderAt) return;
        const fireTime = new Date(lead.reminderAt).getTime();
        if (fireTime <= now && !firedReminderIds.current.has(lead.id)) {
          firedReminderIds.current.add(lead.id);
          hasFiredNew = true;
          setReminderAlerts((prev) => [
            ...prev,
            { leadId: lead.id, leadName: lead.name, note: lead.notes ?? "", firedAt: new Date() },
          ]);

          sendBrowserNotification(`Reminder: ${lead.name}`, {
            tag: lead.id,
            body: lead.notes ? `${lead.notes}` : "Follow up reminder is due now.",
          });
        }
      });

      if (hasFiredNew) {
        playReminderChime();
      }
    }

    checkReminders();
    const interval = setInterval(checkReminders, 15_000);
    return () => clearInterval(interval);
  }, [leads]);

  function dismissReminder(leadId: string) {
    setReminderAlerts((prev) => prev.filter((a) => a.leadId !== leadId));
    fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reminderAt: null }),
    }).then(() => {
      setLeads((prev) => prev.map((l) => l.id === leadId ? { ...l, reminderAt: undefined } : l));
    });
  }

  function snoozeReminder(leadId: string, duration: 15 | 60 | "tomorrow" = 15) {
    let target = new Date();
    if (duration === 15) {
      target = new Date(Date.now() + 15 * 60 * 1000);
    } else if (duration === 60) {
      target = new Date(Date.now() + 60 * 60 * 1000);
    } else if (duration === "tomorrow") {
      target.setDate(target.getDate() + 1);
      target.setHours(9, 0, 0, 0);
    }

    const newTime = target.toISOString();
    setReminderAlerts((prev) => prev.filter((a) => a.leadId !== leadId));
    firedReminderIds.current.delete(leadId);
    fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reminderAt: newTime }),
    }).then(() => {
      setLeads((prev) => prev.map((l) => l.id === leadId ? { ...l, reminderAt: newTime } : l));
    });
  }

  async function handleAddDeal(deal: {
    name: string; channel: Channel; stage: Stage; phone: string; services?: string[]; notes?: string; value?: number; city?: string; state?: string;
  }) {
    const res = await fetch("/api/leads", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(deal),
    });
    const data = await res.json();
    if (res.ok) { setLeads((p) => [data.lead, ...p]); setModalStage(null); }
    return data;
  }

  async function handleSaveNote(leadId: string, newNote: string, newFormNote?: string) {
    const payload: Record<string, string> = { notes: newNote };
    if (newFormNote !== undefined) payload.formNotes = newFormNote;
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId
            ? { ...l, notes: newNote, ...(newFormNote !== undefined ? { formNotes: newFormNote } : {}) }
            : l
        )
      );
    }
  }

  function handleStageChange(id: string, toStage: Stage) {
    const lead = leads.find((l) => l.id === id);
    if (!lead || lead.stage === toStage) return;
    setPendingStage({ id, from: lead.stage, to: toStage });
  }

  async function handleDirectStageChange(id: string, newStage: Stage) {
    const prevLead = leads.find((l) => l.id === id);
    if (!prevLead || prevLead.stage === newStage) return;

    if (getStageTransitionSteps(prevLead, prevLead.stage, newStage).length > 0) {
      handleStageChange(id, newStage);
      return;
    }

    const optimisticRegValue =
      normalizeStage(newStage) === "Registration" &&
      normalizeStage(prevLead.stage) !== "Registration" &&
      (!prevLead.value || prevLead.value <= 0)
        ? { value: DEFAULT_REGISTRATION_SALE }
        : {};

    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage: newStage, ...optimisticRegValue } : l)));
    setEditingLead((prev) => (prev?.id === id ? { ...prev, stage: newStage, ...optimisticRegValue } : prev));

    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stage: newStage }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, stage: prevLead.stage, value: prevLead.value } : l)));
      setEditingLead((prev) => (prev?.id === id ? { ...prev, stage: prevLead.stage, value: prevLead.value } : prev));
      setErrorMsg(data.error ?? "Failed to update stage.");
    } else if (data?.lead) {
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...data.lead } : l)));
      setEditingLead((prev) => (prev?.id === id ? { ...prev, ...data.lead } : prev));
    }
  }

  async function confirmStageChange(saleUpdates: StageSaleUpdates) {
    if (!pendingStage) return;
    setConfirmLoading(true);
    const payload: { stage: Stage } & StageSaleUpdates = {
      stage: pendingStage.to,
      ...saleUpdates,
    };
    const targetId = pendingStage.id;
    const targetTo = pendingStage.to;
    const res = await fetch(`/api/leads/${targetId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    setConfirmLoading(false);
    setPendingStage(null);
    if (res.ok) {
      const updatedPatch = data?.lead
        ? data.lead
        : { stage: targetTo, ...saleUpdates };
      setLeads((p) => p.map((l) => (l.id === targetId ? { ...l, ...updatedPatch } : l)));
      setEditingLead((p) => (p?.id === targetId ? { ...p, ...updatedPatch } : p));
    } else {
      setErrorMsg(data.error ?? "Cannot move to that stage.");
    }
  }

  function requestDelete(id: string) {
    const target = leads.find((l) => l.id === id);
    setLeadToDelete({ id, name: target?.name || "this lead", stage: target?.stage });
  }

  async function handleConfirmDelete() {
    if (!leadToDelete) return;
    const id = leadToDelete.id;
    const isAlreadyTrash = leadToDelete.stage === "Trash";
    setIsDeleting(true);
    try {
      if (isAlreadyTrash) {
        setLeads((p) => p.filter((l) => l.id !== id));
        if (editingLead?.id === id) setEditingLead(null);
        setLeadToDelete(null);
        await fetch(`/api/leads/${id}?permanent=true`, { method: "DELETE" });
      } else {
        setLeads((p) => p.map((l) => (l.id === id ? { ...l, stage: "Trash" } : l)));
        if (editingLead?.id === id) setEditingLead((p) => (p ? { ...p, stage: "Trash" } : null));
        setLeadToDelete(null);
        await fetch(`/api/leads/${id}`, { method: "DELETE" });
      }
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleUpdateDeal(id: string, data: Partial<LeadUpdate>) {
    const res = await fetch(`/api/leads/${id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
    });
    const body = await res.json();
    if (res.ok) {
      if (myId && body.lead.ownerId && body.lead.ownerId !== myId) {
        setLeads((p) => p.filter((l) => l.id !== id));
        setEditingLead((p) => (p?.id === id ? null : p));
      } else {
        setLeads((p) => p.map((l) => l.id === id ? { ...l, ...body.lead } : l));
        setEditingLead((p) => p?.id === id ? { ...p, ...body.lead } : p);
      }
    }
    return body;
  }

  function patchLead(id: string, patch: Partial<Lead>) {
    setLeads((p) => p.map((l) => l.id === id ? { ...l, ...patch } : l));
    setEditingLead((p) => p?.id === id ? { ...p, ...patch } : p);
  }

  // ── Dynamic filter options ───────────────────────────────────────────────────
  const availableServices = useMemo(() => {
    const set = new Set<string>(COUNTRY_SERVICES);
    leads.forEach((l) => {
      if (Array.isArray(l.services)) l.services.forEach((s) => s && set.add(s));
      if (l.preferredCountry) set.add(l.preferredCountry);
    });
    return Array.from(set);
  }, [leads]);

  const availableLocations = useMemo(() => {
    const locs = new Set<string>();
    leads.forEach((l) => {
      if (l.city?.trim()) locs.add(l.city.trim());
      else if (l.state?.trim()) locs.add(l.state.trim());
    });
    return Array.from(locs).sort();
  }, [leads]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (datePreset !== "All Time") count++;
    if (stageFilter !== "All Stages") count++;
    if (channelFilter !== "All") count++;
    if (serviceFilter !== "All Services") count++;
    if (locationFilter !== "All Locations") count++;
    return count;
  }, [datePreset, stageFilter, channelFilter, serviceFilter, locationFilter]);

  function handleResetFilters() {
    setDatePreset("All Time");
    setStartDate("");
    setEndDate("");
    setStageFilter("All Stages");
    setChannelFilter("All");
    setServiceFilter("All Services");
    setLocationFilter("All Locations");
  }

  // ── Filtered leads list ───────────────────────────────────────────────────────
  // ── Bulk selection ──
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const togglePick = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      // 1. Stage Filter
      const matchStage = stageFilter === "All Stages" || l.stage === stageFilter;

      // 2. Channel Filter
      const normPlat = (l.platform || "").toLowerCase();
      const matchChannel =
        channelFilter === "All" ||
        l.channel === channelFilter ||
        (channelFilter === "Facebook" && (l.channel === "Facebook" || normPlat === "fb" || normPlat.includes("face"))) ||
        (channelFilter === "Instagram" && (l.channel === "Instagram" || normPlat === "ig" || normPlat.includes("insta"))) ||
        (channelFilter === "Meta Ads" && (l.channel === "Meta Ads" || normPlat === "fb" || normPlat === "ig")) ||
        (channelFilter === "Website" && isWebsiteLead(l));

      // 3. Service Filter
      const activeServices = (l.services && l.services.length > 0 ? l.services : l.serviceType ? [l.serviceType] : [])
        .filter((s) => Boolean(s) && s !== "Tours & Packages");
      const matchService =
        serviceFilter === "All Services" ||
        activeServices.includes(serviceFilter) ||
        (serviceFilter === "Domestic Tours" && (l.services?.includes("Tours & Packages") || l.serviceType === "Tours & Packages"));

      // 4. Location Filter
      const matchLocation =
        locationFilter === "All Locations" ||
        l.city?.toLowerCase() === locationFilter.toLowerCase() ||
        l.state?.toLowerCase() === locationFilter.toLowerCase();

      // 5. Date Range Filter
      let matchDate = true;
      if (datePreset !== "All Time") {
        const leadTime = new Date(l.createdAt).getTime();
        const now = new Date();

        if (datePreset === "Today") {
          const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
          const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
          matchDate = leadTime >= startOfToday && leadTime <= endOfToday;
        } else if (datePreset === "Yesterday") {
          const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0).getTime();
          const endOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999).getTime();
          matchDate = leadTime >= startOfYesterday && leadTime <= endOfYesterday;
        } else if (datePreset === "7 Days") {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7, 0, 0, 0, 0);
          matchDate = leadTime >= d.getTime();
        } else if (datePreset === "30 Days") {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30, 0, 0, 0, 0);
          matchDate = leadTime >= d.getTime();
        } else if (datePreset === "Custom") {
          if (startDate) {
            const [sy, sm, sd] = startDate.split("-").map(Number);
            const start = new Date(sy, (sm || 1) - 1, sd || 1, 0, 0, 0, 0).getTime();
            matchDate = matchDate && leadTime >= start;
          }
          if (endDate) {
            const [ey, em, ed] = endDate.split("-").map(Number);
            const end = new Date(ey, (em || 1) - 1, ed || 1, 23, 59, 59, 999).getTime();
            matchDate = matchDate && leadTime <= end;
          }
        }
      }

      return matchStage && matchChannel && matchService && matchLocation && matchDate;
    }).sort((a, b) => {
      const timeA = new Date(a.createdAt || 0).getTime();
      const timeB = new Date(b.createdAt || 0).getTime();
      return sortOrder === "desc" ? timeB - timeA : timeA - timeB;
    });
  }, [leads, stageFilter, channelFilter, serviceFilter, locationFilter, datePreset, startDate, endDate, sortOrder]);

  const confirmedCount = filteredLeads.filter((l) => (l.stage as string) === "Visa Success" || (l.stage as string) === "Confirmed").length;
  const total = filteredLeads.length;

  return (
    <div className="flex h-full flex-col gap-0">

      {/* ── Top Header Bar ──────────────────────────────────────────────────── */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black text-zinc-900 tracking-tight">Leads &amp; Pipeline</h1>
            <span className="rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-0.5 border border-emerald-200/80">
              Active CRM
            </span>
          </div>
          <p className="mt-1 text-xs text-zinc-500 font-medium">Manage and convert enquiry leads through your 13-stage pipeline</p>
        </div>

        <div className="flex items-center gap-3">
          {/* View mode toggle: [ || ] (Kanban) and [ = ] (List) */}
          <div className="flex items-center rounded-xl border border-zinc-200 bg-zinc-100 p-1 shadow-2xs">
            <button
              onClick={() => handleSetViewMode("kanban")}
              className={`flex items-center justify-center rounded-lg p-2 transition-all ${
                viewMode === "kanban" ? "bg-white text-zinc-900 shadow-xs ring-1 ring-black/5" : "text-zinc-500 hover:text-zinc-800"
              }`}
              title="Kanban View"
              aria-label="Kanban View"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="18" rx="1"/><rect x="14" y="3" width="7" height="18" rx="1"/></svg>
            </button>
            <button
              onClick={() => handleSetViewMode("table")}
              className={`flex items-center justify-center rounded-lg p-2 transition-all ${
                viewMode === "table" ? "bg-white text-zinc-900 shadow-xs ring-1 ring-black/5" : "text-zinc-500 hover:text-zinc-800"
              }`}
              title="List View"
              aria-label="List View"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
            </button>
          </div>

          {/* Sideways scroll buttons (3 stages at a time) */}
          {viewMode === "kanban" && (
            <div className="flex items-center rounded-xl border border-zinc-200 bg-zinc-100 p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => scrollBoard("left")}
                disabled={!canScrollLeft}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-600 hover:text-zinc-900 hover:bg-white disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                title="Scroll left 3 stages"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
                <span className="hidden sm:inline">3 Stages</span>
              </button>
              <button
                type="button"
                onClick={() => scrollBoard("right")}
                disabled={!canScrollRight}
                className="flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-zinc-600 hover:text-zinc-900 hover:bg-white disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer"
                title="Scroll right 3 stages"
              >
                <span className="hidden sm:inline">3 Stages</span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>
          )}

          {/* New Lead Button */}
          <button
            onClick={() => setModalStage("Initial Contact")}
            className="flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-emerald-600/20 active:scale-95 transition-all"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" strokeLinecap="round"/></svg>
            New Lead
          </button>
        </div>
      </div>

      {/* ── Stats + Filters Row ──────────────────────────────────────────────── */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        {/* Stat Chips */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-3.5 rounded-2xl border border-zinc-200/80 bg-white px-5 py-2.5 shadow-2xs">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider leading-none">TOTAL ENQUIRIES</p>
              <p className="text-2xl font-black text-zinc-900 leading-tight mt-0.5">{loading ? "—" : total}</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-5 py-2.5 shadow-2xs">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            </div>
            <div>
              <p className="text-[10px] font-extrabold text-emerald-600 uppercase tracking-wider leading-none">CONFIRMED</p>
              <p className="text-2xl font-black text-emerald-700 leading-tight mt-0.5">{loading ? "—" : confirmedCount}</p>
            </div>
          </div>
        </div>

        {/* Filters Button with Dropdown Popover */}
        <div className="relative">
          <button
            onClick={() => setShowFilterPopover((p) => !p)}
            className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition-all shadow-2xs ${
              activeFilterCount > 0 || showFilterPopover
                ? "border-emerald-500 bg-emerald-50/60 text-emerald-800 ring-2 ring-emerald-100"
                : "border-zinc-200/90 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
            }`}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">
                {activeFilterCount}
              </span>
            )}
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              className={`transition-transform duration-200 ${showFilterPopover ? "rotate-180" : ""}`}
            >
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>

          {/* Floating Filter Popover */}
          {showFilterPopover && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setShowFilterPopover(false)} />
              <div className="absolute right-0 top-full mt-1.5 w-[380px] max-w-[95vw] z-40 rounded-2xl bg-white p-4 shadow-2xl border border-zinc-200/90 max-h-[calc(100vh-130px)] overflow-y-auto animate-fadeIn">
                {/* Popover Header */}
                <div className="flex items-center justify-between pb-2.5 border-b border-zinc-100">
                  <div className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-zinc-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    <h3 className="text-xs font-black text-zinc-900">Filter Leads</h3>
                  </div>
                  <button
                    onClick={() => setShowFilterPopover(false)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition-colors"
                    title="Close"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round"/>
                    </svg>
                  </button>
                </div>

                {/* Date Range Section */}
                <div className="pt-2.5">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1.5">
                    Date Range
                  </label>
                  <div className="flex items-center gap-1 p-0.5 bg-zinc-100/90 rounded-xl">
                    {(["All Time", "Today", "Yesterday", "7 Days", "30 Days", "Custom"] as const).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDatePreset(preset)}
                        className={`flex-1 py-1 text-[11px] font-bold rounded-lg transition-all text-center ${
                          datePreset === preset
                            ? "bg-zinc-900 text-white shadow-2xs"
                            : "text-zinc-600 hover:text-zinc-900 hover:bg-white/50"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>

                  {datePreset === "Custom" && (
                    <div className="mt-2 flex items-center gap-1.5 p-1.5 rounded-xl bg-zinc-50 border border-zinc-200">
                      <div className="flex-1">
                        <span className="block text-[9px] font-bold text-zinc-400 uppercase">From</span>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full text-[11px] font-semibold bg-transparent text-zinc-800 focus:outline-none"
                        />
                      </div>
                      <span className="text-zinc-300 font-bold text-xs">→</span>
                      <div className="flex-1">
                        <span className="block text-[9px] font-bold text-zinc-400 uppercase">To</span>
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full text-[11px] font-semibold bg-transparent text-zinc-800 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* 2-Column Grid */}
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  {/* Stage */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1">
                      Stage
                    </label>
                    <div className="relative">
                      <select
                        value={stageFilter}
                        onChange={(e) => setStageFilter(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-zinc-200 bg-zinc-50/80 pl-2.5 pr-7 py-1.5 text-xs font-bold text-zinc-800 hover:border-zinc-300 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all cursor-pointer"
                      >
                        <option value="All Stages">All Stages</option>
                        {STAGES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    </div>
                  </div>

                  {/* Source Channel */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1">
                      Source Channel
                    </label>
                    <div className="relative">
                      <select
                        value={channelFilter}
                        onChange={(e) => setChannelFilter(e.target.value as any)}
                        className="w-full appearance-none rounded-xl border border-zinc-200 bg-zinc-50/80 pl-2.5 pr-7 py-1.5 text-xs font-bold text-zinc-800 hover:border-zinc-300 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all cursor-pointer"
                      >
                        <option value="All">All Channels</option>
                        {CHANNELS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    </div>
                  </div>

                  {/* Service (Travel CRM) */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1">
                      Service
                    </label>
                    <div className="relative">
                      <select
                        value={serviceFilter}
                        onChange={(e) => setServiceFilter(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-zinc-200 bg-zinc-50/80 pl-2.5 pr-7 py-1.5 text-xs font-bold text-zinc-800 hover:border-zinc-300 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all cursor-pointer"
                      >
                        <option value="All Services">All Services</option>
                        {availableServices.map((svc) => (
                          <option key={svc} value={svc}>{svc}</option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    </div>
                  </div>

                  {/* Location */}
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-zinc-400 mb-1">
                      Location
                    </label>
                    <div className="relative">
                      <select
                        value={locationFilter}
                        onChange={(e) => setLocationFilter(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-zinc-200 bg-zinc-50/80 pl-2.5 pr-7 py-1.5 text-xs font-bold text-zinc-800 hover:border-zinc-300 focus:border-emerald-500 focus:bg-white focus:outline-none transition-all cursor-pointer"
                      >
                        <option value="All Locations">All Locations</option>
                        {availableLocations.map((loc) => (
                          <option key={loc} value={loc}>{loc}</option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-3 pt-2.5 border-t border-zinc-100 flex items-center justify-between">
                  <div>
                    {activeFilterCount > 0 ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="text-xs font-bold text-red-600 hover:text-red-700 hover:underline flex items-center gap-1"
                      >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                        Clear filters ({activeFilterCount})
                      </button>
                    ) : (
                      <span className="text-xs text-zinc-400 font-medium">No active filters</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFilterPopover(false)}
                    className="rounded-xl bg-zinc-900 px-4 py-1.5 text-xs font-bold text-white hover:bg-zinc-800 transition-colors shadow-2xs"
                  >
                    Done
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── MAIN CONTENT (KANBAN OR TABLE VIEW) ───────────────────────────────── */}
      {viewMode === "kanban" ? (
        /* ── Kanban board: 13 Stages horizontally scrollable board matching screenshot ── */
        <div className="relative w-full">
          {/* Floating Sideways Navigation Buttons (3 stages at a time) */}
          <div className="sticky top-28 z-20 pointer-events-none flex justify-between w-full h-0">
            <button
              type="button"
              onClick={() => scrollBoard("left")}
              disabled={!canScrollLeft}
              className={`pointer-events-auto -mt-3.5 -ml-1 sm:-ml-2 flex h-11 w-11 items-center justify-center rounded-full bg-white text-zinc-700 shadow-xl border border-zinc-200/90 ring-1 ring-black/5 backdrop-blur-md transition-all duration-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none cursor-pointer ${
                canScrollLeft ? "opacity-95" : "opacity-0 pointer-events-none"
              }`}
              title="Scroll left 3 stages"
              aria-label="Scroll left 3 stages"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </button>

            <button
              type="button"
              onClick={() => scrollBoard("right")}
              disabled={!canScrollRight}
              className={`pointer-events-auto -mt-3.5 -mr-1 sm:-mr-2 flex h-11 w-11 items-center justify-center rounded-full bg-white text-zinc-700 shadow-xl border border-zinc-200/90 ring-1 ring-black/5 backdrop-blur-md transition-all duration-200 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 hover:scale-110 active:scale-95 disabled:opacity-0 disabled:pointer-events-none cursor-pointer ${
                canScrollRight ? "opacity-95" : "opacity-0 pointer-events-none"
              }`}
              title="Scroll right 3 stages"
              aria-label="Scroll right 3 stages"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
          </div>

          <div
            ref={kanbanBoardRef}
            className="flex gap-3 overflow-x-auto pb-6 min-h-[calc(100vh-210px)] items-start w-full pr-2"
          >
          {STAGES.map((stage) => {
            const meta = stageMeta[stage] ?? stageMeta["Initial Contact"];
            const stageLabel = STAGE_LABELS[stage] ?? stage.toUpperCase();
            const deals = filteredLeads
              .filter((l) => normalizeStage(l.stage) === stage)
              .sort((a, b) => {
                const timeA = new Date(a.createdAt || 0).getTime();
                const timeB = new Date(b.createdAt || 0).getTime();
                return sortOrder === "desc" ? timeB - timeA : timeA - timeB;
              });
            const stageTotalValue = deals.reduce((acc, l) => acc + (l.value || 0), 0);

            return (
              <div
                key={stage}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverStage !== stage) setDragOverStage(stage);
                }}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragOverStage(stage);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverStage((p) => (p === stage ? null : p));
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverStage(null);
                  const id = e.dataTransfer.getData("text/plain") || draggingId;
                  if (id) handleStageChange(id, stage);
                  setDraggingId(null);
                }}
                className={`flex w-[290px] min-w-[290px] shrink-0 flex-col rounded-2xl bg-[#f8fafc] p-2.5 transition-all duration-200 border border-zinc-200/80 h-fit shadow-2xs ${
                  dragOverStage === stage ? "ring-2 ring-emerald-500 bg-emerald-50/40 border-emerald-300 scale-[1.01]" : ""
                }`}
              >
                {/* Column header matching screenshot */}
                <div className="mb-2.5 px-1 pt-1 pb-1 flex flex-col items-center text-center">
                  <h2 className="text-[12px] font-black text-zinc-900 uppercase tracking-wider">{stageLabel}</h2>
                  <p className="mt-0.5 text-[11px] font-semibold text-zinc-500">
                    {deals.length} leads • ₹{stageTotalValue.toLocaleString("en-IN")}
                  </p>
                  <div className={`mt-2 h-1 w-full rounded-full ${meta.lineColor || "bg-sky-400"}`} />
                </div>

                {/* Cards list: natural flow without inner column scrollbars */}
                <div className="flex flex-col gap-2.5">
                  {loading ? (
                    <>
                      <SkeletonCard />
                      <SkeletonCard />
                    </>
                  ) : deals.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 px-3 text-center rounded-xl border border-dashed border-zinc-200/90 bg-white/40">
                      <p className="text-[11px] text-zinc-400 font-semibold">No enquiries in {stageLabel}</p>
                    </div>
                  ) : (
                    deals.map((deal) => {
                      const isColored = isColoredCard(deal.color);
                      const isWebsite = isWebsiteLead(deal);
                      const noteStatus = getNoteStatus(deal.notes, deal.formNotes);
                      const remStatus = getReminderStatus(deal.reminderAt);
                      const locText = deal.city?.trim() || deal.state?.trim() || "";

                      const displayServices = (
                        deal.preferredCountry
                          ? [deal.preferredCountry]
                          : deal.services && deal.services.length > 0
                          ? deal.services
                          : []
                      ).filter((svc) => Boolean(svc) && svc.trim().toLowerCase() !== "others");

                      return (
                        <div
                          key={deal.id}
                          draggable
                          onClick={() => setEditingLead(deal)}
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", deal.id);
                            e.dataTransfer.effectAllowed = "move";
                            setDraggingId(deal.id);
                          }}
                          onDragEnd={() => { setDraggingId(null); setDragOverStage(null); }}
                          className={`group relative cursor-pointer rounded-2xl border p-3 transition-all duration-150 hover:-translate-y-0.5 active:cursor-grabbing select-none shadow-[0_1px_4px_rgba(0,0,0,0.05)] hover:shadow-md ${cardBg(deal.color, isWebsite)} ${draggingId === deal.id ? "opacity-30 scale-95" : ""}`}
                        >
                          {/* Row 1: Lead Name + Relative Time + Delete */}
                          <div className="flex items-start justify-between gap-1.5">
                            <input type="checkbox" checked={picked.has(deal.id)} onChange={() => togglePick(deal.id)} onClick={(e) => e.stopPropagation()}
                              aria-label={`Select ${deal.name}`} className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-emerald-600" />
                            <div className="min-w-0 flex-1">
                              <p className={`truncate text-[13px] font-bold leading-snug ${isColored ? "text-white" : "text-zinc-900 group-hover:text-emerald-700 transition-colors"}`}>
                                {deal.name}
                              </p>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span className={`text-[10.5px] font-medium ${isColored ? "text-white/80" : "text-zinc-400"}`}>
                                {formatRelativeTime(deal.createdAt)}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); requestDelete(deal.id); }}
                                className={`opacity-0 group-hover:opacity-100 rounded-lg p-1 transition-all shrink-0 cursor-pointer ${isColored ? "text-white/70 hover:text-white hover:bg-white/20" : "text-zinc-400 hover:text-rose-600 hover:bg-rose-50"}`}
                                title="Delete Lead"
                                aria-label="Delete Lead"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                  <path d="M3 6h18" />
                                  <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                                  <line x1="10" y1="11" x2="10" y2="17" />
                                  <line x1="14" y1="11" x2="14" y2="17" />
                                </svg>
                              </button>
                            </div>
                          </div>

                          {/* Row 2: Phone */}
                          {deal.phone && (
                            <div className={`mt-1 flex items-center gap-1 text-[11px] font-medium ${isColored ? "text-white/90" : "text-zinc-600"}`}>
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className={isColored ? "text-white/80" : "text-zinc-400 shrink-0"}>
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.38 2 2 0 0 1 3.6 1.2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 8.9a16 16 0 0 0 6.08 6.08l.96-.96a2 2 0 0 1 2.11-.45c.9.36 1.84.58 2.81.7A2 2 0 0 1 22 16.92z" strokeLinecap="round"/>
                              </svg>
                              <span className="truncate">{deal.phone}</span>
                            </div>
                          )}

                          {/* Row 3: Badges (Location, Channel, Service, Revenue) */}
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            {locText && (
                              <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-semibold border ${
                                isColored
                                  ? "bg-white text-zinc-900 border-white/60 shadow-2xs"
                                  : "bg-[#fef3c7] text-[#b45309] border-[#fde68a]"
                              }`}>
                                <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className={isColored ? "text-zinc-700" : "text-amber-600"}>
                                  <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/>
                                </svg>
                                {locText}
                              </span>
                            )}

                            <LeadPlatformBadge channel={deal.channel} platform={deal.platform} isColored={isColored} iconOnly />

                            {deal.adName && (
                              <span
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold border max-w-[160px] truncate ${
                                  isColored
                                    ? "bg-white/20 text-white border-white/30"
                                    : "bg-indigo-50 text-indigo-700 border-indigo-200/80"
                                }`}
                                title={`Ad Name: ${deal.adName}`}
                              >
                                {deal.adName}
                              </span>
                            )}

                            {displayServices.map((svc) => (
                              <span
                                key={svc}
                                className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold border ${
                                  isColored
                                    ? "bg-white text-[#0369a1] border-white/60 shadow-2xs"
                                    : "bg-[#ecfdf5] text-[#065f46] border-[#a7f3d0]"
                                }`}
                              >
                                {svc}
                              </span>
                            ))}

                            {deal.value > 0 && (
                              <span className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-bold border ${
                                isColored
                                  ? "bg-white text-emerald-900 border-white/60 shadow-2xs"
                                  : "bg-emerald-50 text-emerald-800 border-emerald-200"
                              }`}>
                                <span>₹</span>{deal.value.toLocaleString("en-IN")}
                              </span>
                            )}
                          </div>

                          {/* Row 4: Action Footer (Bell, Note, Move next / Won) */}
                          <div className={`mt-2.5 flex items-center justify-between gap-1 pt-2 border-t ${
                            isColored ? "border-white/20" : "border-zinc-100"
                          }`}>
                            {/* Left: Reminder & Note buttons */}
                            <div className="flex items-center gap-1">
                              {/* Reminder Bell button */}
                              <button
                                onClick={(e) => { e.stopPropagation(); setReminderLead(deal); }}
                                className={`relative flex h-6.5 w-6.5 items-center justify-center rounded-lg border transition-all ${
                                  isColored
                                    ? "bg-white/20 text-white border-white/30 hover:bg-white/30"
                                    : remStatus.state === "overdue"
                                    ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100"
                                    : remStatus.state === "duesoon" || remStatus.state === "today"
                                    ? "bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100"
                                    : remStatus.state === "future"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100"
                                    : "bg-white text-zinc-400 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-600"
                                }`}
                                title={deal.reminderAt ? `Reminder: ${remStatus.label}` : "Set reminder"}
                              >
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                                </svg>
                                {remStatus.state !== "none" && (
                                  <span className="absolute -top-0.5 -right-0.5 flex h-1.5 w-1.5 rounded-full bg-red-500 ring-1.5 ring-white" />
                                )}
                              </button>

                              {/* Note Pencil button matching Forex CRM */}
                              <button
                                onClick={(e) => { e.stopPropagation(); setViewingNoteLead(deal); }}
                                className={`relative flex h-6.5 w-6.5 items-center justify-center rounded-lg border transition-all ${
                                  noteStatus.hasAnyNote
                                    ? "bg-[#fbbf24] text-zinc-900 border-[#f59e0b] shadow-2xs font-bold"
                                    : isColored
                                    ? "bg-white/20 text-white border-white/30 hover:bg-white/30"
                                    : "bg-white text-zinc-400 border-zinc-200 hover:bg-zinc-50 hover:text-zinc-600"
                                }`}
                                title={noteStatus.hasAnyNote ? "View Note" : "Add note"}
                              >
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                  <path d="M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/><path d="M17.5 2.5a2.121 2.121 0 0 1 3 3L12 14l-4 1 1-4 7.5-7.5z"/>
                                </svg>
                                {noteStatus.hasAnyNote && (
                                  <span className="absolute -top-0.5 -right-0.5 flex h-1.5 w-1.5 rounded-full bg-[#ea580c] ring-1.5 ring-white" />
                                )}
                              </button>
                            </div>

                            {/* Right: Move next button / Status */}
                            {(() => {
                              const nextStage =
                                stage === "Visa Process" || stage === "2027"
                                  ? undefined
                                  : (STAGES[STAGES.indexOf(stage) + 1] as Stage | undefined);
                              if (nextStage && nextStage !== "Trash" && nextStage !== "2027") {
                                return (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleStageChange(deal.id, nextStage); }}
                                    className="flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white shadow-2xs transition-all active:scale-95 whitespace-nowrap"
                                    title={`Move to ${STAGE_LABELS[nextStage] || nextStage}`}
                                  >
                                    <span>Move next</span>
                                    <span className="font-bold">➔</span>
                                  </button>
                                );
                              }
                              if (normalizeStage(stage) === "Visa Process") {
                                return (
                                  <span className="flex items-center gap-1 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] px-2.5 py-0.5 text-[11px] font-bold text-[#059669] whitespace-nowrap">
                                    <span>✓</span>
                                    <span>Won</span>
                                  </span>
                                );
                              }
                              if (stage === "2027") {
                                return (
                                  <span className="flex items-center gap-1 rounded-lg bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 whitespace-nowrap">
                                    2027 Intake
                                  </span>
                                );
                              }
                              if (stage === "Trash") {
                                return (
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleStageChange(deal.id, "Initial Contact"); }}
                                    className="flex items-center gap-1 rounded-lg bg-rose-50 border border-rose-200 hover:bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700 shadow-2xs transition-all active:scale-95 whitespace-nowrap"
                                    title="Restore to Initial Contact"
                                  >
                                    <span>Restore ↺</span>
                                  </button>
                                );
                              }
                              return (
                                <span className="flex items-center gap-1 rounded-lg bg-zinc-100 border border-zinc-200 px-2.5 py-0.5 text-[11px] font-bold text-zinc-600 whitespace-nowrap">
                                  Final
                                </span>
                              );
                            })()}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Lead button pinned at column bottom */}
                {!loading && stage !== "Trash" && (
                  <button
                    onClick={() => setModalStage(stage)}
                    className="mt-2 shrink-0 flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-white/70 py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-800 hover:bg-white hover:border-zinc-400 shadow-2xs transition-all cursor-pointer"
                  >
                    <span className="text-sm font-bold leading-none">+</span>
                    <span>Add Lead</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {draggingId && (
          <DragStageBar
            visible={true}
            currentStage={leads.find((l) => l.id === draggingId)?.stage}
            onDropStage={(stage) => {
              const id = draggingId;
              setDraggingId(null);
              setDragOverStage(null);
              if (id) handleStageChange(id, stage);
            }}
          />
        )}
      </div>
      ) : (
        /* ── Table / List view ─────────────────────────────────────────────────── */
        <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/80 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  <th className="px-5 py-3.5">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" aria-label="Select all shown leads" className="h-4 w-4 cursor-pointer accent-emerald-600"
                        checked={filteredLeads.length > 0 && filteredLeads.every((l) => picked.has(l.id))}
                        onChange={(e) => setPicked(new Set(e.target.checked ? filteredLeads.map((l) => l.id) : []))} />
                      <span>Lead Name</span>
                    </label>
                  </th>
                  <th className="px-5 py-3.5">Services</th>
                  <th className="px-5 py-3.5">Stage</th>
                  <th className="px-5 py-3.5 text-center">Platform / Channel</th>
                  <th className="px-5 py-3.5">Notes &amp; Reminder</th>
                  <th
                    className="px-5 py-3.5 cursor-pointer select-none hover:text-zinc-700 transition-colors"
                    onClick={() => setSortOrder((p) => (p === "desc" ? "asc" : "desc"))}
                    title={`Sort by Created Date (${sortOrder === "desc" ? "showing newest first" : "showing oldest first"})`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Created</span>
                      <span className={`transition-transform text-xs font-bold ${sortOrder === "desc" ? "text-emerald-600" : "text-amber-600"}`}>
                        {sortOrder === "desc" ? "↓" : "↑"}
                      </span>
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-16 text-center text-sm text-zinc-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent" />
                        <span className="text-xs font-semibold text-zinc-500">Loading enquiries...</span>
                      </div>
                    </td>
                  </tr>
                ) : filteredLeads.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-16 text-center text-sm text-zinc-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="h-10 w-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-400">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35" strokeLinecap="round"/></svg>
                        </div>
                        <p className="font-semibold text-zinc-600">No enquiries found</p>
                        <p className="text-xs text-zinc-400">Try changing your search terms or filters</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((deal) => {
                    const isColored = isColoredCard(deal.color);
                    const isWebsite = isWebsiteLead(deal);
                    const noteStatus = getNoteStatus(deal.notes, deal.formNotes);
                    const remStatus = getReminderStatus(deal.reminderAt);
                    const locText = deal.city?.trim() || deal.state?.trim() || "";

                    const rawList = deal.preferredCountry ? [deal.preferredCountry] : deal.services && deal.services.length > 0 ? deal.services : deal.serviceType ? [deal.serviceType] : [];
                    const filtered = rawList.filter((s) => Boolean(s) && s !== "Tours & Packages" && s.trim().toLowerCase() !== "others");
                    const displayServices = filtered.length > 0 ? filtered : rawList.includes("Tours & Packages") ? ["Domestic Tours"] : [];

                    return (
                      <tr
                        key={deal.id}
                        onClick={() => setEditingLead(deal)}
                        className={`transition-colors cursor-pointer group ${tableRowBg(deal.color, isWebsite)}`}
                      >
                        {/* Lead Name with avatar and contact number right below name */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <input type="checkbox" checked={picked.has(deal.id)} onChange={() => togglePick(deal.id)} onClick={(e) => e.stopPropagation()}
                              aria-label={`Select ${deal.name}`} className="h-4 w-4 shrink-0 cursor-pointer accent-emerald-600" />
                            <div className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 shadow-2xs ${
                              isColored
                                ? "bg-white text-zinc-900"
                                : `bg-gradient-to-br ${grad(deal.name)} text-white`
                            }`}>
                              {initials(deal.name)}
                            </div>
                            <div className="min-w-0">
                              <p className={`font-extrabold leading-tight text-sm ${isColored ? "text-white" : "text-zinc-900 group-hover:text-emerald-700 transition-colors"}`}>
                                {deal.name}
                              </p>
                              <div className="flex items-center gap-2 mt-0.5">
                                {deal.phone && (
                                  <span className={`text-xs font-medium tracking-tight ${isColored ? "text-white/80" : "text-zinc-500"}`}>
                                    {deal.phone}
                                  </span>
                                )}
                                {locText && (
                                  <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.2 text-[10px] font-bold border ${
                                    isColored
                                      ? "bg-white text-zinc-900 border-white/60"
                                      : "bg-amber-50 text-amber-800 border-amber-200/80"
                                  }`}>
                                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z"/><circle cx="12" cy="10" r="3"/></svg>
                                    {locText}
                                  </span>
                                )}
                                {deal.adName && (
                                  <span
                                    className={`inline-flex items-center rounded-md px-1.5 py-0.2 text-[10px] font-bold border max-w-[180px] truncate ${
                                      isColored
                                        ? "bg-white/20 text-white border-white/30"
                                        : "bg-indigo-50 text-indigo-700 border-indigo-200/80"
                                    }`}
                                    title={`Ad Name: ${deal.adName}`}
                                  >
                                    Ad: {deal.adName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Services */}
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap gap-1 max-w-[220px]">
                            {displayServices.length === 0 ? (
                              <span className={isColored ? "text-white/40 text-xs" : "text-zinc-300 text-xs"}>—</span>
                            ) : (
                              displayServices.map((svc) => (
                                <span
                                  key={svc}
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-bold border shadow-2xs ${
                                    isColored
                                      ? "bg-white text-emerald-900 border-white/60"
                                      : "bg-emerald-50 text-emerald-800 border-emerald-200/80"
                                  }`}
                                >
                                  {svc}
                                </span>
                              ))
                            )}
                          </div>
                        </td>

                        {/* Stage Dropdown to move to other stages */}
                        <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <div className="relative inline-flex items-center">
                            <select
                              value={normalizeStage(deal.stage)}
                              onChange={(e) => handleDirectStageChange(deal.id, e.target.value as Stage)}
                              className={`appearance-none rounded-xl pl-3 pr-7 py-1.5 text-xs font-bold transition-all cursor-pointer shadow-2xs border focus:outline-none focus:ring-2 focus:ring-emerald-200 ${
                                isColored
                                  ? "bg-white/20 text-white border-white/40"
                                  : (stageMeta[normalizeStage(deal.stage)] ?? stageMeta["Initial Contact"]).badge
                              } hover:opacity-90`}
                            >
                              {STAGES.map((s) => (
                                <option key={s} value={s} className="bg-white text-zinc-900 font-semibold py-1">
                                  {s}
                                </option>
                              ))}
                            </select>
                            <div className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 opacity-60 text-current">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            </div>
                          </div>
                        </td>

                        {/* Channel */}
                        <td className="px-5 py-3.5 text-center">
                          <div className="flex items-center justify-center">
                            <LeadPlatformBadge channel={deal.channel} platform={deal.platform} isColored={isColored} />
                          </div>
                        </td>

                        {/* Notes & Reminder indicators */}
                        <td className="px-5 py-3.5" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setViewingNoteLead(deal)}
                              className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-bold transition-all border shadow-2xs ${
                                noteStatus.hasAnyNote
                                  ? "bg-[#fef9c3] text-[#78350f] border-[#fde047] hover:bg-[#fef08a]"
                                  : isColored
                                  ? "bg-white/20 text-white border-white/30 hover:bg-white/30"
                                  : "bg-white text-zinc-500 border-zinc-200/90 hover:bg-zinc-50 hover:text-zinc-700"
                              }`}
                              title={noteStatus.hasAnyNote ? "View Note" : "Add note"}
                            >
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-5"/><path d="M17.5 2.5a2.121 2.121 0 0 1 3 3L12 14l-4 1 1-4 7.5-7.5z"/></svg>
                              <span>Note</span>
                            </button>

                            <button
                              onClick={() => setReminderLead(deal)}
                              className={`relative flex h-7 w-7 items-center justify-center rounded-lg border transition-all ${
                                isColored
                                  ? "bg-white/20 text-white border-white/30"
                                  : remStatus.state === "overdue"
                                  ? "bg-red-50 text-red-600 border-red-200 hover:bg-red-100 shadow-2xs"
                                  : remStatus.state === "duesoon"
                                  ? "bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100 shadow-2xs"
                                  : remStatus.state === "today"
                                  ? "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100"
                                  : remStatus.state === "future"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100 shadow-2xs"
                                  : "bg-zinc-50 text-zinc-400 border-zinc-200/60 hover:text-zinc-700 hover:bg-zinc-100"
                              }`}
                              title={deal.reminderAt ? `Reminder: ${remStatus.label}` : "Set reminder"}
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                              </svg>
                              {remStatus.state !== "none" && (
                                <span className="absolute -top-1 -right-1 flex h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />
                              )}
                            </button>
                          </div>
                        </td>

                        {/* Created Date */}
                        <td className={`px-5 py-3.5 text-xs whitespace-nowrap ${isColored ? "text-white/80" : "text-zinc-400"}`}>
                          {formatRelativeTime(deal.createdAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>

            {filteredLeads.length > 0 && (
              <div className="border-t border-zinc-100 bg-zinc-50/50 px-5 py-3 flex items-center justify-between text-xs text-zinc-500 font-medium">
                <span>Showing <strong>{filteredLeads.length}</strong> of <strong>{leads.length}</strong> enquiries</span>
                <span>Confirmed: <strong>{confirmedCount}</strong></span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Reminder Notification Popups ────────────────────────────────────── */}
      <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
        {reminderAlerts.map((alert) => (
          <div
            key={alert.leadId}
            className="pointer-events-auto w-96 rounded-2xl bg-white shadow-2xl border border-zinc-200/80 overflow-hidden animate-slideInRight"
            style={{ boxShadow: "0 20px 60px -10px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.04)" }}
          >
            <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-emerald-400" />
            <div className="p-4">
              <div className="flex items-start gap-3">
                <div className="flex-none flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-md shadow-emerald-600/30">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" strokeLinecap="round"/>
                    <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round"/>
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-black text-emerald-700 uppercase tracking-wider flex items-center gap-1">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                    Reminder Alert
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-zinc-900 truncate">{alert.leadName}</p>
                  {alert.note && (
                    <p className="mt-0.5 text-xs text-zinc-500 line-clamp-2">{alert.note}</p>
                  )}
                  <p className="mt-1 text-[10px] font-semibold text-zinc-400">
                    {alert.firedAt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
                  </p>
                </div>
                <button
                  onClick={() => dismissReminder(alert.leadId)}
                  className="flex-none rounded-lg p-1 text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round"/>
                  </svg>
                </button>
              </div>
              <div className="mt-3 flex items-center justify-between gap-1.5 flex-wrap pt-2 border-t border-zinc-100">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-bold text-zinc-400">Snooze:</span>
                  <button
                    onClick={() => snoozeReminder(alert.leadId, 15)}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 transition-colors"
                    title="Snooze for 15 minutes"
                  >
                    15m
                  </button>
                  <button
                    onClick={() => snoozeReminder(alert.leadId, 60)}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 transition-colors"
                    title="Snooze for 1 hour"
                  >
                    1h
                  </button>
                  <button
                    onClick={() => snoozeReminder(alert.leadId, "tomorrow")}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-bold text-zinc-700 hover:bg-zinc-100 transition-colors"
                    title="Snooze until tomorrow 9:00 AM"
                  >
                    Tomorrow
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      dismissReminder(alert.leadId);
                      const lead = leads.find((l) => l.id === alert.leadId);
                      if (lead) setEditingLead(lead);
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700 shadow-2xs transition-colors"
                  >
                    Open Lead
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Modals ──────────────────────────────────────────────────────────── */}
      {reminderLead && (
        <SetReminderModal
          leadId={reminderLead.id}
          leadName={reminderLead.name}
          initialReminderAt={reminderLead.reminderAt}
          initialNote={reminderLead.notes}
          onClose={() => setReminderLead(null)}
          onSaved={(reminderAt, note) => {
            setLeads((prev) => prev.map((l) => (l.id === reminderLead.id ? { ...l, notes: note, reminderAt } : l)));
            firedReminderIds.current.delete(reminderLead.id);
          }}
          onCleared={() => {
            setLeads((prev) => prev.map((l) => (l.id === reminderLead.id ? { ...l, reminderAt: undefined } : l)));
            firedReminderIds.current.delete(reminderLead.id);
          }}
        />
      )}

      {modalStage && (
        <AddDealModal stage={modalStage} onClose={() => setModalStage(null)} onSubmit={handleAddDeal} />
      )}

      {pendingStage && (() => {
        const targetLead = leads.find((l) => l.id === pendingStage.id);
        if (!targetLead) return null;
        return (
          <ConfirmStageModal
            lead={targetLead}
            from={pendingStage.from}
            to={pendingStage.to}
            loading={confirmLoading}
            onDocUploaded={(docPatch) => patchLead(targetLead.id, docPatch)}
            onConfirm={confirmStageChange}
            onCancel={() => setPendingStage(null)}
          />
        );
      })()}

      {errorMsg && <ErrorModal message={errorMsg} onClose={() => setErrorMsg(null)} />}

      {viewingNoteLead && (
        <ViewNoteModal
          lead={viewingNoteLead}
          onClose={() => setViewingNoteLead(null)}
          onSaveNote={handleSaveNote}
        />
      )}

      {editingLead && (
        <LeadDrawer
          lead={editingLead}
          onClose={() => setEditingLead(null)}
          onSubmit={(data) => handleUpdateDeal(editingLead.id, data)}
          onDelete={() => requestDelete(editingLead.id)}
          onDocumentsChange={(docs: LeadDocument[]) => patchLead(editingLead.id, { documents: docs })}
          onProposalDocChange={(doc) => patchLead(editingLead.id, { proposalDoc: doc })}
          onRegistrationDocChange={(doc) => patchLead(editingLead.id, { registrationDoc: doc })}
          onAdmissionLetterChange={(letter) => patchLead(editingLead.id, { admissionLetter: letter })}
          onInvoicesChange={(invoices) => patchLead(editingLead.id, { invoices })}
          onOtcInvoicesChange={(otcInvoices) => patchLead(editingLead.id, { otcInvoices })}
          onInvitationLetterChange={(letter) => patchLead(editingLead.id, { invitationLetter: letter })}
          onThirdPaymentInvoicesChange={(thirdPaymentInvoices) => patchLead(editingLead.id, { thirdPaymentInvoices })}
          onVisaDocumentsChange={(visaDocuments) => patchLead(editingLead.id, { visaDocuments })}
        />
      )}

      <BulkActionBar
        selected={filteredLeads.filter((l) => picked.has(l.id))}
        shown={filteredLeads.length}
        onSelectAll={() => setPicked(new Set(filteredLeads.map((l) => l.id)))}
        onClear={() => setPicked(new Set())}
        onUpdated={(lead) => setLeads((p) => (myId && lead.ownerId !== myId
          ? p.filter((l) => l.id !== lead.id) // handed to someone else, so it leaves this user's list
          : p.map((l) => (l.id === lead.id ? { ...l, ...lead } : l))))}
      />

      {/* ── Custom UI Confirmation Modal for Move to Trash ─────────────────── */}
      <ConfirmModal
        isOpen={Boolean(leadToDelete)}
        onClose={() => setLeadToDelete(null)}
        onConfirm={handleConfirmDelete}
        title={leadToDelete?.stage === "Trash" ? "Permanently Delete Lead?" : "Move Lead to Trash?"}
        description={
          leadToDelete?.stage === "Trash"
            ? "Are you sure you want to permanently delete this lead? This cannot be undone."
            : "Are you sure you want to move this lead to trash? You can review or restore it anytime from the Trash column."
        }
        leadName={leadToDelete?.name}
        confirmLabel={leadToDelete?.stage === "Trash" ? "Delete Permanently" : "Move to Trash"}
        cancelLabel="Cancel"
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}

export default function LeadsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-zinc-400">Loading leads...</div>}>
      <LeadsPageContent />
    </Suspense>
  );
}

// ── Error Modal ────────────────────────────────────────────────────────────────
function ErrorModal({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-200" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 pt-5 pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 mb-3">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-red-600">
              <circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01" strokeLinecap="round"/>
            </svg>
          </div>
          <h3 className="text-sm font-bold text-zinc-900 mb-1">Action blocked</h3>
          <p className="text-sm text-zinc-500">{message}</p>
        </div>
        <div className="px-5 pb-5">
          <button onClick={onClose} className="w-full rounded-xl bg-zinc-900 py-2.5 text-sm font-semibold text-white hover:bg-zinc-700 transition-colors">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Add Deal Modal ─────────────────────────────────────────────────────────────
function AddDealModal({
  stage, onClose, onSubmit,
}: {
  stage: Stage; onClose: () => void;
  onSubmit: (deal: {
    name: string; channel: Channel; stage: Stage; phone: string; services?: string[]; notes?: string; value?: number; city?: string; state?: string;
  }) => Promise<{ error?: string }>;
}) {
  useBodyScrollLock();
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<Channel>(CHANNELS[0]);
  const [phone, setPhone] = useState("");
  const [stageVal, setStageVal] = useState<Stage>(stage);
  const [value, setValue] = useState<number | "">(
    normalizeStage(stage) === "Registration" ? DEFAULT_REGISTRATION_SALE : ""
  );
  const [selectedServices, setSelectedServices] = useState<string[]>(["Domestic Tours"]);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const toggleService = (svc: string) => {
    setSelectedServices((prev) =>
      prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc]
    );
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    if (isPaymentSaleStage(stageVal) && (value === "" || Number(value) < 0)) {
      setError(`Please enter the sale amount for ${stageVal}.`);
      return;
    }
    setLoading(true);
    const resolvedVal =
      typeof value === "number" && value >= 0
        ? value
        : normalizeStage(stageVal) === "Registration"
        ? DEFAULT_REGISTRATION_SALE
        : 0;
    const result = await onSubmit({
      name,
      channel,
      stage: stageVal,
      phone: cleanPhone,
      services: selectedServices,
      notes,
      value: resolvedVal,
    });
    setLoading(false);
    if (result.error) setError(result.error);
  }

  const inputCls = "mt-1 w-full rounded-xl border border-zinc-200 bg-zinc-50/80 px-3.5 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-100 transition-all";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl ring-1 ring-zinc-200/80 flex flex-col overflow-hidden animate-fadeIn" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 shrink-0">
          <div>
            <h2 className="text-base font-bold text-zinc-900">New lead</h2>
            <p className="text-xs text-zinc-400 mt-0.5">Add a lead to your pipeline</p>
          </div>
          <button onClick={onClose} className="rounded-xl p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M6 18L18 6" strokeLinecap="round"/></svg>
          </button>
        </div>

        {error && <div className="mx-6 mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 shrink-0">{error}</div>}

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-3 flex-1">
          {/* Row 1: Name & Phone Number side by side */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide">FULL NAME *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide">PHONE NUMBER *</label>
              <input
                type="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="e.g. 9876543210"
                className={inputCls}
              />
            </div>
          </div>

          {/* Target Country Selection (Pill Checkboxes with Checkmark) */}
          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide mb-1.5">TARGET COUNTRY (SELECT ALL THAT APPLY)</label>
            <div className="flex flex-wrap gap-2">
              {COUNTRY_OPTIONS.map((country) => {
                const isSelected = selectedServices.includes(country);
                return (
                  <label
                    key={country}
                    className={`flex items-center gap-2 cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all ${
                      isSelected
                        ? "bg-emerald-50/70 border-emerald-500 text-emerald-800 shadow-2xs"
                        : "bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleService(country)}
                      className="h-3.5 w-3.5 rounded text-blue-600 focus:ring-blue-500 border-zinc-300 cursor-pointer accent-blue-600"
                    />
                    <span>{country}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide">CHANNEL</label>
              <select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className={inputCls}>
                {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide">STAGE</label>
              <select
                value={stageVal}
                onChange={(e) => {
                  const next = e.target.value as Stage;
                  setStageVal(next);
                  if (normalizeStage(next) === "Registration" && (value === "" || value === 0)) {
                    setValue(DEFAULT_REGISTRATION_SALE);
                  } else if (isPaymentSaleStage(next) && value === DEFAULT_REGISTRATION_SALE) {
                    setValue("");
                  }
                }}
                className={inputCls}
              >
                {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {stageRequiresSaleInput(stageVal) && (
            <div>
              <label className="block text-xs font-semibold text-emerald-700 uppercase tracking-wide">
                {isPaymentSaleStage(stageVal) ? "SALE AMOUNT (₹) *" : "DEAL REVENUE (₹)"}
              </label>
              <div className="relative flex items-center">
                <span className="absolute left-3 text-xs font-bold text-zinc-400 select-none">₹</span>
                <input
                  type="number"
                  min="0"
                  required={isPaymentSaleStage(stageVal)}
                  value={value}
                  onChange={(e) => setValue(e.target.value === "" ? "" : Number(e.target.value))}
                  placeholder={isPaymentSaleStage(stageVal) ? "Enter sale amount" : "e.g. 50000"}
                  className={`${inputCls} pl-6 font-bold text-zinc-900`}
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wide">NOTES</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional notes..." className={`${inputCls} resize-none`} />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-zinc-100 shrink-0">
            <button type="button" onClick={onClose} className="rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 px-4 py-2 text-xs font-semibold text-zinc-600 transition-colors shadow-2xs">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-bold text-white transition-colors shadow-sm shadow-emerald-600/20 active:scale-[0.98]">
              {loading ? "Adding…" : "Add lead"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
