import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createTempFolder } from "./temp-folders";

export const EXTENSIONS = {
  bitget: {
    id: "jiidiaalihmmhddjgbnbgdfflelocpak",
    sha256: "b6a5d73b597838aee6fe34384135cbc47750a00b7466e04713615e4c65c92db8",
    version: "2.21.16",
  },
  keplr: {
    id: "dmkamcknogkgcdfhhbddcghachkejeap",
    sha256: "f8668c23905842aecf2a0b199beffa5dcc27bd8c63c8131471eef0a293c156f5",
    version: "0.13.53",
  },
  metamask: {
    id: "nkbihfbeogaeaoehlefnkodbefgpgknn",
    sha256: "53700bf91dceb1f09b196ed70312aa8bac2846e085c87e010e8ad00a6d3f566f",
    version: "13.61.1.0",
  },
  okx: {
    id: "mcohilncbfahbmgdjkbpemcciiolgcge",
    sha256: "4917946375a7bcb50336c6b959deddee114036d922c47b88bcd86fc54495c4b6",
    version: "4.30.0",
  },
  onekey: {
    id: "jnmbobjmhlngoefaiojfljckilhhlhcj",
    sha256: "e0193b9842cff24820565907766cb527702a96e6659a18966a638e3c575253f0",
    version: "6.8.0",
  },
  phantom: {
    id: "bfnaelmomeimhlpmgjnjophhpkkoljpa",
    sha256: "173b12434774dd23745cf37c779dac19d63827a371f82e9524f44f051b3bdaba",
    version: "26.49.0",
  },
  tronlink: {
    id: "ibnejdfjmmkpcnlpebklmnkoeoihofec",
    sha256: "e7089103bda29164cbd625ef7900f5c8a4e74aa433221b1f6fc454499c47f53f",
    version: "4.13.0",
  },
  trust: {
    id: "egjidjbpglichdcondbcbdnbeeppgdph",
    sha256: "5db040027387076fc5469cbd6043decea3e2a3fcef16636d74271e24697eff9c",
    version: "26.50.0",
  },
} as const;

export type ExtensionName = keyof typeof EXTENSIONS;

// Outside the repo: the packages are third-party software and this repo is public
export const EXTENSIONS_DIR = process.env.E2E_EXTENSIONS_DIR ?? join(homedir(), ".swapkit-e2e", "extensions");

export function packagePath(name: ExtensionName, version: string = EXTENSIONS[name].version) {
  return join(EXTENSIONS_DIR, `${name}-${version}.crx`);
}

export function sha256(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

// Unpacks the pinned package, and never downloads: a missing or altered file stops the test before the seed is used.
export function ensureExtension(name: ExtensionName) {
  const { sha256: expected, version } = EXTENSIONS[name];
  const crx = packagePath(name);
  if (!existsSync(crx)) throw new Error(`${crx} is missing. See "Extension versions" in tools/e2e/README.md`);
  if (sha256(readFileSync(crx)) !== expected) throw new Error(`${crx} does not match the pinned sha256`);

  // A folder per test: one shared folder breaks when two tests unpack the same extension at once
  const path = createTempFolder(`extension-${name}`);
  // unzip exits 1 on the CRX header even when it unpacks everything
  const { status } = spawnSync("unzip", ["-qo", crx, "-d", path], { stdio: "ignore" });
  if ((status ?? 2) > 1) throw new Error(`Could not unpack ${crx}`);

  return { path, version };
}
