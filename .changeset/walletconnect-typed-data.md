---
"@swapkit/wallets": minor
---

WalletConnect signs EIP-712 typed data on its EVM chains with `eth_signTypedData_v4`, so it can place and cancel NEAR limit orders there. A chain declares `typedData` only when the session granted that method, and the signature is refused unless it recovers to the connected address, so smart contract wallets such as Safe are not supported.

WalletConnect also picks the account of the exact chain from the session. Before, Ethereum could take the Optimism or Polygon account when the wallet listed it first with a different address.
