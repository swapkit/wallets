import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const EXTENSIONS = {
  bitget: { id: "jiidiaalihmmhddjgbnbgdfflelocpak", name: "Bitget Wallet" },
  okx: { id: "mcohilncbfahbmgdjkbpemcciiolgcge", name: "OKX Wallet" },
  onekey: { id: "jnmbobjmhlngoefaiojfljckilhhlhcj", name: "OneKey" },
  trust: { id: "egjidjbpglichdcondbcbdnbeeppgdph", name: "Trust Wallet" },
} as const;

export type ExtensionName = keyof typeof EXTENSIONS;

// Outside the repo: unpacked extensions are large minified bundles that linters choke on
const CACHE_DIR = process.env.E2E_EXTENSIONS_DIR ?? join(homedir(), ".cache", "swapkit-e2e", "extensions");
const STORE_URL =
  "https://clients2.google.com/service/update2/crx?response=redirect&prodversion=138.0&acceptformat=crx3";

function stripCrxHeader(crx: Uint8Array) {
  const view = new DataView(crx.buffer, crx.byteOffset, crx.byteLength);
  if (new TextDecoder().decode(crx.slice(0, 4)) !== "Cr24") throw new Error("Not a CRX file");
  return crx.slice(12 + view.getUint32(8, true));
}

// Downloads the current store build once and reuses the unpacked folder afterwards.
export async function ensureExtension(name: ExtensionName) {
  const { id } = EXTENSIONS[name];
  const dir = join(CACHE_DIR, id);
  const manifestPath = join(dir, "manifest.json");

  if (!existsSync(manifestPath)) {
    const response = await fetch(`${STORE_URL}&x=id%3D${id}%26uc`);
    if (!response.ok) throw new Error(`Could not download ${name}: ${response.status}`);

    mkdirSync(dir, { recursive: true });
    const zipPath = join(CACHE_DIR, `${id}.zip`);
    writeFileSync(zipPath, stripCrxHeader(new Uint8Array(await response.arrayBuffer())));

    // CRX archives carry a few trailing bytes that make unzip warn and exit 1 even on success
    try {
      execFileSync("unzip", ["-qo", zipPath, "-d", dir], { stdio: "ignore" });
    } catch {}
    if (!existsSync(manifestPath)) throw new Error(`Could not unpack ${name}`);
  }

  const { version } = JSON.parse(readFileSync(manifestPath, "utf8"));
  return { path: dir, version: version as string };
}

if (import.meta.main) {
  for (const name of Object.keys(EXTENSIONS) as ExtensionName[]) {
    const { path, version } = await ensureExtension(name);
    console.info(`${name} ${version} -> ${path}`);
  }
}
