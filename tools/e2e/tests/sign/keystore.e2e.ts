import { expect, test } from "../../src/fixtures";

test.use({ walletName: "new-keystore" });

const CHAINS = [
  { chain: "ZEC", name: "Zcash", scheme: "BIP-137" },
  { chain: "SUI", name: "Sui", scheme: "Sui personal message" },
  { chain: "TON", name: "TON", scheme: "TON Connect" },
  { chain: "ADA", name: "Cardano", scheme: "CIP-8" },
  { chain: "NEAR", name: "NEAR", scheme: "NEP-413" },
];

for (const { chain, name, scheme } of CHAINS) {
  test(`a new keystore wallet signs and verifies a ${name} message`, async ({ widget }) => {
    const message = `SwapKit e2e: keystore signs on ${name}`;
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
