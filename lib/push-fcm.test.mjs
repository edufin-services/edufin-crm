// Run: node --test lib/push-fcm.test.mjs
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { jwtVerify } from "jose";
import { parseServiceAccount, sendPush } from "./push-fcm.ts";

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const account = { project_id: "p1", client_email: "a@p1.test", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };

test("reads the key as JSON or base64, and ignores a missing one", () => {
  const json = JSON.stringify(account);
  assert.equal(parseServiceAccount(json).project_id, "p1");
  assert.equal(parseServiceAccount(Buffer.from(json).toString("base64")).project_id, "p1");
  assert.equal(parseServiceAccount(undefined), null);
});

test("signs in, sends to every phone, and reports dead tokens", async () => {
  const sent = [];
  const fakeFetch = async (url, init) => {
    if (url.includes("oauth2")) {
      const { payload } = await jwtVerify(init.body.get("assertion"), publicKey, { audience: url });
      assert.equal(payload.iss, account.client_email);
      return Response.json({ access_token: "T", expires_in: 3600 });
    }
    assert.equal(init.headers.Authorization, "Bearer T");
    const { message } = JSON.parse(init.body);
    sent.push(message);
    return new Response("{}", { status: message.token === "gone" ? 404 : 200 });
  };
  const dead = await sendPush(account, ["ok", "gone"], { title: "New lead", message: "Asha · Meta Ads", leadId: "L1" }, fakeFetch);
  assert.deepEqual(dead, ["gone"]);
  assert.equal(sent.length, 2);
  assert.equal(sent[0].data.message, "Asha · Meta Ads");
  assert.deepEqual(JSON.parse(sent[0].data.body), { leadId: "L1" });
});
