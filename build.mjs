// SPDX-License-Identifier: Apache-2.0
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
  verify,
} from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

export const source = JSON.parse(
  readFileSync(new URL("./source.json", import.meta.url), "utf8"),
);
const hosts = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"];
const permissions = ["connect", "import", "schedule"];

function validLabel(value, max) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= max &&
    value.trim() === value &&
    !/[\p{Cc}\p{Cf}]/u.test(value)
  );
}

// Keep the build scoped to this publisher and the supported YouTube contract.
function encode(doc) {
  if (
    !doc ||
    !isDeepStrictEqual(Object.keys(doc).sort(), [
      "bridge",
      "capabilities",
      "collection",
      "description",
      "hosts",
      "id",
      "name",
      "publisher",
      "schema",
      "version",
    ]) ||
    doc.id !== "song367.youtube" ||
    doc.publisher !== "Song367" ||
    doc.name !== "YouTube" ||
    doc.schema !== "yodx-source-v1" ||
    doc.bridge !== "youtube" ||
    doc.collection !== "liked-videos" ||
    typeof doc.version !== "string" ||
    !/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(
      doc.version,
    ) ||
    !isDeepStrictEqual(doc.hosts, hosts) ||
    !isDeepStrictEqual(doc.capabilities, permissions) ||
    !isDeepStrictEqual(Object.keys(doc.description ?? {}).sort(), [
      "en",
      "zh",
    ]) ||
    !validLabel(doc.description.zh, 160) ||
    !validLabel(doc.description.en, 256)
  ) {
    throw Error("Unexpected YouTube source manifest");
  }
  return Buffer.from(JSON.stringify(doc), "utf8");
}

export function fingerprint(key) {
  if (key.type !== "public" || key.asymmetricKeyType !== "ed25519")
    throw Error("Expected an Ed25519 public key");
  return createHash("sha256")
    .update(key.export({ type: "spki", format: "der" }))
    .digest("hex");
}

export function build(doc, privateKey) {
  const bytes = encode(doc);
  if (
    privateKey.type !== "private" ||
    privateKey.asymmetricKeyType !== "ed25519"
  )
    throw Error("Expected an Ed25519 private key");
  return JSON.stringify({
    payload: bytes.toString("base64url"),
    publicKey: createPublicKey(privateKey)
      .export({ type: "spki", format: "der" })
      .toString("base64url"),
    signature: sign(null, bytes, privateKey).toString("base64url"),
  });
}

export function check(archive, pin, doc = source) {
  if (Buffer.byteLength(archive) > 24576) throw Error("Oversized archive");
  const envelope = JSON.parse(archive);
  if (
    !isDeepStrictEqual(Object.keys(envelope).sort(), [
      "payload",
      "publicKey",
      "signature",
    ])
  )
    throw Error("Invalid envelope");
  const der = Buffer.from(envelope.publicKey, "base64url");
  const pub = createPublicKey({ key: der, type: "spki", format: "der" });
  const bytes = encode(doc);
  const signature = Buffer.from(envelope.signature, "base64url");
  if (
    fingerprint(pub) !== pin ||
    pub.export({ type: "spki", format: "der" }).toString("base64url") !==
      envelope.publicKey ||
    bytes.toString("base64url") !== envelope.payload ||
    signature.toString("base64url") !== envelope.signature ||
    signature.length !== 64 ||
    !verify(null, bytes, pub, signature)
  )
    throw Error("Package, signature or fingerprint mismatch");
  return doc.version;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [, , command, file, arg] = process.argv;
  if (command === "build" && file) {
    const key = createPrivateKey(readFileSync(file === "-" ? 0 : file));
    const archive = build(source, key);
    const pin = fingerprint(createPublicKey(key));
    check(archive, pin);
    writeFileSync(arg || "yodx-source.json", archive, { flag: "wx" });
    console.log(pin);
  } else if (command === "verify" && file && arg) {
    console.log("Verified", check(readFileSync(file, "utf8"), arg));
  } else {
    throw Error(
      "Use build <private-key.pem or -> [output] or verify <yodx-source.json> <trusted-pin>",
    );
  }
}
