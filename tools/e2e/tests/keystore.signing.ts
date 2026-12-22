import type { Page } from "@playwright/test";
import { expect, test } from "../src/keystore-fixtures";
import { answerNearKeyLookup, answerTonKeyLookup } from "../src/used-wallet";

// The keystore password is typed in the page, so it must never reach a trace
test.use({ trace: "off" });

type SigningChain = { chain: string; name: string; prepare?: (page: Page) => Promise<void>; scheme: string };

const CHAINS: SigningChain[] = [
  { chain: "ZEC", name: "Zcash", scheme: "BIP-137" },
  { chain: "SUI", name: "Sui", scheme: "Sui personal message" },
  { chain: "TON", name: "TON", prepare: answerTonKeyLookup, scheme: "TON Connect" },
  { chain: "ADA", name: "Cardano", scheme: "CIP-8" },
  { chain: "NEAR", name: "NEAR", prepare: answerNearKeyLookup, scheme: "NEP-413" },
];

for (const { chain, name, prepare, scheme } of CHAINS) {
  test(`signs and verifies a ${name} message with the keystore`, async ({ widget }) => {
    const message = `SwapKit e2e: keystore signs on ${name}`;
    await prepare?.(widget.page);
    await widget.openWalletMode([chain]);
    await widget.connect(name);

    const { fields, scheme: signedScheme, signature } = await widget.signMessage(name, message);
    expect(signedScheme).toBe(scheme);

    expect(await widget.verifyMessage(name, { fields, message, signature })).toMatch(/^Valid signature/);
    expect(await widget.verifyMessage(name, { fields, message: `${message}!`, signature })).toMatch(
      /^Invalid signature/,
    );
  });
}
