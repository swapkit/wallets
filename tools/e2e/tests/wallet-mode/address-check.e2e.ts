import { Chain } from "@swapkit/helpers";
import { BUNDLED_WIDGET } from "../../src/env";
import { expect, test } from "../../src/fixtures";
import { SendForm } from "../../src/ui/send";
import { WalletMode } from "../../src/ui/wallet-mode";

test.beforeEach(() => {
  test.info().skip(!BUNDLED_WIDGET, "Run it with `bun run test:wallet-mode`, which bundles the widget first");
});

test("checking an address does not load the libraries of other chains", async ({ widget }) => {
  const mode = new WalletMode(widget);
  const send = new SendForm(widget);
  await widget.openWalletMode([Chain.Ethereum, Chain.Bitcoin]);
  await mode.connectAllChains();
  const address = await send.open("Bitcoin");
  await send.fill({ amount: "1" });
  await widget.page.waitForLoadState("networkidle");

  // Connecting already loaded what Bitcoin needs, so nothing is left to download
  const scripts: string[] = [];
  widget.page.on("request", (request) => {
    if (request.resourceType() === "script") scripts.push(request.url());
  });

  await send.fill({ amount: "1", recipient: address.slice(0, -1) });
  await expect(send.screen.getByRole("button", { name: "Check the address" })).toBeDisabled();
  await send.fill({ amount: "1", recipient: address });
  await expect(send.screen.getByText("Bitcoin address", { exact: true })).toBeVisible();
  expect(scripts).toEqual([]);
});
