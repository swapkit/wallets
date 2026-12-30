import type { BrowserContext } from "@playwright/test";

type Exchange = (apdu: string) => Promise<string>;

// A page can't reach an emulated USB device, so navigator.hid is replaced by one that hands every request over
export async function installWebHid(context: BrowserContext, exchange: Exchange) {
  await context.exposeFunction("__ledgerExchange", exchange);
  await context.addInitScript(() => {
    if (window.top !== window) return;
    const { __ledgerExchange: ask } = window as unknown as { __ledgerExchange: (apdu: string) => Promise<string> };
    const REPORT_BYTES = 64;
    const DATA_BYTES = REPORT_BYTES - 5;
    let request: number[] = [];
    let expected = 0;
    let granted = false;

    const send = (channel: Uint8Array, answer: string) => {
      const bytes = (answer.match(/../g) ?? []).map((byte) => Number.parseInt(byte, 16));
      const message = [bytes.length >> 8, bytes.length & 0xff, ...bytes];
      for (let sent = 0, sequence = 0; sent < message.length; sent += DATA_BYTES, sequence++) {
        const report = new Uint8Array(REPORT_BYTES);
        const header = [...channel, 5, sequence >> 8, sequence & 0xff];
        report.set([...header, ...message.slice(sent, sent + DATA_BYTES)]);
        const event = Object.assign(new Event("inputreport"), { data: new DataView(report.buffer), device });
        device.oninputreport?.(event);
      }
    };

    const device = Object.assign(new EventTarget(), {
      close: () => Promise.resolve(void Object.assign(device, { opened: false })),
      collections: [],
      forget: () => Promise.resolve(),
      oninputreport: null as ((event: Event) => void) | null,
      open: () => Promise.resolve(void Object.assign(device, { opened: true })),
      opened: false,
      productId: 0x5011,
      productName: "Nano S Plus",
      // Must end before the answer arrives: Ledger's library starts a timer after it that would abort the signature
      sendReport: (_id: number, data: Uint8Array<ArrayBuffer>) => {
        const report = new Uint8Array(data);
        const sequence = ((report[3] ?? 0) << 8) | (report[4] ?? 0);
        if (sequence === 0) {
          expected = ((report[5] ?? 0) << 8) | (report[6] ?? 0);
          request = [...report.slice(7)];
        } else request.push(...report.slice(5));
        if (request.length < expected) return Promise.resolve();
        const apdu = request.slice(0, expected).map((byte) => byte.toString(16).padStart(2, "0"));
        void ask(apdu.join("")).then((answer) => send(report.slice(0, 2), answer));
        return Promise.resolve();
      },
      vendorId: 0x2c97,
    });

    const hid = Object.assign(new EventTarget(), {
      getDevices: () => Promise.resolve(granted ? [device] : []),
      requestDevice: () => {
        granted = true;
        return Promise.resolve([device]);
      },
    });
    Object.defineProperty(navigator, "hid", { configurable: true, value: hid });
  });
}
