import { Chain } from "@swapkit/helpers";
import { assetBalance } from "../../src/balances";
import { testWalletAddress } from "../../src/chains/addresses";
import { expect, test } from "../../src/fixtures";
import { TEST_FUNDS } from "../../src/needed-funds";
import { NearNames } from "../../src/ui/near-name";
import { SendForm } from "../../src/ui/send";
import type { Widget } from "../../src/ui/widget";

const YOCTO = 10n ** 24n;
const NEEDED_TO_REGISTER = (7n * YOCTO) / 100n;
const NEEDED_TO_SEND_BACK = (48n * YOCTO) / 1_000n;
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

test("a name that is missing or belongs to another key can't be used", async ({ widget }) => {
  const names = new NearNames(widget);
  await widget.openWalletMode(["NEAR"]);
  await widget.connect("NEAR");

  await names.switchTo("swapkit-e2e-nobody-has-this", "swapkit-e2e-nobody-has-this.near doesn’t exist on NEAR");
  await names.switchTo("alice", "alice.near isn’t controlled by this wallet’s key");
  await names.switchTo("alice", "You used an incorrect password", "wrong password");
  expect(await widget.openChainAction("NEAR", "Use a .near name")).toBe(await testWalletAddress(Chain.Near));
});

test("a name that is taken is not registered", async ({ widget }) => {
  test.info().skip((await nearBalance()) < NEEDED_TO_REGISTER, "Missing funds: registering asks for 0.07 NEAR");
  const names = new NearNames(widget);
  await widget.openWalletMode(["NEAR"]);
  await widget.connect("NEAR");
  await names.openRegister();
  await names.nameField.fill("alice");
  await names.screen.getByRole("button", { name: "Register alice.near" }).click();
  await expect(names.screen.getByText("alice.near is already taken")).toBeVisible({ timeout: 60_000 });
});

test.describe("real", () => {
  test.use({ funds: TEST_FUNDS["near-name"] });
  test.describe.configure({ mode: "serial" });

  const connect = async (widget: Widget) => {
    test.info().skip(!NAME, "Set E2E_NEAR_NAME to a name of the test wallet, or to a free one to register it for good");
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
    // The API can take a minute to show a new balance, so the recording ends before waiting for it
    await widget.page.close();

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
    const before = await nearBalance();
    const send = new SendForm(widget);
    const transfer = async (from: string, to: string, amount: string) => {
      if (await send.screen.isVisible()) await send.screen.getByRole("button", { name: "Close" }).click();
      expect(await send.open("NEAR")).toBe(from);
      await send.fill({ amount, recipient: to });
      await send.confirm({ amount, recipient: to });
      await names.reportSent();
    };

    await test.step("fund the name", () => transfer(owner, ACCOUNT, "0.05"));
    // No wait unless the name was almost empty: the widget would still get the old balance and refuse to send
    await expect.poll(() => nearBalance(ACCOUNT), { timeout: 2 * 60_000 }).toBeGreaterThan(NEEDED_TO_SEND_BACK);
    await test.step("switch to it", () => names.switchTo(NAME, `Now using ${ACCOUNT}`));
    // Sending to a hexadecimal address holds about 0.008 NEAR upfront, in case the network has to create it
    await test.step("send from it", () => transfer(ACCOUNT, owner, "0.04"));
    await test.step("go back", async () => {
      await names.switchBack();
      expect(await widget.openChainAction("NEAR", "Use a .near name")).toBe(owner);
    });
    await widget.page.close();

    // 0.05 NEAR went out and 0.04 came back, so only 0.01 and the fees are missing
    const onlyFeesMissing = async () => {
      const missing = before - (await nearBalance());
      return missing > YOCTO / 100n && missing < (11n * YOCTO) / 1_000n;
    };
    await expect.poll(onlyFeesMissing, { timeout: 2 * 60_000 }).toBe(true);
  });
});
