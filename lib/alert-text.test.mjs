// Run: node --test lib/alert-text.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildAlerts } from "./alert-text.ts";

test("a single reassignment names the person who did it and opens the lead", () => {
  const [a] = buildAlerts([{ id: "1", name: "Riya", ownerId: "u1", byName: "Asha", fromName: "Vik" }]);
  assert.deepEqual([a.title, a.body, a.leadId, a.reassigned], ["Lead assigned to you", "Riya · by Asha", "1", true]);
  assert.ok(a.lines.includes("- Riya (previously with Vik)"));
});

test("leads saved together are grouped per recipient, new and reassigned apart", () => {
  const out = buildAlerts([
    { id: "1", name: "A", ownerId: "u1", channel: "Ads" }, { id: "2", name: "B", ownerId: "u1" },
    { id: "3", name: "C", ownerId: "u2" }, { id: "4", name: "D", ownerId: "u1", byName: "Admin", fromName: "x" },
  ]);
  assert.deepEqual(out.map((a) => [a.ownerId, a.title, a.leadId]), [["u1", "2 new leads", undefined], ["u2", "New lead", "3"], ["u1", "Lead assigned to you", "4"]]);
});
