import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect } from "@playwright/test";
import { hasDocker, removeContainer, startContainer } from "./docker";
import type { HardwareDevice } from "./types";

const IMAGE = "ghcr.io/ledgerhq/speculos@sha256:56c7ec84c903147dac28e68706d3241218a3d9beb9562dd4a8c02947b2a24f47";
export const APPS_DIR = process.env.E2E_LEDGER_APPS_DIR ?? join(homedir(), ".swapkit-e2e/ledger-apps");
const NAME = "swapkit-e2e-ledger";
const PORT = 5099;
const URL_BASE = `http://127.0.0.1:${PORT}`;
const DECISION = {
  approve: /^(Approve|Sign (transaction|message)|Accept|Confirm)$/i,
  reject: /^(Reject|Cancel)( (transaction|message))?$/i,
};

// Speculos only takes the seed as an argument, which the process list would show
const START = `
import os, runpy, sys
options = ["--display", "headless", "--api-port", "5000", "--model", "nanosp"]
sys.argv = ["speculos.py", *options, "--seed", os.environ.pop("E2E_SEED"), sys.argv[1]]
runpy.run_path("speculos.py", run_name="__main__")
`;

export type LedgerApp = "bitcoin" | "ethereum";

const appPath = (app: LedgerApp) => join(APPS_DIR, `${app}.elf`);

export function missingForLedger(app: LedgerApp) {
  if (!hasDocker()) return "Docker is not running";
  return existsSync(appPath(app)) ? undefined : "Run `bun run ledger:apps` first";
}

async function call(path: string, body?: unknown) {
  const response = await fetch(`${URL_BASE}${path}`, body ? { body: JSON.stringify(body), method: "POST" } : undefined);
  if (!response.ok) throw new Error(`The Ledger simulator answered ${response.status} to ${path}`);
  return response.json();
}

async function screen() {
  const { events } = (await call("/events?currentscreenonly=true")) as { events: { text: string }[] };
  return events.map(({ text }) => text).join(" ");
}

const press = (button: "both" | "right") => call(`/button/${button}`, { action: "press-and-release" });

export async function startLedger(app: LedgerApp, seedPhrase: string) {
  const mounts = ["-v", `${APPS_DIR}:/apps:ro`, "-p", `127.0.0.1:${PORT}:5000`, "--entrypoint", "python"];
  startContainer(NAME, [...mounts, IMAGE, "-c", START, `/apps/${app}.elf`], { E2E_SEED: seedPhrase });
  await expect.poll(() => screen().catch(() => ""), { timeout: 30_000 }).toContain("is ready");
  const isWaiting = async () => !(await screen()).includes("is ready");

  const device: HardwareDevice = {
    // Goes through the pages as a person does, up to the one with the wanted button
    async answer(decision) {
      await expect.poll(isWaiting, { timeout: 60_000 }).toBe(true);
      const pages: string[] = [];
      while (pages.length < 40) {
        const text = await screen();
        pages.push(text);
        if (DECISION[decision].test(text)) {
          await press("both");
          return pages;
        }
        await press("right");
      }
      throw new Error(`The Ledger never offered to ${decision}: ${pages.join(" | ")}`);
    },
    isWaiting,
    stop: () => removeContainer(NAME),
  };
  return { device, exchange: async (apdu: string) => ((await call("/apdu", { data: apdu })) as { data: string }).data };
}
