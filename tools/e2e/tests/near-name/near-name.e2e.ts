import { Chain } from "@swapkit/helpers";
import { assetBalance } from "../../src/balances";
import { testWalletAddress } from "../../src/chains/addresses";
import { simulateNearSends } from "../../src/chains/near";
import { expect, test } from "../../src/fixtures";
import { needsUnreleased } from "../../src/known-issues";
import { TEST_FUNDS } from "../../src/needed-funds";
import { NearNames } from "../../src/ui/near-name";
import { fakeBalances, SendForm } from "../../src/ui/send";
import type { Widget } from "../../src/ui/widget";

test.beforeEach(() => needsUnreleased("wallets PR 278"));

const YOCTO = 10n ** 24n;
const REGISTRATION_DEPOSIT = (182n * YOCTO) / 100_000n;
// Registered with the test wallet's key. A name lasts forever, so the suite never picks one by itself
const NAME = process.env.E2E_NEAR_NAME ?? "";
const ACCOUNT = `${NAME}.near`;

const nearBalance = (account?: string) => assetBalance("NEAR.NEAR", account);
// The API refuses the address of an account that does not exist
const exists = (account: string) =>
  nearBalance(account).then(
    () => true,
    () => false,
  );

test.describe("refusals", () => {
  test.use({ walletName: "new-keystore" });

  test("a name is not registered without enough NEAR or when it is taken", async ({ widget }) => {
    const names = new NearNames(widget);
    await widget.openWalletMode(["NEAR"]);
    await fakeBalances(widget, "NEAR", [{ decimal: 24, identifier: "NEAR.NEAR", value: "0.069" }]);
    await widget.connect("NEAR");

    await names.openRegister();
    await names.nameField.fill("alice");
    await expect(names.screen.getByRole("button", { name: "Not enough NEAR" })).toBeDisabled();

    await fakeBalances(widget, "NEAR", [{ decimal: 24, identifier: "NEAR.NEAR", value: "0.07" }]);
    await names.screen.getByRole("button", { name: "Close" }).click();
    await widget.walletButton.click();
    await names.screen.getByRole("button", { exact: true, name: "Refresh" }).click();
    await names.openRegister();
    await names.nameField.fill("alice");
    await names.screen.getByRole("button", { name: "Register alice.near" }).click();
    await expect(names.screen.getByText("alice.near is already taken")).toBeVisible({ timeout: 60_000 });
  });

  test("a name that is missing or belongs to another key can't be used", async ({ widget }) => {
    const names = new NearNames(widget);
    await widget.openWalletMode(["NEAR"]);
    await fakeBalances(widget, "NEAR", [{ decimal: 24, identifier: "NEAR.NEAR", value: "0" }]);
    await widget.connect("NEAR");

    await names.switchTo("swapkit-e2e-nobody-has-this", "swapkit-e2e-nobody-has-this.near doesn’t exist on NEAR");
    await names.switchTo("alice", "alice.near isn’t controlled by this wallet’s key");
    await names.switchTo("alice", "You used an incorrect password", "wrong password");

    const address = await widget.openChainAction("NEAR", "Use a .near name");
    expect(address).toMatch(/^[0-9a-f]{64}$/);
  });
});

test.describe("simulated", () => {
  test.use({ walletName: "new-keystore" });

  test("registers a free name and offers to use it", async ({ widget }) => {
    const names = new NearNames(widget);
    const name = `swapkit-e2e-${crypto.randomUUID().slice(0, 8)}`;
    let owner = "";
    const sent = await simulateNearSends(widget, () => owner, `${name}.near`);
    await widget.openWalletMode(["NEAR"]);
    await fakeBalances(widget, "NEAR", [{ decimal: 24, identifier: "NEAR.NEAR", value: "1" }]);
    await widget.connect("NEAR");

    owner = await names.openRegister();
    await names.register(name, { simulated: true });
    await expect(names.screen.getByRole("button", { name: `Use ${name}.near in this wallet` })).toBeVisible();
    expect(sent).toEqual([expect.stringContaining(`"new_account_id":"${name}.near"`)]);
  });
});

test.describe("real", () => {
  test.use({ funds: TEST_FUNDS["near-name"] });
  test.describe.configure({ mode: "serial" });

  const connect = async (widget: Widget) => {
    test.info().skip(!NAME, "Set E2E_NEAR_NAME to a name of the test wallet, or to a free one to register it for good");
    // A recording can end up in public, so it never shows what the test wallet holds
    if (process.env.E2E_VIDEO) {
      const balance = (value: string) => [{ decimal: 24, identifier: "NEAR.NEAR", value }];
      await fakeBalances(widget, "NEAR", balance("1"), await testWalletAddress(Chain.Near));
      await fakeBalances(widget, "NEAR", balance("0.1"), ACCOUNT);
    }
    await widget.open({
      chains: ["NEAR"],
      inputAsset: "NEAR.NEAR",
      modes: ["swap", "wallet"],
      outputAsset: "NEAR.NEAR",
    });
    await widget.connect("NEAR");
    return new NearNames(widget);
  };

  test("registers a name controlled only by the wallet's key", { tag: "@funds" }, async ({ widget }) => {
    test.info().skip(!!NAME && (await exists(ACCOUNT)), `${ACCOUNT} is already registered`);
    const names = await connect(widget);
    const owner = await testWalletAddress(Chain.Near);
    const before = await nearBalance();
    expect(await names.openRegister()).toBe(owner);
    await names.register(NAME);

    await expect.poll(() => exists(ACCOUNT), { timeout: 2 * 60_000 }).toBe(true);
    expect(await nearBalance(ACCOUNT)).toBe(REGISTRATION_DEPOSIT);

    // NEAR refunds what it held for the fee a few blocks later
    await expect
      .poll(async () => before - (await nearBalance()) - REGISTRATION_DEPOSIT, { timeout: 60_000 })
      .toBeLessThan(YOCTO / 100n);
  });

  test("uses the name, sends from it and goes back", { tag: "@funds" }, async ({ widget }) => {
    const names = await connect(widget);
    const owner = await testWalletAddress(Chain.Near);
    const send = new SendForm(widget);
    const transfer = async (from: string, to: string, amount: string) => {
      if (await send.screen.isVisible()) await send.screen.getByRole("button", { name: "Close" }).click();
      expect(await send.open("NEAR")).toBe(from);
      const before = await nearBalance(to);
      await send.fill({ amount, recipient: to });
      await send.confirm();
      await names.reportSent();
      await expect.poll(() => nearBalance(to), { timeout: 2 * 60_000 }).toBeGreaterThan(before);
    };

    await test.step("fund the name", () => transfer(owner, ACCOUNT, "0.05"));
    await test.step("switch to it", () => names.switchTo(NAME, `Now using ${ACCOUNT}`));
    // Sending to a hexadecimal address holds about 0.008 NEAR upfront, in case the network has to create it
    await test.step("send from it", () => transfer(ACCOUNT, owner, "0.04"));
    await test.step("go back", async () => {
      await names.switchBack();
      expect(await widget.openChainAction("NEAR", "Use a .near name")).toBe(owner);
    });
  });
});
