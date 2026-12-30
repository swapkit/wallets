import type { BrowserContext } from "@playwright/test";

const LEDGER_VENDOR_ID = 0x2c97;
// A Nano S Plus with an app open
const PRODUCT_ID = 0x5011;

// Gives the page a USB Ledger whose answers come from `exchange`, so the widget runs the code a real device runs
export async function plugInLedger(context: BrowserContext, exchange: (apdu: string) => Promise<string>) {
  await context.exposeBinding("__e2eLedger", (_source, apdu: string) => exchange(apdu));
  await context.addInitScript(
    ({ productId, vendorId }) => {
      const PACKET = 64;
      const toHex = (bytes: number[]) => bytes.map((byte) => byte.toString(16).padStart(2, "0")).join("");
      const fromHex = (hex: string) => (hex.match(/../g) ?? []).map((byte) => Number.parseInt(byte, 16));
      const { __e2eLedger: exchangeApdu } = window as unknown as { __e2eLedger: (apdu: string) => Promise<string> };
      let received: number[] = [];

      const device = {
        close: () => {
          device.opened = false;
          return Promise.resolve();
        },
        collections: [{ usage: 1, usagePage: 0xffa0 }],
        oninputreport: null as ((event: { data: DataView; device: unknown; reportId: number }) => void) | null,
        open: () => {
          device.opened = true;
          return Promise.resolve();
        },
        opened: false,
        productId,
        productName: "Nano S Plus",
        // Channel (2), tag (1), sequence (2) and, in the first packet, the length of the APDU (2)
        sendReport(_reportId: number, data: Uint8Array) {
          const packet = [...data];
          const channel = packet.slice(0, 2);
          const sequence = ((packet[3] ?? 0) << 8) | (packet[4] ?? 0);
          received = sequence === 0 ? packet.slice(5) : [...received, ...packet.slice(5)];
          const length = ((received[0] ?? 0) << 8) | (received[1] ?? 0);
          if (received.length - 2 < length) return Promise.resolve();

          const apdu = received.slice(2, 2 + length);
          exchangeApdu(toHex(apdu)).then((answer) => {
            const bytes = fromHex(answer);
            const rest = [bytes.length >> 8, bytes.length & 0xff, ...bytes];
            for (let index = 0; rest.length > 0; index++) {
              const report = [...channel, 0x05, index >> 8, index & 0xff, ...rest.splice(0, PACKET - 5)];
              const padded = new Uint8Array(PACKET);
              padded.set(report);
              device.oninputreport?.({ data: new DataView(padded.buffer), device, reportId: 0 });
            }
          });
          return Promise.resolve();
        },
        vendorId,
      };

      const hid = Object.assign(new EventTarget(), {
        getDevices: () => Promise.resolve([device]),
        requestDevice: () => Promise.resolve([device]),
      });
      Object.defineProperty(navigator, "hid", { configurable: true, value: hid });
    },
    { productId: PRODUCT_ID, vendorId: LEDGER_VENDOR_ID },
  );
}
