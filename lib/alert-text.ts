// Wording for new-lead and reassignment alerts (email and phone). No imports, so node can test it directly.
export type AlertItem = { id: string; name: string; ownerId: string; channel?: string; byName?: string; fromName?: string };

/** One message per recipient and per person who reassigned. byName marks a reassignment; without it the lead is new. */
export function buildAlerts(items: AlertItem[]) {
  const groups: Record<string, AlertItem[]> = {};
  for (const i of items) (groups[JSON.stringify([i.ownerId, i.byName ?? ""])] ??= []).push(i);
  return Object.values(groups).map((g) => {
    const [first] = g;
    const many = g.length > 1;
    const by = first.byName;
    const names = g.map((i) => i.name).join(", ");
    const title = by ? (many ? `${g.length} leads assigned to you` : "Lead assigned to you") : many ? `${g.length} new leads` : "New lead";
    const intro = by ? `${by} assigned you ${many ? `${g.length} leads` : "a lead"}.` : many ? `${g.length} new leads came in for you.` : "A new lead came in for you.";
    return {
      ownerId: first.ownerId,
      reassigned: !!by,
      leadId: many ? undefined : first.id,
      title,
      body: [names.length > 120 ? `${names.slice(0, 117)}...` : names, by ? `by ${by}` : !many && first.channel].filter(Boolean).join(" · "),
      subject: many ? title : `${title}: ${first.name}`,
      lines: [intro, "", ...g.map((i) => (by ? `- ${i.name} (previously with ${i.fromName})` : `- ${[i.name, i.channel].filter(Boolean).join(" · ")}`))],
    };
  });
}
