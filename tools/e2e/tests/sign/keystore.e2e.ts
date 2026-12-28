import { expect, test } from "../../src/fixtures";
import { INDEPENDENT_CHECKS } from "../../src/independent-signatures";
import { needsUnreleased } from "../../src/known-issues";

test.beforeEach(() => needsUnreleased("wallets PR 320 and sdk PRs 588, 589, 590, 593 and 594"));

test.use({ walletName: "new-keystore" });

const CHAINS = [
  { chain: "ZEC", name: "Zcash", other: "t1XVXWCvpMgBvUaed4XDqWtgQgJSu1Ghz7F", scheme: "BIP-137" },
  {
    chain: "SUI",
    name: "Sui",
    other: "0x5e93a736d04fbb25737aa40bee40171ef79f65fae833749e3c089fe7cc2161f1",
    scheme: "Sui personal message",
  },
  { chain: "TON", name: "TON", other: "EQBuVfeIXD-R8aYsm8P9PT5s-CEdO83Oy90Ppccw3mlJQ3TB", scheme: "TON Connect" },
  {
    chain: "ADA",
    name: "Cardano",
    other: "addr1qy8ac7qqy0vtulyl7wntmsxc6wex80gvcyjy33qffrhm7sh927ysx5sftuw0dlft05dz3c7revpf7jx0xnlcjz3g69mq4afdhv",
    scheme: "CIP-8",
  },
  {
    chain: "NEAR",
    name: "NEAR",
    other: "5510e2b44cae6eb807e3e0e45d579dda058c274abcba15e5cb84636f5d1ee412",
    scheme: "NEP-413",
  },
] as const;

for (const { chain, name, other, scheme } of CHAINS) {
  test(`a new keystore wallet signs and verifies a ${name} message`, async ({ widget }) => {
    const message = `SwapKit e2e: keystore signs on ${name}`;
    await widget.openWalletMode([chain]);
    await widget.connect(name);

    const signed = await widget.signMessage(name, message);
    const { fields, signature } = signed;
    expect(signed.scheme).toBe(scheme);

    await test.step("a check that shares no code with the SDK accepts it for this address and message only", () => {
      const isValid = INDEPENDENT_CHECKS[chain];
      expect(isValid({ ...signed, message })).toBe(true);
      expect(isValid({ ...signed, message: `${message}!` })).toBe(false);
      expect(isValid({ ...signed, address: other, message })).toBe(false);
    });

    await test.step("the widget's Verify screen agrees", async () => {
      expect(await widget.verifyMessage(name, { fields, message, signature })).toMatch(/^Valid signature/);
      expect(await widget.verifyMessage(name, { fields, message: `${message}!`, signature })).toMatch(
        /^Invalid signature/,
      );
      expect(await widget.verifyMessage(name, { address: other, fields, message, signature })).toMatch(
        /^Invalid signature/,
      );
    });
  });
}
