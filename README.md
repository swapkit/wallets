# SwapKit Wallets

Wallet connectors for the [SwapKit SDK](https://github.com/swapkit/sdk):
browser extensions, hardware devices, and mobile/protocol wallets, exposed
through a single `loadWallet` entry point and typed `SKWallets` registry.

## Packages

| Package | Contents |
| --- | --- |
| [`@swapkit/wallets`](packages/wallets) | aggregator: `loadWallet`, `SKWallets`/`SKWalletsSupportedChains` types, and connectors without their own package (keystore, tonconnect, xaman, radix, passkeys, ledger-wallet-provider, …) |
| [`@swapkit/wallet-extensions`](packages/wallet-extensions) | injected browser-extension providers (MetaMask/EVM, Keplr, Vultisig, Phantom, Petra, Noir Wallet, …) |
| [`@swapkit/wallet-hardware`](packages/wallet-hardware) | Ledger, Trezor, KeepKey — direct WebHID/WebUSB transports |
| [`@swapkit/wallet-mobile`](packages/wallet-mobile) | mobile wallet support |
| [`@swapkit/sdk`](packages/sdk) | batteries-included bundle re-exporting core, plugins, toolboxes, and wallets |

Each connector is a lazy-loaded subpath export — apps pull only the wallets
they use.

## Development

Requires [bun](https://bun.sh) — use the version pinned in
[`.github/workflows/ci.yml`](.github/workflows/ci.yml) to keep `bun.lock`
reproducible.

```bash
bun install
bun run build:ci     # build all packages + .d.ts generation
bun run type-check   # tsc across packages
bun test             # tests for every package except the widget
bun run test:ui      # widget tests
bun run lint         # biome check --fix
bun run lint:ci      # the check CI runs: fixes nothing, fails on warnings
bun run playground:vite-lite:start   # browser playground
```

## PR previews

Every PR into `develop` gets a preview of the widget studio: a bot comment on
the PR links it and says which commit it shows. Opening it needs a sign-in
from the reviewers group. PRs from authors without write access build only
after a writer comments `/gcbrun`. A closed PR's preview is removed within
the hour. The build config is
[`playgrounds/vite-lite/preview-build.yaml`](playgrounds/vite-lite/preview-build.yaml);
how it runs is in swapkit/devops, `infrastructure/widget/previews`.

## Adding a wallet

See [docs/adding-a-wallet.md](docs/adding-a-wallet.md) — covers the connector
module, registering the `WalletOption` and error codes through the
`@swapkit/helpers` extensible registries (no helpers release required), the
`loadWallet`/`SKWallets` wiring, and the gotchas.

## Releases

Versioning goes through [changesets](https://github.com/changesets/changesets):
every user-facing change ships a `.changeset/*.md` entry, and `@swapkit/*`
dependency bumps additionally need the generated changeset from
`bun generate:dep-changeset` (CI enforces it). Merges to `develop` roll up
into a "Version Packages" PR, and merging that versions the packages. They
publish to npm when that commit is promoted to `main`: the publish waits in the
`npm-publish` environment until a reviewer other than whoever pushed to `main`
approves it in the Actions run (reviewers and reasoning: devops
`infrastructure/widget/github/README.md`). Code review happens in the PR to
`main`, so npm and the production widget ship the same reviewed code.

## Deploying the widget

The widget (`@swapkit/ui`) deploys from three branches:

| Branch | Deploys to | How changes get there |
|---|---|---|
| `develop` | dev (`cdn-dev.swapkit.dev`) | Any merged PR |
| `staging` | stage (`cdn-stage.swapkit.dev`) | A PR from `develop`; CI must pass, no approval needed |
| `main` | prod (`cdn.swapkit.dev`) | A PR from `staging`; CI and one approval, then a dev lead approves the deploy in Cloud Build (`sk-ui-prod`) |

Only changes to the widget's build inputs start a deploy. Promote in order,
`develop` → `staging` → `main`, so every prod release has run on stage first.
Release branches accept rebase merges only.

The branch rules are managed with Terraform in `swapkit/devops`
(`infrastructure/widget/github`), and the build and deploy pipelines live next
to them in `infrastructure/widget/triggers`. Change the rules there, not in
the GitHub settings: the next Terraform apply reverts changes made in the UI.
