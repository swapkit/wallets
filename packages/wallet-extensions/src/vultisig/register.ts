import { registerErrorCodes } from "@swapkit/helpers";

declare module "@swapkit/helpers" {
  interface SwapKitErrorRegistry {
    wallet_vultisig_token_transfer_not_supported: 80401;
  }
}

registerErrorCodes({ wallet_vultisig_token_transfer_not_supported: 80401 });
