---
"@swapkit/ui": patch
---

The hosted widget opens with a smaller download: Polkadot's libraries are only loaded when they are needed. Checking an address no longer loads the libraries of every other chain, so a valid address is not rejected because another chain's library failed to load. Quantus no longer stops a keystore wallet from connecting on pages that block WebAssembly, and the README explains what Aleo needs there.
