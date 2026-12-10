import { type Chain, type DerivationPathArray, type UTXOScriptType, WalletOption } from "@swapkit/helpers";
import type { KeystoreDerivationPathMap } from "@swapkit/wallet-keystore";
import { isUTXOChain, keystoreDerivationState, scriptTypeForPurpose } from "./derivation-presets";

export type KeystoreDerivationSwitch = {
  chain: Chain;
  derivationPath: DerivationPathArray;
  scriptType?: UTXOScriptType;
};

export function keystoreChainSwitch({ chain, derivationPath, scriptType }: KeystoreDerivationSwitch) {
  const entry = isUTXOChain(chain)
    ? { derivationPath, scriptType: scriptType ?? scriptTypeForPurpose(chain, derivationPath[0]) }
    : derivationPath;
  const derivation = { [chain]: entry } as KeystoreDerivationPathMap;

  return { derivation, state: keystoreDerivationState([chain], derivation) };
}

// A wallet may connect fewer chains than requested; the rest stay on the keystore.
export function chainsLeavingKeystore(chains: Chain[], walletTypeOf: (chain: Chain) => string | undefined) {
  return chains.filter((chain) => walletTypeOf(chain) !== WalletOption.KEYSTORE);
}
