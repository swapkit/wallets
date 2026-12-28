import { expect, test } from "bun:test";
import * as sdkKeystore from "@swapkit/wallet-keystore";

import * as walletsKeystore from "../src/keystore";

test("the wallets keystore entry is the SDK keystore, not a second copy", () => {
  expect(Object.keys(walletsKeystore).sort()).toEqual(Object.keys(sdkKeystore).sort());
  expect(walletsKeystore.keystoreWallet).toBe(sdkKeystore.keystoreWallet);
  expect(walletsKeystore.createKeystoreWallet).toBe(sdkKeystore.createKeystoreWallet);
});
