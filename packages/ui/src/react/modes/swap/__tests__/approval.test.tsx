import { afterAll, expect, spyOn, test } from "bun:test";

import "../../../__tests__/setup-dom";

import { AssetValue } from "@swapkit/helpers";
import { type QuoteResponseRoute, SwapKitApi } from "@swapkit/helpers/api";
import * as modalModule from "../../../hooks/use-modal";
import * as sentry from "../../../sentry";
import { handleApprovalIfNeeded } from "../approval";

const modalSpy = spyOn(modalModule, "showModal").mockResolvedValue({ confirmed: true } as never);
const captureSpy = spyOn(sentry, "captureWidgetError").mockImplementation(() => undefined);
const rebuildError = Object.assign(new Error("Cannot build transaction"), { errorKey: "insufficientBalance" });
const rebuildSpy = spyOn(SwapKitApi, "getRouteWithTx").mockRejectedValue(rebuildError);

afterAll(() => {
  modalSpy.mockRestore();
  captureSpy.mockRestore();
  rebuildSpy.mockRestore();
});

test("a rebuild that fails after approval reaches the caller without being reported", async () => {
  const run = handleApprovalIfNeeded({
    addTransaction: () => undefined,
    approvalTx: { data: "0x", from: "0xsender", to: "0xtoken" },
    getRouteParams: { destinationAddress: "0xdest", routeId: "route-1", sourceAddress: "0xsender" },
    route: { providers: ["ONEINCH"], sellAmount: "1", sellAsset: "ETH.ETH" } as QuoteResponseRoute,
    sourceAsset: AssetValue.from({ asset: "ETH.ETH" }),
    wallet: { sendTransaction: async () => "0xhash" },
  });

  await expect(run).rejects.toBe(rebuildError);
  expect(captureSpy).not.toHaveBeenCalled();
});
