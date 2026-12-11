import { SignMessageView, VerifyMessageView } from "../components/message-signing-views";
import { canSignMessages, canVerifyMessages } from "../lib/message-signing";
import type { MoreAction } from "./types";

const GROUP = "Messages";

export const signMessageAction: MoreAction = {
  getRow: ({ chain, swapKitState }) =>
    canSignMessages(swapKitState.swapKit?.getWallet(chain))
      ? { sub: "Prove you own this address", title: "Sign message" }
      : null,
  group: GROUP,
  id: "sign-message",
  Screen: SignMessageView,
};

export const verifyMessageAction: MoreAction = {
  getRow: ({ chain }) =>
    canVerifyMessages(chain) ? { sub: "Check who signed a message", title: "Verify message" } : null,
  group: GROUP,
  id: "verify-message",
  Screen: VerifyMessageView,
};
