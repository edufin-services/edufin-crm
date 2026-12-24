// Run: node --test lib/bulk.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { planBulk } from "./bulk.ts";

const leads = [{ id: "1", ownerId: "a", stage: "Connected" }, { id: "2", ownerId: "b", stage: "Interested" }, { id: "3", ownerId: "b", stage: "OTC" }];

test("assigning skips leads the user already has", () => {
  const r = planBulk(leads, { ownerId: "b", assignAgent: "B" }, () => true);
  assert.deepEqual(r.todo.map((l) => l.id), ["1"]);
  assert.equal(r.same, 2);
});

test("moving skips leads already there and holds back ones needing details", () => {
  const r = planBulk(leads, { stage: "Interested" }, (l) => l.stage === "OTC");
  assert.deepEqual(r.todo.map((l) => l.id), ["1"]);
  assert.deepEqual(r.blocked.map((l) => l.id), ["3"]);
  assert.equal(r.same, 1);
});
