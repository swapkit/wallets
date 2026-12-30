import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { EXTENSIONS_DIR, sha256 } from "../extensions";

const TOOLS = {
  bridge: {
    file: "trezor-bridge_2.0.27_amd64.deb",
    sha256: "ed7edb5cb33210af6faaf8a10f219525d8a1e551ea6f886cc6654b427f91e397",
    url: "https://data.trezor.io/bridge/2.0.27",
  },
  emulator: {
    file: "trezor-emu-core-T2T1-v2.8.7",
    sha256: "83b9f47413a5d20e0d42f33a40dc4cad5096021e68e8fad7ce191a39fd14db33",
    url: "https://data.trezor.io/dev/firmware/releases/emulators-new/T2T1",
  },
} as const;

// Trezor builds the emulator with a loader path that only exists on their machines
export const LOADER = "/lib64/ld-linux-x86-64.so.2";
export const TREZOR_VERSION = "Model T emulator 2.8.7, Bridge 2.0.27";

const TREZOR_DIR = join(dirname(EXTENSIONS_DIR), "trezor");

export function toolPath(name: keyof typeof TOOLS) {
  return join(TREZOR_DIR, TOOLS[name].file);
}

export function whyTrezorCannotRun() {
  if (process.platform !== "linux" || process.arch !== "x64") return "The Trezor emulator only runs on Linux x64";
  if (!(existsSync(toolPath("bridge")) && existsSync(toolPath("emulator")))) {
    return "Run `bun run trezor:download` first";
  }
  if (spawnSync("dpkg-deb", ["--version"]).error) return "Unpacking Trezor Bridge needs dpkg-deb";
  const { stderr, stdout } = spawnSync(LOADER, ["--list", toolPath("emulator")], { encoding: "utf8" });
  const missing = `${stdout}${stderr}`.match(/lib[\w.-]+(?= => not found|: cannot open)/)?.[0];
  return missing && `The Trezor emulator needs ${missing} (packages libsdl2-2.0-0 and libsdl2-image-2.0-0)`;
}

function assertPinned(name: keyof typeof TOOLS, bytes: Uint8Array) {
  const { file, sha256: expected } = TOOLS[name];
  if (sha256(bytes) !== expected) throw new Error(`${file} does not match the pinned sha256`);
}

export function assertToolsArePinned() {
  for (const name of ["bridge", "emulator"] as const) assertPinned(name, readFileSync(toolPath(name)));
}

export function unpackBridge(folder: string) {
  const { status } = spawnSync("dpkg-deb", ["-x", toolPath("bridge"), folder]);
  if (status !== 0) throw new Error("Could not unpack Trezor Bridge, which needs dpkg-deb");
  return join(folder, "usr/bin/trezord");
}

if (import.meta.main) {
  mkdirSync(TREZOR_DIR, { recursive: true });
  for (const name of ["bridge", "emulator"] as const) {
    const { file, url } = TOOLS[name];
    const reply = await fetch(`${url}/${file}`);
    if (!reply.ok) throw new Error(`Trezor answered ${reply.status} for ${file}`);
    const bytes = new Uint8Array(await reply.arrayBuffer());
    assertPinned(name, bytes);
    writeFileSync(toolPath(name), bytes);
    console.info(`${file} saved to ${TREZOR_DIR}`);
  }
  chmodSync(toolPath("emulator"), 0o755);
}
