# @swapkit/ui

React components, web component assets, and Widget Studio controls for embedding the SwapKit Widget.

The SwapKit Widget gives partners a ready-made swap experience backed by SwapKit's cross-chain API and wallet integrations. Use Widget Studio to configure and copy an embed snippet, or install this package when you want to render the widget directly in a React application.

## Documentation

- [Introduction](https://docs.swapkit.dev/swapkit-widget/introduction)
- [Creating your widget keys](https://docs.swapkit.dev/swapkit-widget/creating-your-widget-keys)
- [Widget Studio](https://docs.swapkit.dev/swapkit-widget/widget-studio)
- [Integrating SwapKit's Widget](https://docs.swapkit.dev/swapkit-widget/integrating-swapkits-widget)
- [Configuring in code](https://docs.swapkit.dev/swapkit-widget/configuring-in-code)

## Installation

```sh
bun add @swapkit/ui
```

or with npm:

```sh
npm install @swapkit/ui
```

## Recommended integration

Most partners should configure the widget in Widget Studio and copy the generated snippet. Studio handles theme tokens, default assets, wallet and chain filters, provider credentials, and the correct CDN URL.

If you are embedding without React, use the hosted web component:

```html
<script type="module" src="https://cdn.swapkit.dev/widget/latest/swapkit-widget.js"></script>

<swapkit-widget
  widget-id="YOUR_WIDGET_ID"
  widget-key="YOUR_WIDGET_KEY"
></swapkit-widget>
```

Create and manage widget keys in the SwapKit dashboard. Widget auth uses `widget-id` and `widget-key` together and is the recommended browser embed mode.

## React usage

Import the stylesheet once at your app root, then render `SwapKitWidget`.

```tsx
import { SwapKitWidget } from "@swapkit/ui/react";
import "@swapkit/ui/swapkit.css";

export function App() {
  return (
    <SwapKitWidget
      widgetId="YOUR_WIDGET_ID"
      widgetKey="YOUR_WIDGET_KEY"
    />
  );
}
```

### Theme tokens

Use the `theme` prop to customize the widget. Color values are HSL channels without the `hsl()` wrapper.

```tsx
<SwapKitWidget
  widgetId="YOUR_WIDGET_ID"
  widgetKey="YOUR_WIDGET_KEY"
  theme={{
    background: "220 18% 8%",
    surface: "220 14% 13%",
    accent: "155 86% 62%",
    primaryButton: "155 86% 62%",
    primaryButtonForeground: "220 18% 8%",
    warning: "32 95% 44%",
    radius: "0.5rem",
    fontFamily: 'ui-sans-serif, system-ui, sans-serif',
  }}
/>
```

Status colours (`success`, `warning`, `error`, `info`) take a single value each: the widget uses it for text and icons and derives the tinted background itself. The defaults are mid-tone colours that read on both light and dark backgrounds.

`colors` is still accepted as a deprecated alias for `theme` to avoid breaking existing embeds.

## Common props

| Prop | Type | Notes |
| --- | --- | --- |
| `widgetId` | `string` | Widget ID from the dashboard. Use with `widgetKey`. |
| `widgetKey` | `string` | Widget key from the dashboard. Use with `widgetId`. |
| `apiKey` | `string` | Alternative auth mode. Avoid exposing API keys in public browser embeds. |
| `apiBaseUrl` | `string` | Override the SwapKit API URL. Usually omitted in production. |
| `inputAsset` | `string` | Initial pay asset, for example `BTC.BTC`. |
| `outputAsset` | `string` | Initial receive asset, for example `ETH.USDT-0x...`. |
| `logoUrl` | `string` | URL for an optional integrator logo in the widget header. |
| `showLogo` | `boolean` | Shows the logo, defaulting to `true`. The “Powered by SwapKit” watermark remains visible when hidden. |
| `wallets` | `WalletConfig` | Restrict wallet options with an explicit list, `all`, `none`, include, or exclude. |
| `chains` | `ChainConfig` | Restrict supported chains with an explicit list, `all`, include, or exclude. |
| `theme` | `SwapKitThemeTokens` | Theme tokens for colors, radius, and font family. |
| `config` | `WidgetSdkConfig` | SDK wallet/provider credentials such as WalletConnect, Xaman, Radix, Trezor, Coinbase, Passkeys, and the Ledger Wallet Provider, plus the experimental Blockchair key and host and custom RPCs. |
| `developMode` | `boolean` | Enables development behavior. Omit in production. |
| `devApiUrl` | `string` | API URL used with `developMode`. |
| `showExperimentalWallets` | `boolean` | Shows wallets and chains that are still experimental, without dev mode. Omit in production. |
| `disableTelemetry` | `boolean` | Disables widget telemetry (Sentry). Use `disable-telemetry` on the web component. |
| `syncUrl` | `boolean` | Sync selected assets and amount to URL query params. |
| `allowDerivationSelection` | `boolean` | Opt into derivation controls in the connect flows. Off by default. Keystore connects gain a wallet index per chain, named BIP standards on Bitcoin, Litecoin, Ethereum, BSC, and Avalanche, and a custom path on those chains plus Solana; Ledger and Trezor connects gain a standard picker on Bitcoin, Litecoin, Ethereum, BSC and Avalanche. |

## Web component attributes

The web component accepts kebab-case equivalents for browser embeds:

```html
<swapkit-widget
  widget-id="YOUR_WIDGET_ID"
  widget-key="YOUR_WIDGET_KEY"
  allow-derivation-selection="true"
  input-asset="BTC.BTC"
  output-asset="ETH.USDT-0xdAC17F958D2EE523A2206206994597C13D831EC7"
  logo-url="https://example.com/logo.png"
  show-logo="false"
  wallets="METAMASK,WALLETCONNECT"
  chains="BTC,ETH,ARB,BASE"
  color-primary="220 18% 8%"
  color-secondary="220 14% 13%"
  color-accent="155 86% 62%"
  color-warning="32 95% 44%"
  border-radius="0.5rem"
  font-family="ui-sans-serif, system-ui, sans-serif"
></swapkit-widget>
```

Theme and config attributes are observed, so updating attributes at runtime re-renders the widget.

Add `sync-url` to read the selected assets and amount from the page URL (`input_asset`, `output_asset`, `amount`) and keep them in sync, so links can open the widget with a pair already selected.

Add `disable-telemetry` to stop the widget from sending error reports to SwapKit. Telemetry stays off for the rest of the page load even if the attribute is removed later.

## Web component events

The `<swapkit-widget>` element dispatches `CustomEvent`s (bubbling and composed) so the host page can react to what the widget is doing. Every `detail` carries `version: 1`.

| Event | `detail` | When |
| --- | --- | --- |
| `sk:wallet-connected` | `{ chains }` | A wallet connects, or the set of connected chains changes. |
| `sk:wallet-disconnected` | `{ chains: [] }` | The last wallet disconnects. |
| `sk:balances` | `{ balances: [{ chain, address, identifier, amount }] }` | Balances of the connected wallets load or change. `amount` is a decimal string in token units (`"1.5"`). Sent with an empty list after the last wallet disconnects. |
| `sk:quote` | `{ status, sellAsset?, buyAsset?, sellAmount?, expectedBuyAmount? }` | `status` is `idle`, `loading`, `ready` or `error` (failed or no routes). Amounts are sent on `ready`. Refreshing an unchanged quote does not emit `loading`. |
| `sk:tx-status` | `{ id, type, status, hash, chainId, sellAsset?, buyAsset?, sellAmount?, buyAmount? }` | A transaction is submitted (`pending`) or its status changes to `completed` or `failed`. On load, transactions still pending are emitted once; finished history is not replayed. |

```js
const widget = document.querySelector("swapkit-widget");
widget.addEventListener("sk:tx-status", (event) => {
  if (event.detail.status === "completed") celebrate();
});
```

The event detail types (`SwapKitWidgetEventMap`) are exported from `@swapkit/ui/react`, and importing them types `addEventListener` on HTML elements.

## Chain libraries and Content Security Policy

`chains` decides which chains users are offered. Every chain's library ships with the widget. Most are downloaded only when their chain is used, for example when a wallet connects it; a few shared ones load when the widget opens.

Aleo is the largest, about 13 MB, and needs WebAssembly. If your page sends a Content Security Policy, add `'wasm-unsafe-eval'` to `script-src` to offer it. With the hosted widget, also allow `data:` in `connect-src` if your policy limits it. Otherwise a keystore wallet connects the other chains and skips Aleo.

To leave Aleo out, use `chains-exclude="ALEO"`, or `chains={{ exclude: [Chain.Aleo] }}` in React.

## Slippage tolerance

The widget ships with a slippage tolerance control below the swap inputs: the
`0.25% / 1%` presets and a custom percentage between 0.25% and 50%, with **1%**
selected by default. The tolerance is sent as the `slippage` quote parameter,
in percent.

## Wallet provider configuration

Some wallets require provider credentials before they can connect. Prefer configuring these in Widget Studio so the generated snippet includes the correct `config` payload.

Example web component config:

```html
<swapkit-widget
  widget-id="YOUR_WIDGET_ID"
  widget-key="YOUR_WIDGET_KEY"
  config='{"apiKeys":{"walletConnectProjectId":"...","xaman":"..."}}'
></swapkit-widget>
```

Example React config:

```tsx
<SwapKitWidget
  widgetId="YOUR_WIDGET_ID"
  widgetKey="YOUR_WIDGET_KEY"
  config={{
    apiKeys: {
      walletConnectProjectId: "...",
      xaman: "...",
    },
  }}
/>
```

### Blockchair and custom RPCs

**Experimental.** `config` also takes a Blockchair API key (`apiKeys.blockchair`, used for UTXO balances, fees and broadcasts), a custom Blockchair host (`blockchairApiUrl`), a Blockfrost API key for Cardano (`apiKeys.blockfrost`, sent as `project_id` to your Cardano RPC or to the public Blockfrost endpoint), custom RPCs per chain (`rpcUrls`: one URL or a list) and Blockbook data providers for Bitcoin, Litecoin, Dogecoin and Dash (`utxoDataProviders`). Your RPCs are tried first, with the SDK's default RPCs kept as fallback. A chain with a Blockbook provider stops using Blockchair.

These fields work with or without develop mode, and are read once, when the widget loads: changing them afterwards takes effect on the next page load. In Widget Studio, turn on Developer Mode to show the "API keys & RPCs" section, and press Apply there to reload with your changes.

```html
<swapkit-widget
  widget-id="YOUR_WIDGET_ID"
  widget-key="YOUR_WIDGET_KEY"
  config='{"apiKeys":{"blockchair":"..."},"rpcUrls":{"ETH":"https://eth.example.com"},"utxoDataProviders":{"BTC":{"type":"blockbook","url":"https://btc.example.com"}}}'
></swapkit-widget>
```

Everything in `config` is visible to anyone using your widget. Use a domain-restricted key, or point `blockchairApiUrl` and your RPCs at a proxy that adds the secret server-side.

### Ledger

Ledger is offered two ways, both listed under **Hardware Wallets** and both
toggled independently:

- **Ledger** (`LEDGER`) talks to the device directly over WebHID/WebUSB and
  connects one chain per approval — the chain picker asks which one.
- **Ledger Wallet** (`LEDGER_WALLET_PROVIDER`) uses Ledger's own
  [Wallet Provider SDK](https://developers.ledger.com/docs/ledger-wallet-provider/overview)
  and connects every EVM chain it supports from a single approval, with no
  chain picker — one click connects the lot. It also works from mobile
  browsers (the SDK hands off to Ledger Live).

**Ledger Wallet is behind dev mode for now.** It is hidden — along with its
Studio configuration block — unless `developMode` is on (the widget prop, the
Studio's Developer settings toggle, or `SKConfig.envs.isDev`) or
`showExperimentalWallets` is set, where it is listed with a **DEV** badge. Production builds only show **Ledger**.

The SDK always runs against `production`, with its floating Ledger button
hidden and its UI mounted into `<body>` — none of that is configurable. It also
works without configuration at all (Ledger's shared default API key). Set your
own credentials under `integrations.ledgerWalletProvider`:

```tsx
<SwapKitWidget
  widgetId="YOUR_WIDGET_ID"
  widgetKey="YOUR_WIDGET_KEY"
  config={{
    integrations: {
      ledgerWalletProvider: {
        apiKey: "...",
        dAppIdentifier: "...",
      },
    },
  }}
/>
```

The SDK needs WebHID or Web Bluetooth in the document. Desktop Firefox and
Safari have neither, and a cross-origin iframe only gets them when the embedder
grants `allow="hid; bluetooth"` — the widget explains this in the connect error
when the SDK cannot start.

## Wallet connection without the widget

A page that needs wallet connection but no swap form can open `WalletConnectDialog` and call `useSwapKit` without rendering `SwapKitWidget`. Both rely on providers that the widget normally renders, so wrap the page in the same providers, in the same order:

```tsx
import { SKConfig } from "@swapkit/helpers";
import {
  ALL_WALLET_OPTIONS,
  ModalSpawner,
  showModal,
  SwapKitConfigProvider,
  SwapKitQueryClientProvider,
  SwapKitThemeProvider,
  SwapKitToaster,
  SwapKitTooltipProvider,
  useSwapKit,
  WalletConnectDialog,
} from "@swapkit/ui/react";
import "@swapkit/ui/swapkit.css";
import { type ReactNode, useEffect } from "react";

SKConfig.setWidgetId("YOUR_WIDGET_ID");
SKConfig.setWidgetKey("YOUR_WIDGET_KEY");

const theme = { accent: "155 86% 62%", background: "220 18% 8%" };

function SwapKitLoader() {
  const { loadSwapKit } = useSwapKit();

  useEffect(() => {
    loadSwapKit({ walletOptions: ALL_WALLET_OPTIONS }).catch((error: unknown) => {
      console.error("[SwapKit] Failed to load the SDK:", error);
    });
  }, [loadSwapKit]);

  return null;
}

export function SwapKitProviders({ children }: { children: ReactNode }) {
  return (
    <SwapKitQueryClientProvider>
      <SwapKitConfigProvider wallets="all">
        <SwapKitThemeProvider theme={theme}>
          <SwapKitTooltipProvider delayDuration={500}>
            {children}
            <SwapKitToaster position="bottom-right" />
            <ModalSpawner />
            <SwapKitLoader />
          </SwapKitTooltipProvider>
        </SwapKitThemeProvider>
      </SwapKitConfigProvider>
    </SwapKitQueryClientProvider>
  );
}

export function ConnectWalletButton() {
  const { isWalletConnected } = useSwapKit();

  return (
    <button disabled={isWalletConnected} onClick={() => void showModal(<WalletConnectDialog />)} type="button">
      {isWalletConnected ? "Wallet connected" : "Connect wallet"}
    </button>
  );
}

export function App() {
  return (
    <SwapKitProviders>
      <ConnectWalletButton />
    </SwapKitProviders>
  );
}
```

| Provider | What it does |
| --- | --- |
| `SwapKitQueryClientProvider` | Holds the widget's query client and API config. Without it, `useSwapKit` and the dialog throw `useSwapKitQueryClient must be used inside <SwapKitWidget>`. |
| `SwapKitConfigProvider` | Takes the widget's `wallets`, `chains`, `showExperimentalWallets` and `allowDerivationSelection` props and filters the dialog's wallet list with them. Outside it, the dialog lists every wallet, including ones that are experimental or missing their credentials. |
| `SwapKitThemeProvider` | Takes the same tokens as the widget's `theme` prop and applies them to dialogs, tooltips and toasts. |
| `SwapKitTooltipProvider` | Provides the dialog's tooltips. Without it, opening the dialog throws. |
| `SwapKitToaster` | Shows the toasts that the dialog and `useSwapKit` send, such as connection errors. |
| `ModalSpawner` | Renders the dialogs opened with `showModal`. |

`SwapKitWidget` sets `SKConfig` from its auth and `config` props and calls `loadSwapKit` when it mounts. On a host page, do both yourself: set credentials with `SKConfig` from `@swapkit/helpers`, using the version `@swapkit/ui` depends on so the page has a single copy, then call `loadSwapKit` with the wallets to offer. A repeated call with the same config, such as a remount or a second StrictMode effect, returns the client already loaded, with its connected wallet, and calls made at the same time share one load. A call with a different config builds a new client and disconnects the wallet, so `useSwapKit` reports no wallet until one is connected again. The widget's URL sync adapter, error boundary and mode switcher are not needed for the dialog.

Telemetry runs as it does in the widget: in production builds on non-local hosts, the first wallet connection attempt, failed API request or other reported error starts SwapKit's Sentry client. To opt out, as the widget's `disableTelemetry` prop does, call `disableTelemetry()` from `@swapkit/ui/react` before rendering the providers, for example next to the `SKConfig` calls. It turns telemetry off for the whole page until the page reloads.

Limits:

- One widget runtime per page. The connected wallet, the dialog queue and `SKConfig` are shared across the page, so render this provider tree or `SwapKitWidget`, not both. The widget mounts its own `ModalSpawner` and toaster, and every dialog and toast would appear twice.
- Without `SwapKitThemeProvider`, dialogs, tooltips and toasts use the default theme from `swapkit.css`. The provider does not style the host page's own elements.

## Widget Studio controls

This package also exports the Studio controls used by the playground and hosted Studio.

```tsx
import { SwapKitWidgetControls, useSwapKitWidgetControlsForm } from "@swapkit/ui/react/controls";
```

Use these only when building or extending Studio-like tooling. Normal partner embeds should use the generated snippet or `SwapKitWidget`.

## Local development

From the repository root:

```sh
bun install
bun run playground:vite-lite dev
```

Package commands:

```sh
bun --cwd packages/ui run type-check
bun --cwd packages/ui run build
```

The Vite playground aliases React source for hot reload, but serves the package stylesheet and standalone widget assets from `packages/ui/dist`. Rebuild `packages/ui` after changes that affect generated CSS or the standalone web component.

## Exports

- `@swapkit/ui/react` - React widget, composable components, hooks, and types.
- `@swapkit/ui/react/controls` - Widget Studio controls.
- `@swapkit/ui/swapkit.css` - Widget stylesheet for React consumers.
- CDN web component - `https://cdn.swapkit.dev/widget/latest/swapkit-widget.js`.
