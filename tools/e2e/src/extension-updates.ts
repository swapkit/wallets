import { spawnSync } from "node:child_process";
import { createHash, createPublicKey, verify } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { EXTENSIONS, EXTENSIONS_DIR, type ExtensionName, packagePath, sha256 } from "./extensions";

const STORE_URL = "https://clients2.google.com/service/update2/crx?prodversion=138.0&acceptformat=crx3";
const names = Object.keys(EXTENSIONS) as ExtensionName[];

async function fetchStore(name: ExtensionName, response: "redirect" | "updatecheck") {
  const reply = await fetch(`${STORE_URL}&response=${response}&x=id%3D${EXTENSIONS[name].id}%26uc`);
  if (!reply.ok) throw new Error(`Chrome Web Store answered ${reply.status} for ${name}`);
  return reply;
}

async function getStoreVersion(name: ExtensionName) {
  const xml = await (await fetchStore(name, "updatecheck")).text();
  const version = xml.match(/<updatecheck[^>]*\sversion="([\d.]+)"/)?.[1];
  if (!version) throw new Error(`No store version for ${name}`);
  return version;
}

function readFields(bytes: Buffer) {
  const fields: { data: Buffer; field: number }[] = [];
  let offset = 0;
  const varint = () => {
    let value = 0;
    let scale = 1;
    let byte: number;
    do {
      byte = bytes.readUInt8(offset++);
      value += (byte & 0x7f) * scale;
      scale *= 128;
    } while (byte & 0x80);
    return value;
  };
  while (offset < bytes.length) {
    const tag = varint();
    if (tag % 8 !== 2) throw new Error("Unexpected CRX header");
    const length = varint();
    fields.push({ data: bytes.subarray(offset, offset + length), field: Math.floor(tag / 8) });
    offset += length;
  }
  return fields;
}

// An extension id is the hash of its publisher key, so a valid signature by that key proves who built the package.
export function isSignedByPublisher(crx: Buffer, id: string) {
  if (crx.toString("latin1", 0, 4) !== "Cr24" || crx.readUInt32LE(4) !== 3) return false;
  const headerEnd = 12 + crx.readUInt32LE(8);
  const header = readFields(crx.subarray(12, headerEnd));
  const signedData = header.find(({ field }) => field === 10000)?.data;
  if (!signedData) return false;

  const size = Buffer.alloc(4);
  size.writeUInt32LE(signedData.length);
  const payload = Buffer.concat([Buffer.from("CRX3 SignedData\0"), size, signedData, crx.subarray(headerEnd)]);

  return header
    .filter(({ field }) => field === 2)
    .some(({ data }) => {
      const proof = readFields(data);
      const key = proof.find(({ field }) => field === 1)?.data;
      const signature = proof.find(({ field }) => field === 2)?.data;
      if (!(key && signature)) return false;
      const keyId = createHash("sha256").update(key).digest("hex").slice(0, 32);
      const extensionId = [...keyId].map((digit) => String.fromCharCode(97 + Number.parseInt(digit, 16))).join("");
      return (
        extensionId === id &&
        verify("sha256", payload, createPublicKey({ format: "der", key, type: "spki" }), signature)
      );
    });
}

function readManifest(crxPath: string) {
  const { stdout } = spawnSync("unzip", ["-p", crxPath, "manifest.json"], { encoding: "utf8" });
  return JSON.parse(stdout.replace(/^\uFEFF/, ""));
}

const REVIEWED_KEYS = [
  "permissions",
  "optional_permissions",
  "host_permissions",
  "optional_host_permissions",
  "content_scripts",
  "externally_connectable",
  "content_security_policy",
];

async function check() {
  for (const name of names) {
    const { version } = EXTENSIONS[name];
    const store = await getStoreVersion(name);
    const file = existsSync(packagePath(name)) ? "" : " (file missing)";
    console.info(`${name}: pinned ${version}${file}, store ${store}${store === version ? "" : " <- new"}`);
  }
}

async function download(name: ExtensionName) {
  const { id, sha256: pinnedHash, version: pinned } = EXTENSIONS[name];
  const version = await getStoreVersion(name);
  const crx = Buffer.from(await (await fetchStore(name, "redirect")).arrayBuffer());
  if (!isSignedByPublisher(crx, id)) throw new Error(`${name} ${version} is not signed by its publisher`);

  const hash = sha256(crx);
  if (version === pinned && hash !== pinnedHash) throw new Error(`${name} ${version} does not match the pinned sha256`);
  mkdirSync(EXTENSIONS_DIR, { recursive: true });
  const path = packagePath(name, version);
  writeFileSync(path, crx);
  const manifest = readManifest(path);
  if (manifest.version !== version) throw new Error(`${name}: the store says ${version}, got ${manifest.version}`);
  console.info(`${name} ${version} saved to ${path}`);
  if (version === pinned) return;

  console.info(`To pin it in src/extensions.ts: version "${version}", sha256 "${hash}"`);
  if (!existsSync(packagePath(name))) {
    console.info(`No ${pinned} file to compare it with`);
    return;
  }
  const current = readManifest(packagePath(name));
  const changed = REVIEWED_KEYS.filter((key) => JSON.stringify(current[key]) !== JSON.stringify(manifest[key]));
  if (!changed.length) console.info(`Same permissions and page access as ${pinned}`);
  for (const key of changed) {
    console.info(`${key} changed:\n- ${JSON.stringify(current[key])}\n+ ${JSON.stringify(manifest[key])}`);
  }
}

if (import.meta.main) {
  const [command, target] = process.argv.slice(2);
  if (command === "check") await check();
  else if (command === "download" && (!target || names.includes(target as ExtensionName))) {
    for (const name of target ? [target as ExtensionName] : names) await download(name);
  } else throw new Error(`Use: check | download [${names.join(" | ")}]`);
}
