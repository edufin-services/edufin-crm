// Works out what a bulk "assign" or "move" actually has to change. No imports, so node can test it directly.
export type BulkAction = { ownerId: string; assignAgent: string } | { stage: string };

export function planBulk<T extends { ownerId?: string; stage: string }>(
  leads: T[], action: BulkAction, needsDetails: (lead: T, toStage: string) => boolean,
) {
  const todo: T[] = [], blocked: T[] = [];
  for (const lead of leads) {
    if ("stage" in action) {
      if (lead.stage !== action.stage) (needsDetails(lead, action.stage) ? blocked : todo).push(lead);
    } else if (lead.ownerId !== action.ownerId) todo.push(lead);
  }
  // blocked: the move needs a sale amount or document for that lead; same: nothing to change
  return { todo, blocked, same: leads.length - todo.length - blocked.length };
}
