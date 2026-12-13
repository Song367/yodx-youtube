// SPDX-License-Identifier: Apache-2.0
import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { build, check, fingerprint, source } from "./build.mjs";

const keys = generateKeyPairSync("ed25519");
const pin = fingerprint(keys.publicKey);
const archive = build(source, keys.privateKey);
const signed = JSON.parse(archive);

test("package matches the checked-in YouTube manifest and public key", () => {
  assert.equal(check(archive, pin), source.version);
  assert.deepEqual(
    JSON.parse(Buffer.from(signed.payload, "base64url")),
    source,
  );
  assert.deepEqual(Object.keys(signed).sort(), [
    "payload",
    "publicKey",
    "signature",
  ]);
  assert.equal(build(source, keys.privateKey), archive);
  assert.match(pin, /^[a-f0-9]{64}$/);
});
test("rejects another publisher", () => {
  assert.throws(() =>
    check(archive, fingerprint(generateKeyPairSync("ed25519").publicKey)),
  );
});
test("rejects tampering, trailing data, mismatched version and oversized input", () => {
  for (const field of ["signature", "payload", "publicKey"]) {
    const next = { ...signed, [field]: signed[field].slice(0, -2) + "!!" };
    assert.throws(() => check(JSON.stringify(next), pin));
  }
  const altered = {
    ...signed,
    signature: Buffer.alloc(64).toString("base64url"),
  };
  assert.throws(() => check(JSON.stringify(altered), pin));
  assert.throws(() => check(JSON.stringify({ ...signed, code: "extra" }), pin));
  assert.throws(() => check(archive, pin, { ...source, version: "2.0.0" }));
  assert.throws(() => check(archive + " ".repeat(24576), pin));
});
test("rejects unexpected permissions, domains, publisher, identifiers and scripts", () => {
  for (const diff of [
    { capabilities: [...source.capabilities, "write"] },
    { hosts: ["example.org"] },
    { publisher: "YoDX" },
    { id: "compat.youtube" },
    { script: "extra" },
    { version: "01.2.3" },
    { collection: "subscriptions" },
    { description: { ...source.description, zh: "\n" } },
  ])
    assert.throws(() => build({ ...source, ...diff }, keys.privateKey));
});
test("rejects other key types", () => {
  const pair = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  assert.throws(() => build(source, pair.privateKey));
  assert.throws(() => fingerprint(pair.publicKey));
});
