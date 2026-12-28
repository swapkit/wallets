# SwapKit Wallets

Wallet connectors for the SwapKit SDK, plus the widget (`@swapkit/ui`). Package
overview and release process: [README.md](README.md).

## Where code goes

| What | Where |
| --- | --- |
| Browser-extension wallet | `packages/wallet-extensions/src/<wallet>/` |
| Ledger, Trezor, KeepKey | `packages/wallet-hardware/src/<device>/` |
| `loadWallet`, wallet types, protocol wallets | `packages/wallets/src/` |
| Widget | `packages/ui/src/react/` |

`packages/ui` is developed here; the old `swapkit/ui` repository is deprecated.
To add a wallet, follow [docs/adding-a-wallet.md](docs/adding-a-wallet.md).

Inside the widget, imports go one way: `lib` → `hooks` → `components` → `modes`,
where each layer may import only from those before it. Logic without React
belongs in `lib`. A few older files break this; don't add more.

## Before writing code

- Search for an existing helper first, and extend it rather than writing a
  similar one.
- Keep the change to what the task needs. Unrelated cleanup goes in its own PR.
- Delete the code your change leaves unused.
- Don't grow files that are already over 400 lines: put new logic in its own module.

## Code

- Everything in the repository and on GitHub is in English.
- Comments are the exception: one line, only for a reason the code can't show.
- Avoid `any` and `as unknown as`. Fix a lint or type error instead of
  suppressing it.
- Throw `SwapKitError` with a specific code. Don't swallow errors.

## Tests

- Test what would hurt if it broke: signing, amounts, fees, addresses,
  derivation, state transitions, and fixed bugs.
- In the widget, test logic in `lib` and `hooks`. Don't test markup, class names,
  copy, or that a component renders.
- Prefer a few tests that fail for a real reason to many that restate the code.
- Never skip or loosen a test to get CI green.

## Handle with care

Mistakes here can lose user funds. Keep these changes small, cover them with
tests, and call them out in the PR:

- signing and transaction building in any connector
- hardware wallets, `packages/wallet-hardware`
- derivation paths and keystore handling
- amounts, fees and approvals in the widget

## Before finishing

```bash
bun run build:ci
bun run lint          # fixes what it can
bun run lint:ci       # what CI runs
bun run type-check
bun test
bun run test:ui
```

User-facing changes need a changeset (`bun changeset`), written for the people
who use the package. Bumping `@swapkit/*` versions also needs
`bun generate:dep-changeset`.

## Branches and pull requests

- Branch from `develop` with a descriptive name: `feature/`, `fix/`, `chore/`.
- The title is one line saying what the PR does.
- The description is at most four plain lines a non-developer can follow, plus
  the Linear task.
