import { expect } from "@playwright/test";
import { hasDocker, removeContainer, startContainer } from "./docker";
import type { HardwareDevice } from "./types";

const IMAGE = "ghcr.io/trezor/trezor-user-env@sha256:221627f382867f1bf22a17a8fc8a7a644e192ab264e80cc1333f72c46744aba3";
const NAME = "swapkit-e2e-trezor";
const CONTROLLER = "ws://127.0.0.1:9001";
// A Safe 5
const MODEL = { model: "T3T1", version: "2.13.2" };
const LABEL = "E2E";
// To reject, only these are passed: anything else could be the page that signs
const BEFORE_LAST = /^(Address|Amount|Receive address|Recipient|Signing address)/;

export const missingForTrezor = () => (hasDocker() ? undefined : "Docker is not running");

type Answer = { error?: string; response?: unknown; success?: boolean; type?: string };

// One connection per command: the controller greets first and then answers in order
function command(type: string, values: Record<string, unknown> = {}) {
  return new Promise<unknown>((resolve, reject) => {
    const socket = new WebSocket(CONTROLLER);
    socket.onerror = () => reject(new Error("The Trezor simulator does not answer"));
    socket.onmessage = ({ data }) => {
      const answer = JSON.parse(String(data)) as Answer;
      if (answer.type === "client") return socket.send(JSON.stringify({ ...values, id: 1, type }));
      socket.close();
      if (answer.success) resolve(answer.response);
      else reject(new Error(`The Trezor simulator refused ${type}: ${answer.error}`));
    };
  });
}

async function screen() {
  const { body, title } = (await command("emulator-get-screen-content")) as { body: string; title: string };
  return `${title} ${body}`.trim();
}

export async function startTrezor(seedPhrase: string): Promise<HardwareDevice> {
  // Its start script updates packages first; the image already has them
  startContainer(NAME, ["--network", "host", IMAGE, ".venv/bin/python", "src/main.py"]);
  await expect
    .poll(
      () =>
        command("ping").then(
          () => true,
          () => false,
        ),
      { timeout: 60_000 },
    )
    .toBe(true);
  await command("emulator-start", { ...MODEL, wipe: true });
  await command("emulator-setup", {
    label: LABEL,
    mnemonic: seedPhrase,
    needs_backup: false,
    passphrase_protection: false,
    pin: "",
  });
  await command("bridge-start", { version: "node-bridge" });
  // Between two pages it has nothing on screen, and a press then cancels the request
  const isWaiting = async () => ![LABEL, "no main component"].includes(await screen());

  return {
    async answer(decision) {
      const pages: string[] = [];
      while (pages.length < 40 && (await isWaiting())) {
        const text = await screen();
        pages.push(text);
        const refuses = decision === "reject" && !BEFORE_LAST.test(text);
        await command(refuses ? "emulator-press-no" : "emulator-press-yes");
        // Reading the screen while it changes breaks its link with Trezor Suite
        await new Promise((resolve) => setTimeout(resolve, 1_000));
      }
      return pages;
    },
    isWaiting,
    stop: () => removeContainer(NAME),
  };
}
