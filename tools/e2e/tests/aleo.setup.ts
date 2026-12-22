import { aleoAddressFromSeed, publicBalance } from "../src/aleo";
import { ensureFunds } from "../src/funding";
import { test as setup } from "../src/keystore-fixtures";

// Enough for the fees of many runs and the 0.5 ALEO the unshield test moves
setup("the wallet holds at least 2 public ALEO", async ({ widget }) => {
  const address = await aleoAddressFromSeed();
  await ensureFunds(widget, { asset: "ALEO.ALEO", balance: () => publicBalance(address), needed: 2_000_000n });
});
