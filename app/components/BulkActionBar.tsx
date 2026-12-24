"use client";

import { useEffect, useState } from "react";
import ConfirmModal from "@/app/components/ConfirmModal";
import { planBulk, type BulkAction } from "@/lib/bulk";
import { EMAIL_STAGES, STAGES, getStageTransitionSteps, type Stage } from "@/lib/constants";

type BulkLead = {
  id: string; name: string; stage: string; ownerId?: string; email?: string; channel?: string; platform?: string;
  admissionLetter?: { url?: string } | null; invitationLetter?: { url?: string } | null;
  secondPayment?: number; otcAmount?: number; thirdPaymentAmount?: number;
};

const needsDetails = (lead: BulkLead, to: string) => getStageTransitionSteps(lead, lead.stage, to).length > 0;
const plural = (n: number) => `${n} lead${n === 1 ? "" : "s"}`;
const selectCls = "rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-bold text-zinc-800 cursor-pointer";

/** Floating bar shown while leads are ticked: assign them to a user or move them to a stage. */
export default function BulkActionBar({ selected, shown, onSelectAll, onClear, onUpdated }: {
  selected: BulkLead[]; shown: number; onSelectAll: () => void; onClear: () => void;
  onUpdated: (lead: { id: string; ownerId: string; stage: Stage }) => void;
}) {
  const [agents, setAgents] = useState<{ id: string; name: string }[]>([]);
  const [action, setAction] = useState<BulkAction | null>(null);
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");

  const active = selected.length > 0;
  useEffect(() => {
    if (!active) return;
    fetch("/api/agents").then((r) => r.json()).then((d) => setAgents(d.agents ?? [])).catch(() => {});
  }, [active]);

  if (!active && !message) return null;

  const plan = action ? planBulk(selected, action, needsDetails) : null;
  const emails = plan && action && "stage" in action && EMAIL_STAGES.has(action.stage) ? plan.todo.filter((l) => l.email).length : 0;
  const what = !action ? "" : "stage" in action ? `Move to ${action.stage}` : `Assign to ${action.assignAgent}`;
  const description = plan
    ? [
        `${plural(plan.todo.length)} will be changed.`,
        action && "assignAgent" in action && plan.todo.length ? "Reassigned leads go back to Initial Contact." : "",
        emails ? `${emails} of them will get an email.` : "",
        plan.same ? `${plan.same} already there.` : "",
        plan.blocked.length ? `${plan.blocked.length} ${plan.blocked.length === 1 ? "needs" : "need"} a sale amount or document: move ${plan.blocked.length === 1 ? "it" : "those"} one at a time.` : "",
      ].filter(Boolean).join(" ")
    : "";

  async function run() {
    if (!action || !plan) return;
    setRunning(true);
    let done = 0;
    const failed: string[] = [];
    // One at a time through the normal update route, so emails, website sync and history behave as for a single lead.
    for (const lead of plan.todo) {
      try {
        const res = await fetch(`/api/leads/${lead.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        onUpdated(data.lead);
        done++;
      } catch {
        failed.push(lead.name);
      }
    }
    setRunning(false);
    setAction(null);
    setMessage(failed.length ? `${done} updated. Failed: ${failed.join(", ")}` : `${plural(done)} updated.`);
    if (!failed.length) onClear();
  }

  return (
    <>
      <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-white/95 px-4 py-3 shadow-2xl max-w-[95vw]">
        {message && <span role="status" className="text-xs font-semibold text-zinc-700">{message}</span>}
        {active ? (
          <>
            <span className="text-xs font-extrabold text-zinc-900">{selected.length} selected</span>
            {selected.length < shown && <button type="button" onClick={onSelectAll} className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer">Select all {shown}</button>}
            <select aria-label="Assign selected leads to" className={selectCls} value="" onChange={(e) => {
              const agent = agents.find((a) => a.id === e.target.value);
              if (agent) { setMessage(""); setAction({ ownerId: agent.id, assignAgent: agent.name }); }
            }}>
              <option value="">Assign to…</option>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select aria-label="Move selected leads to stage" className={selectCls} value="" onChange={(e) => { if (e.target.value) { setMessage(""); setAction({ stage: e.target.value }); } }}>
              <option value="">Move to…</option>
              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </>
        ) : null}
        <button type="button" onClick={() => { setMessage(""); onClear(); }} className="rounded-lg px-2 py-1 text-xs font-bold text-zinc-500 hover:text-zinc-900 cursor-pointer">
          {active ? "Clear" : "Close"}
        </button>
      </div>

      <ConfirmModal
        isOpen={!!action}
        onClose={() => { if (!running) setAction(null); }}
        onConfirm={plan?.todo.length ? run : () => setAction(null)}
        title={`${what}?`}
        description={description}
        confirmLabel={plan?.todo.length ? what : "OK"}
        variant={action && "stage" in action && action.stage === "Trash" ? "danger" : "primary"}
        isLoading={running}
      />
    </>
  );
}
