import { type ChildProcess, spawn } from "node:child_process";
import { createSocket } from "node:dgram";
import { createTempFolder, removeFolder } from "../temp-folders";
import { startBridgeAdapter } from "./bridge-adapter";
import { LOADER, toolPath, unpackBridge } from "./tools";

const DEVICE_PORT = 21324;
const DEBUG_PORT = 21325;
const PACKET_SIZE = 64;
const MESSAGE = { buttonAck: 27, buttonRequest: 26, decision: 100, loadDevice: 13, success: 2 };

// A public seed that anyone can use: the test wallet never goes into the emulator
export const TREZOR_SEED =
  "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";

export type TrezorAnswer = "approve" | "reject";
export type TrezorEmulator = { answerWith: (answer: TrezorAnswer) => void; stop: () => void };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function toPackets(type: number, data: Uint8Array) {
  const header = Buffer.alloc(8, "##");
  header.writeUInt16BE(type, 2);
  header.writeUInt32BE(data.length, 4);
  const bytes = Buffer.concat([header, data]);
  const packets: Buffer[] = [];
  for (let offset = 0; offset < bytes.length; offset += PACKET_SIZE - 1) {
    const packet = Buffer.alloc(PACKET_SIZE);
    packet.write("?");
    bytes.copy(packet, 1, offset);
    packets.push(packet);
  }
  return packets;
}

function openLink(port: number) {
  const socket = createSocket("udp4");
  return {
    close: () => socket.close(),
    // Every answer read here fits in one packet
    receive: () =>
      new Promise<Buffer>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("The Trezor emulator did not answer")), 10_000);
        socket.once("message", (packet) => {
          clearTimeout(timer);
          resolve(packet);
        });
      }),
    send(type: number, data: Uint8Array = Buffer.alloc(0)) {
      for (const packet of toPackets(type, data)) socket.send(packet, port, "127.0.0.1");
    },
    sendRaw: (text: string) => socket.send(text, port, "127.0.0.1"),
  };
}

type Link = ReturnType<typeof openLink>;

const press = (debug: Link, yes: boolean) => debug.send(MESSAGE.decision, Buffer.from([0x08, yes ? 1 : 0]));

async function waitUntilOn(device: Link) {
  for (let attempt = 0; attempt < 60; attempt++) {
    device.sendRaw("PINGPING");
    const answer = await Promise.race([device.receive().catch(() => undefined), sleep(500)]);
    if (answer?.toString() === "PONGPONG") return;
  }
  throw new Error("The Trezor emulator did not start");
}

async function loadSeed(device: Link, debug: Link) {
  const seed = Buffer.from(TREZOR_SEED);
  device.send(MESSAGE.loadDevice, Buffer.concat([Buffer.from([0x0a, seed.length]), seed]));
  for (;;) {
    const type = (await device.receive()).readUInt16BE(3);
    if (type === MESSAGE.success) return;
    if (type !== MESSAGE.buttonRequest) throw new Error(`The Trezor emulator refused the seed with message ${type}`);
    device.send(MESSAGE.buttonAck);
    await sleep(500);
    press(debug, true);
  }
}

export async function startTrezor(): Promise<TrezorEmulator> {
  const folder = createTempFolder("trezor");
  const processes: ChildProcess[] = [];
  const device = openLink(DEVICE_PORT);
  const debug = openLink(DEBUG_PORT);
  let answer: TrezorAnswer = "approve";
  let stopAdapter = () => {};

  const stop = () => {
    stopAdapter();
    for (const child of processes) child.kill("SIGKILL");
    device.close();
    debug.close();
    removeFolder(folder);
  };

  const onButtonRequest = async () => {
    // The screen has to be drawn before it takes a press, and seen in a recording
    await sleep(process.env.E2E_VIDEO ? 2_000 : 700);
    press(debug, answer === "approve");
    if (answer === "approve") return;
    // Refusing the address asks whether to give up
    await sleep(700);
    press(debug, true);
  };

  try {
    const bridge = unpackBridge(folder);
    processes.push(
      spawn(LOADER, [toolPath("emulator"), "-O0", "-X", "heapsize=20M", "-m", "main"], {
        cwd: folder,
        env: {
          ...process.env,
          SDL_VIDEODRIVER: "dummy",
          TREZOR_PROFILE_DIR: folder,
          TREZOR_UDP_PORT: `${DEVICE_PORT}`,
        },
        stdio: "ignore",
      }),
    );
    await waitUntilOn(device);
    await loadSeed(device, debug);
    processes.push(spawn(bridge, ["-e", `${DEVICE_PORT}`, "-u=false"], { stdio: "ignore" }));
    stopAdapter = await startBridgeAdapter(onButtonRequest);
  } catch (error) {
    stop();
    throw error;
  }

  return {
    answerWith: (next) => {
      answer = next;
    },
    stop,
  };
}
