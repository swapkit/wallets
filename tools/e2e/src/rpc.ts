import {
  applyWidgetSdkConfig,
  blockbookProvidersFromUrls,
  isBlockbookChain,
  isKnownChain,
  validBlockbookUrl,
} from "../../../packages/ui/src/react/lib/widget-sdk-config";

// The URL is never printed: it usually holds an access token
export function readChainUrls(prefix: string, isChain: (chain: string) => boolean, env = process.env) {
  const urls: Record<string, string> = {};
  for (const [name, url] of Object.entries(env)) {
    if (!(name.startsWith(prefix) && url)) continue;
    const chain = name.slice(prefix.length);
    if (!isChain(chain)) throw new Error(`${name}: ${chain} is not a chain this setting supports`);
    if (!validBlockbookUrl(url)) throw new Error(`${name} must be an http or https URL`);
    urls[chain] = url;
  }
  return urls;
}

const rpcUrls = readChainUrls("E2E_RPC_", isKnownChain);
const blockbookUrls = readChainUrls("E2E_BLOCKBOOK_", isBlockbookChain);
const ownNodes = [...Object.values(rpcUrls), ...Object.values(blockbookUrls)];

export const hideNodeUrls = (text: string) =>
  ownNodes.reduce((shown, url) => shown.replaceAll(url, "[own node]"), text);

// For the reads the suite makes itself, outside the widget
applyWidgetSdkConfig({ rpcUrls, utxoDataProviders: blockbookProvidersFromUrls(blockbookUrls) }, true);

// The widget only takes its own nodes in develop mode
export const NODE_SETTINGS =
  ownNodes.length > 0 ? { developMode: true, rpcUrls, utxoDataProviders: blockbookUrls } : {};
