import type { Chain } from "@swapkit/helpers";
import { type ChainDerivationOptions, derivationOptionsFor } from "../../../lib/derivation-presets";
import { hardwareStandardsToOffer, isDerivationSwitchingDevice } from "../../../lib/hardware-derivation";
import { useWalletsConfig } from "../../../swapkit-config-context";
import { useSwapKit } from "../../../swapkit-context";
import { type AddressPathCurrent, currentAddressPathSelection } from "../lib/address-path";

type AddressPathState = Pick<
  ReturnType<typeof useSwapKit>,
  "canSwitchKeystoreDerivation" | "connectedWallets" | "derivationPaths" | "forcedScriptTypes"
> &
  Pick<ReturnType<typeof useWalletsConfig>, "allowDerivationSelection">;

function switchableOptions(chain: Chain, state: AddressPathState) {
  const options = derivationOptionsFor(chain);
  if (!options) return null;

  if (state.canSwitchKeystoreDerivation(chain)) return { device: null, options };

  const device = state.connectedWallets.get(chain)?.walletType;
  if (!isDerivationSwitchingDevice(device)) return null;

  // Devices only switch between the standards they sign for: no custom path and no forced address format.
  const offered = hardwareStandardsToOffer(chain, device, state.allowDerivationSelection);
  const standards =
    offered.length > 0 || !options.slot ? offered : options.standards.filter(({ id }) => id === "default");
  if (standards.length === 0) return null;

  const deviceOptions: ChainDerivationOptions = { customPath: false, slot: options.slot, standards };

  return { device, options: deviceOptions };
}

export function getAddressPath(chain: Chain, state: AddressPathState) {
  if (!state.allowDerivationSelection) return null;

  const switchable = switchableOptions(chain, state);
  if (!switchable) return null;

  const current: AddressPathCurrent = {
    path: state.derivationPaths[chain],
    scriptType: state.forcedScriptTypes[chain],
  };
  const selection = currentAddressPathSelection(chain, current);

  return { ...switchable, current, selection };
}

export function useAddressPath(chain: Chain) {
  const swapKitState = useSwapKit();
  const { allowDerivationSelection } = useWalletsConfig();

  return getAddressPath(chain, { ...swapKitState, allowDerivationSelection });
}
