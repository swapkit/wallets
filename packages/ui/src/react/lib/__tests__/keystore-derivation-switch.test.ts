import { describe, expect, test } from "bun:test";
import { Chain, type DerivationPathArray, UTXOScriptType, WalletOption } from "@swapkit/helpers";
import { createSwapKitStore } from "../../create-swapkit-store";
import { chainsLeavingKeystore, keystoreChainSwitch } from "../keystore-derivation-switch";

const path = (...slots: number[]) => slots as unknown as DerivationPathArray;

function apply(store: ReturnType<typeof createSwapKitStore>, { state }: ReturnType<typeof keystoreChainSwitch>) {
  store.getState().setDerivationPaths(state.derivationPaths);
  store.getState().setForcedScriptTypes(state.forcedScriptTypes);
}

describe("keystoreChainSwitch", () => {
  test("builds a UTXO entry with the encoding the path implies, or the forced one", () => {
    expect(keystoreChainSwitch({ chain: Chain.Bitcoin, derivationPath: path(86, 0, 0, 0, 0) }).derivation).toEqual({
      [Chain.Bitcoin]: { derivationPath: path(86, 0, 0, 0, 0), scriptType: UTXOScriptType.P2TR },
    });

    const forced = { chain: Chain.Bitcoin, derivationPath: path(44, 0, 0, 0, 0), scriptType: UTXOScriptType.P2WPKH };
    expect(keystoreChainSwitch(forced).derivation).toEqual({
      [Chain.Bitcoin]: { derivationPath: path(44, 0, 0, 0, 0), scriptType: UTXOScriptType.P2WPKH },
    });

    expect(keystoreChainSwitch({ chain: Chain.Ethereum, derivationPath: path(44, 60, 0, 0, 3) }).derivation).toEqual({
      [Chain.Ethereum]: path(44, 60, 0, 0, 3),
    });
  });

  test("updates only the switched chain and clears its previous forced encoding", () => {
    const store = createSwapKitStore();
    store.getState().setDerivationPaths({ [Chain.Ethereum]: "m/44'/60'/0'/0/0" });

    apply(
      store,
      keystoreChainSwitch({
        chain: Chain.Bitcoin,
        derivationPath: path(44, 0, 0, 0, 0),
        scriptType: UTXOScriptType.P2WPKH,
      }),
    );
    expect(store.getState().forcedScriptTypes[Chain.Bitcoin]).toBe(UTXOScriptType.P2WPKH);

    apply(store, keystoreChainSwitch({ chain: Chain.Bitcoin, derivationPath: path(84, 0, 0, 0, 2) }));

    expect(store.getState().derivationPaths).toEqual({
      [Chain.Bitcoin]: "m/84'/0'/0'/0/2",
      [Chain.Ethereum]: "m/44'/60'/0'/0/0",
    });
    expect(store.getState().forcedScriptTypes[Chain.Bitcoin]).toBeUndefined();
  });
});

describe("stored keystores", () => {
  const fileA = { crypto: {}, meta: "a", version: 1 } as never;
  const fileB = { crypto: {}, meta: "b", version: 1 } as never;

  test("keep each chain on the file it was connected with", () => {
    const store = createSwapKitStore();
    store.getState().assignKeystore([Chain.Ethereum, Chain.Bitcoin], fileA);
    store.getState().assignKeystore([Chain.Bitcoin], fileB);

    expect(store.getState().keystores[Chain.Ethereum]).toBe(fileA);
    expect(store.getState().keystores[Chain.Bitcoin]).toBe(fileB);
  });

  test("drop only the chains another wallet takes over", () => {
    const store = createSwapKitStore();
    store.getState().assignKeystore([Chain.Ethereum, Chain.Bitcoin], fileA);
    store.getState().releaseKeystoreChains([Chain.Ethereum]);

    expect(store.getState().keystores).toEqual({ [Chain.Bitcoin]: fileA });
  });
});

describe("chainsLeavingKeystore", () => {
  test("keeps the chains another wallet did not take on the keystore", () => {
    const walletTypes: Partial<Record<Chain, string>> = {
      [Chain.Bitcoin]: WalletOption.KEYSTORE,
      [Chain.Ethereum]: WalletOption.OKX,
    };

    expect(chainsLeavingKeystore([Chain.Ethereum, Chain.Bitcoin], (chain) => walletTypes[chain])).toEqual([
      Chain.Ethereum,
    ]);
  });
});
