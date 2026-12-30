import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { type AddressInfo, createServer } from "node:net";
import { dirname, join } from "node:path";

const { E2E_LEDGER_ZCASH_APP: APP, E2E_SPECULOS: SPECULOS } = process.env;

// Speculos only takes the seed as an argument, which any process can read. This hands it over inside its own process
const LAUNCHER = `
import os, signal, sys
from speculos.main import main, set_pdeath
set_pdeath(signal.SIGTERM)
sys.argv[1:1] = ["--seed", os.environ.pop("E2E_LEDGER_SEED")]
sys.exit(main())
`;

export function missingEmulator() {
  if (!SPECULOS || !existsSync(SPECULOS)) return "Set E2E_SPECULOS to the speculos command, see README";
  if (!APP || !existsSync(APP)) return "Set E2E_LEDGER_ZCASH_APP to the Zcash app built for Nano S Plus, see README";
  return "";
}

function freePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// One emulated Nano S Plus with the Zcash app open
export class Speculos {
  private constructor(
    private readonly process: ChildProcess,
    private readonly url: string,
  ) {}

  static async start(seedPhrase: string) {
    const [api, apdu] = [await freePort(), await freePort()];
    const python = join(dirname(realpathSync(SPECULOS ?? "")), "python");
    const options = ["--model", "nanosp", "--display", "headless", "--api-port", `${api}`, "--apdu-port", `${apdu}`];
    const child = spawn(python, ["-I", "-c", LAUNCHER, ...options, APP ?? ""], {
      env: { E2E_LEDGER_SEED: seedPhrase, HOME: process.env.HOME, PATH: process.env.PATH },
      stdio: "ignore",
    });
    const emulator = new Speculos(child, `http://127.0.0.1:${api}`);
    child.once("error", () => {});
    try {
      await emulator.waitForScreen(/app is ready/, 60_000);
      return emulator;
    } catch (error) {
      await emulator.stop();
      throw error;
    }
  }

  async stop() {
    if (this.process.exitCode !== null || this.process.signalCode || !this.process.pid) return;
    const closed = new Promise((resolve) => this.process.once("exit", resolve));
    this.process.kill("SIGTERM");
    await Promise.race([closed, pause(5_000).then(() => this.process.kill("SIGKILL"))]);
  }

  private async request(path: string, body?: unknown) {
    const response = await fetch(`${this.url}${path}`, body ? { body: JSON.stringify(body), method: "POST" } : {});
    if (!response.ok) throw new Error(`Speculos answered ${response.status} to ${path}`);
    return response;
  }

  async exchange(apdu: string) {
    const { data } = (await (await this.request("/apdu", { data: apdu })).json()) as { data: string };
    return data;
  }

  async press(button: "both" | "left" | "right") {
    await this.request(`/button/${button}`, { action: "press-and-release" });
  }

  async screen() {
    const answer = await (await this.request("/events?currentscreenonly=true")).json();
    return (answer as { events: { text: string }[] }).events.map(({ text }) => text).join(" ");
  }

  async screenshot() {
    return Buffer.from(await (await this.request("/screenshot")).arrayBuffer()).toString("base64");
  }

  async waitForScreen(expected: RegExp, timeoutMs = 20_000) {
    const deadline = Date.now() + timeoutMs;
    let seen = "";
    while (Date.now() < deadline) {
      if (this.process.exitCode !== null) throw new Error(`Speculos stopped with code ${this.process.exitCode}`);
      seen = await this.screen().catch(() => "");
      if (expected.test(seen)) return seen;
      await pause(100);
    }
    throw new Error(`The Ledger never showed ${expected}. It shows: ${seen || "nothing"}`);
  }
}
