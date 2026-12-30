import { beforeEach, describe, expect, spyOn, test } from "bun:test";
import { Scope } from "@sentry/react";
import { SKConfig, SwapKitError } from "@swapkit/helpers";

import { sanitizeEvent } from "../sanitize";
import {
  installFakeSentryClient,
  loadFreshSentry,
  loadInitialisedSentry,
  type SentryModule,
  TEST_DSN,
} from "./fake-sentry-client";

const fakeSentry = installFakeSentryClient();

// ────────────────────────────────────────────────────────────
// 1. sanitizeEvent
// ────────────────────────────────────────────────────────────
describe("sanitizeEvent", () => {
  describe("hex string redaction", () => {
    test("replaces a 64-char hex string in extras with [REDACTED]", () => {
      const hexString = "a".repeat(64);
      const event = { extra: { normalField: "hello", txHash: hexString } } as any;

      const result = sanitizeEvent(event);

      expect(result.extra?.txHash).toBe(hexString); // tx hashes are fine — they're public
      // But a hex string that looks like a private key should be redacted
      const privateKeyHex = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
      const eventWithKey = { extra: { key: privateKeyHex, status: 200 } } as any;

      const resultWithKey = sanitizeEvent(eventWithKey);
      // A standalone 64-char hex that is NOT a known-safe field should be redacted
      expect(resultWithKey.extra?.key).toBe("[REDACTED]");
      expect(resultWithKey.extra?.status).toBe(200);
    });
  });

  describe("seed phrase redaction", () => {
    test("strips mnemonic key from contexts (sensitive key takes priority)", () => {
      const seedPhrase = "abandon ability able about above absent absorb abstract absurd abuse access accident";
      const event = { contexts: { wallet: { mnemonic: seedPhrase } } } as any;

      const result = sanitizeEvent(event);

      expect(result.contexts?.wallet?.mnemonic).toBeUndefined();
    });

    test("redacts a 12-word seed phrase in a non-sensitive extra key", () => {
      const seedPhrase = "abandon ability able about above absent absorb abstract absurd abuse access accident";
      const event = { extra: { debugLog: seedPhrase } } as any;

      const result = sanitizeEvent(event);

      expect(result.extra?.debugLog).toBe("[REDACTED]");
    });
  });

  describe("sensitive key stripping", () => {
    test("strips keys named privateKey, mnemonic, seed, password from extras", () => {
      const event = {
        extra: {
          mnemonic: "word1 word2 word3",
          password: "secret123",
          privateKey: "0xdeadbeef",
          safeField: "keep-me",
          seed: "someseeddata",
        },
      } as any;

      const result = sanitizeEvent(event);

      expect(result.extra?.privateKey).toBeUndefined();
      expect(result.extra?.mnemonic).toBeUndefined();
      expect(result.extra?.seed).toBeUndefined();
      expect(result.extra?.password).toBeUndefined();
      expect(result.extra?.safeField).toBe("keep-me");
    });
  });

  describe("passthrough of normal data", () => {
    test("normal error data (endpoint, status code, chain name) passes through unchanged", () => {
      const event = {
        extra: { chain: "ETH", endpoint: "/api/quote", errorMessage: "Internal Server Error", statusCode: 500 },
      } as any;

      const result = sanitizeEvent(event);

      expect(result.extra?.endpoint).toBe("/api/quote");
      expect(result.extra?.statusCode).toBe(500);
      expect(result.extra?.chain).toBe("ETH");
      expect(result.extra?.errorMessage).toBe("Internal Server Error");
    });
  });
});

describe("sanitizeEvent: wallet addresses", () => {
  const scrub = (value: string) => sanitizeEvent({ exception: { values: [{ value }] } }).exception?.values?.[0]?.value;

  test("hides addresses in API error bodies and messages but keeps the asset and amount", () => {
    const value = scrub(
      'insufficientBalance: {"data":{"chain":"BTC.BTC","amount":"2","address":"bc1qdzhz7r00ct7jdc2xgez8tfvmnwp34jfn99erk4"},"message":"Insufficient balance for asset BTC.BTC amount 2 address bc1qdzhz7r00ct7jdc2xgez8tfvmnwp34jfn99erk4"}',
    );

    expect(value).not.toContain("bc1qdzhz7r00");
    expect(value).toContain('"address":"[ADDRESS]"');
    expect(value).toContain("BTC.BTC amount 2 address [ADDRESS]");
  });

  test("hides the address in ethers argument errors", () => {
    const value = scrub(
      'invalid address (argument="address", value="txaa4eanxisszvg44bvwsrhuvchtadppn6", code=INVALID_ARGUMENT)',
    );

    expect(value).toBe('invalid address (argument="address", value="[ADDRESS]", code=INVALID_ARGUMENT)');
  });

  test("keeps token contract addresses inside asset identifiers", () => {
    const value = scrub("No routes found for ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7 -> BTC.BTC");

    expect(value).toContain("ETH.USDT-0xdAC17F958D2ee523a2206206994597C13D831ec7");
  });

  test("hides address fields in extras", () => {
    const event = sanitizeEvent({
      extra: { sellAsset: "BTC.BTC", sender: "bc1qhpr6mmrta692743xevyg0agd66r9rq592glgny" },
    });

    expect(event.extra).toEqual({ sellAsset: "BTC.BTC", sender: "[ADDRESS]" });
  });

  test("hides address fields with a longer name", () => {
    const event = sanitizeEvent({
      extra: {
        recipient_address: "bc1qhpr6mmrta692743xevyg0agd66r9rq592glgny",
        sourceAddress: "0xabc",
        toAsset: "ETH.ETH",
      },
    });

    expect(event.extra).toEqual({ recipient_address: "[ADDRESS]", sourceAddress: "[ADDRESS]", toAsset: "ETH.ETH" });
  });
});

describe("sanitizeEvent: URLs", () => {
  const reduce = (message: string) => sanitizeEvent({ message } as any).message;

  test("reduces a URL to its host and drops path, query and userinfo", () => {
    expect(reduce("https://rpc.example.com/v2/PATHTOKEN")).toBe("https://rpc.example.com/[REDACTED]");
    expect(reduce("https://api.example.com/q?apiKey=QUERYTOKEN&x=1")).toBe("https://api.example.com/[REDACTED]");
    expect(reduce("https://alice:USERINFO@rpc.example.com/")).toBe("https://rpc.example.com/[REDACTED]");
    expect(reduce("https://api.swapkit.dev/")).toBe("https://api.swapkit.dev");
  });

  test("consumes parentheses and brackets up to the next whitespace", () => {
    expect(reduce("https://rpc.example.com/v1/(PARENS)/more")).toBe("https://rpc.example.com/[REDACTED]");
    expect(reduce("https://rpc.example.com/v1/[SQUARE]/more")).toBe("https://rpc.example.com/[REDACTED]");
    expect(reduce("https://bob:p[BRK]w@rpc.example.com/v1/PATH")).toBe("https://rpc.example.com/[REDACTED]");
  });

  test("reduces bracketed IPv6 hosts and ws/wss URLs", () => {
    expect(reduce("https://carol:IPV6USER@[2001:db8::1]:8545/IPV6PATH")).toBe("https://[2001:db8::1]:8545/[REDACTED]");
    expect(reduce("ws://ws.example.com/WSTOKEN")).toBe("ws://ws.example.com/[REDACTED]");
    expect(reduce("wss://[::1]/WSSTOKEN")).toBe("wss://[::1]/[REDACTED]");
  });

  test("outputs only the marker when the URL cannot be parsed", () => {
    expect(reduce("connect to https://user:pass@ failed")).toBe("connect to [REDACTED] failed");
  });

  test("reduces URLs inside sentences in every scrubbed field", () => {
    const rpc = "https://eth-mainnet.g.alchemy.com/v2/SECRETKEY";
    const event = {
      breadcrumbs: [
        { category: "fetch", data: { nested: { endpoints: [rpc] }, url: rpc } },
        { category: "console", message: `could not detect network (url=${rpc}) retrying` },
      ],
      exception: { values: [{ value: `request to ${rpc} failed` }] },
      extra: { detail: `see ${rpc}` },
    } as any;

    const result = sanitizeEvent(event);

    expect(result.breadcrumbs[0].data.url).toBe("https://eth-mainnet.g.alchemy.com/[REDACTED]");
    expect(result.breadcrumbs[1].message).toBe(
      "could not detect network (url=https://eth-mainnet.g.alchemy.com/[REDACTED] retrying",
    );
    expect(result.exception.values[0].value).toBe("request to https://eth-mainnet.g.alchemy.com/[REDACTED] failed");
    expect(JSON.stringify(result)).not.toContain("SECRETKEY");
  });

  test("still redacts a seed phrase and a 64-hex key next to a URL", () => {
    const seedPhrase = "abandon ability able about above absent absorb abstract absurd abuse access accident";
    const hexKey = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

    expect(reduce(`https://rpc.example.com/v1/${seedPhrase}`)).toBe("https://rpc.example.com/[REDACTED]");
    expect(reduce(`https://rpc.example.com/v1 ${hexKey}`)).toBe("https://rpc.example.com/[REDACTED] [REDACTED]");
  });
});

// ────────────────────────────────────────────────────────────
// 2. captureWidgetError
// ────────────────────────────────────────────────────────────
describe("captureWidgetError", () => {
  let sentry: SentryModule;

  beforeEach(async () => {
    sentry = await loadInitialisedSentry();
  });

  test("reports the error with tags for its category and custom tags", () => {
    const error = new Error("test");

    sentry.captureWidgetError(error, { category: "api", tags: { endpoint: "quote" } });

    expect(fakeSentry.captureException).toHaveBeenCalledTimes(1);
    const { exception, scopeData } = fakeSentry.captured();
    expect(exception).toBe(error);
    expect(scopeData?.tags.category).toBe("api");
    expect(scopeData?.tags.endpoint).toBe("quote");
  });

  test("wraps non-Error values in new Error(String(value))", () => {
    sentry.captureWidgetError("string error", { category: "api" });

    expect(fakeSentry.captureException).toHaveBeenCalledTimes(1);
    const { exception } = fakeSentry.captured();
    expect(exception).toBeInstanceOf(Error);
    expect((exception as Error).message).toBe("string error");
  });

  test("reports the reason a wallet gives when it throws a plain object", () => {
    sentry.captureWidgetError({ code: -32000, message: "Session expired" }, { category: "transaction" });

    expect((fakeSentry.captured().exception as Error).message).toBe("code -32000: Session expired");
  });

  test("adds the reason behind an SDK error, without the signed transaction or the address", () => {
    const reason = {
      code: "CONTRACT_VALIDATE_ERROR",
      message: "account [TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t] does not exist",
      transaction: { signature: ["deadbeef"] },
    };
    const error = new SwapKitError("toolbox_tron_broadcast_failed", { error: reason });

    sentry.captureWidgetError(error, { category: "transaction" });

    const { exception, scopeData } = fakeSentry.captured();
    expect(exception).toBe(error);
    expect(scopeData?.extra.causes).toEqual(["code CONTRACT_VALIDATE_ERROR: account [[REDACTED]] does not exist"]);
  });

  test.each([
    ["a TON address", "wallet EQBuDCJpv15lrgC-MPsWBaSqR4fSF94nkmAxzlta-QTfQA0p is not active", "EQBuDCJpv15lrgC"],
    ["a base64 transaction", "bad tx AbC/dEf+ghIJkl/MNop+QRst/UVwx+yz01/2345+6789==", "AbC/dEf"],
    [
      "a seed phrase that crosses the length limit",
      `${"x. ".repeat(90)}abandon ability able about above absent absorb abstract absurd abuse access accident`,
      "abandon",
    ],
  ])("leaves out %s from the reason", (_, message, secret) => {
    sentry.captureWidgetError({ message }, { category: "wallet" });

    const reported = (fakeSentry.captured().exception as Error).message;
    expect(reported).toContain("[REDACTED]");
    expect(reported).not.toContain(secret);
  });

  test("cleans the code of an error but keeps SDK error keys readable", () => {
    const error = { code: "0x52908400098527886E0F7030069857D2E4169EE7", message: "toolbox_tron_broadcast_failed" };

    sentry.captureWidgetError(error, { category: "wallet" });

    expect((fakeSentry.captured().exception as Error).message).toBe("code [REDACTED]: toolbox_tron_broadcast_failed");
  });

  describe("supports all 5 categories", () => {
    const categories = ["ui", "api", "wallet", "transaction", "data"] as const;

    for (const category of categories) {
      test(`accepts category '${category}'`, () => {
        sentry.captureWidgetError(new Error(`${category} error`), { category });

        expect(fakeSentry.captureException).toHaveBeenCalledTimes(1);
        expect(fakeSentry.captured().scopeData?.tags.category).toBe(category);
      });
    }
  });
});

// ────────────────────────────────────────────────────────────
// 3. setSentryContext
// ────────────────────────────────────────────────────────────
describe("invalid API key reporting", () => {
  const apiError = (errorKey: string, status: number) =>
    Object.assign(new Error(errorKey), { errorKey, info: { status } });

  test("reports one warning per page load with the page host instead of an error per request", async () => {
    Object.defineProperty(globalThis, "location", { configurable: true, value: new URL("https://partner.example/") });
    const sentry = await loadInitialisedSentry();

    sentry.captureWidgetError(apiError("helpers_invalid_response", 403), {
      category: "data",
      tags: { endpoint: "price" },
    });
    sentry.captureWidgetError(apiError("apiKeyInvalid", 401), { category: "api", tags: { endpoint: "swapTo" } });
    sentry.captureWidgetError(apiError("unauthorized", 401), { category: "api" });
    Reflect.deleteProperty(globalThis, "location");

    expect(fakeSentry.captureException).not.toHaveBeenCalled();
    expect(fakeSentry.captureMessage).toHaveBeenCalledTimes(1);
    const [message, level, , scope] = fakeSentry.captureMessage.mock.calls[0] ?? [];
    expect(message).toBe("Invalid SwapKit API key: partner.example");
    expect(level).toBe("warning");
    expect(scope?.getScopeData().tags).toEqual({
      endpoint: "price",
      package: "@swapkit/ui",
      page_host: "partner.example",
    });
    expect(scope?.getScopeData().fingerprint).toEqual(["invalid-api-key", "partner.example"]);
  });

  test("keeps reporting other 403 errors as errors", async () => {
    const sentry = await loadInitialisedSentry();

    sentry.captureWidgetError(apiError("swapSizeExceeded", 403), { category: "api" });

    expect(fakeSentry.captureException).toHaveBeenCalledTimes(1);
    expect(fakeSentry.captureMessage).not.toHaveBeenCalled();
  });
});

describe("errors the user causes in their wallet", () => {
  const withFields = (message: string, fields: Record<string, unknown>) => Object.assign(new Error(message), fields);

  test("are not reported, based on their codes and keys", async () => {
    const sentry = await loadInitialisedSentry();
    const modalClosed = withFields("closed", { name: "ModalClosedError" });

    sentry.captureWidgetError(withFields("rejected", { code: "ACTION_REJECTED" }), { category: "transaction" });
    sentry.captureWidgetError(withFields("rejected", { errorKey: "wallet_connection_rejected_by_user" }), {
      category: "wallet",
    });
    sentry.captureWidgetError(withFields("missing", { errorKey: "wallet_phantom_not_found" }), { category: "wallet" });
    sentry.captureWidgetError(withFields("no provider", { argument: "ethereum", code: "INVALID_ARGUMENT" }), {
      category: "wallet",
    });
    sentry.captureWidgetError(new Error("Failed to connect", { cause: modalClosed }), { category: "wallet" });

    expect(fakeSentry.captureException).not.toHaveBeenCalled();
  });

  test("an installed wallet that injects no usable provider for the request is reported", async () => {
    const sentry = await loadInitialisedSentry();
    const malformed = withFields("invalid EIP-1193 provider", {
      argument: "ethereum",
      code: "INVALID_ARGUMENT",
      value: { ethereum: {}, solana: {} },
    });

    const withoutChains = withFields("missing chains", {
      errorKey: "wallet_provider_not_found",
      info: { chains: ["BTC"], injected: ["ethereum", "solana"] },
    });

    sentry.captureWidgetError(malformed, { category: "wallet" });
    sentry.captureWidgetError(withoutChains, { category: "wallet" });

    expect(fakeSentry.captureException).toHaveBeenCalledTimes(2);
  });

  test("other wallet errors, including a request already pending in the wallet, are still reported", async () => {
    const sentry = await loadInitialisedSentry();

    sentry.captureWidgetError(new Error("User rejected the request"), { category: "wallet" });
    sentry.captureWidgetError(withFields("could not coalesce error", { error: { code: -32002 } }), {
      category: "wallet",
    });

    expect(fakeSentry.captureException).toHaveBeenCalledTimes(2);
  });
});

describe("setSentryContext", () => {
  let sentry: SentryModule;

  beforeEach(async () => {
    sentry = await loadInitialisedSentry();
  });

  test("attaches the 'swapkit' context and wallet tags to later reports", () => {
    sentry.setSentryContext({ connectedChains: ["ETH", "BTC"], walletType: "METAMASK" });
    sentry.captureWidgetError(new Error("after context"), { category: "wallet" });

    const { scopeData } = fakeSentry.captured();
    expect(scopeData?.contexts.swapkit).toEqual({ connectedChains: ["ETH", "BTC"], walletType: "METAMASK" });
    expect(scopeData?.tags.walletType).toBe("METAMASK");
  });

  test("does not set undefined values as tags", () => {
    sentry.setSentryContext({ connectedChains: ["ETH"], walletType: undefined });
    sentry.captureWidgetError(new Error("after context"), { category: "wallet" });

    const { scopeData } = fakeSentry.captured();
    expect(scopeData?.tags.connectedChains).toBe("ETH");
    expect(scopeData?.tags).not.toHaveProperty("walletType");
  });
});

// ────────────────────────────────────────────────────────────
// 4. initSentry
// ────────────────────────────────────────────────────────────
describe("initSentry", () => {
  test("builds no client and reports nothing outside a telemetry environment", async () => {
    fakeSentry.telemetryEnvironment = false;
    const sentry = await loadFreshSentry();

    sentry.initSentry({ dsn: TEST_DSN });
    sentry.captureWidgetError(new Error("local error"), { category: "ui" });
    sentry.setSentryContext({ walletType: "METAMASK" });
    sentry.addSentryBreadcrumb("local breadcrumb", "test");

    expect(fakeSentry.clientOptions).toHaveLength(0);
    expect(fakeSentry.captureException).not.toHaveBeenCalled();
  });

  test("builds the client with the given DSN and sanitises events before sending", async () => {
    const { initSentry } = await loadFreshSentry();

    initSentry({ dsn: TEST_DSN });

    expect(fakeSentry.clientOptions).toHaveLength(1);
    expect(fakeSentry.init).toHaveBeenCalledTimes(1);
    const options = fakeSentry.clientOptions[0];
    expect(options?.dsn).toBe(TEST_DSN);

    const sent = await options?.beforeSend?.({ extra: { privateKey: "0xdeadbeef", status: 200 }, type: undefined }, {});
    expect(sent?.extra).toEqual({ status: 200 });
  });

  test("reports events as development while dev mode is on", async () => {
    const { initSentry } = await loadFreshSentry();
    initSentry({ dsn: TEST_DSN });
    const beforeSend = fakeSentry.clientOptions[0]?.beforeSend;

    const prod = await beforeSend?.({ environment: "production", type: undefined }, {});
    expect(prod?.environment).toBe("production");

    SKConfig.setEnv("isDev", true);
    try {
      const dev = await beforeSend?.({ environment: "production", type: undefined }, {});
      expect(dev?.environment).toBe("development");
    } finally {
      SKConfig.setEnv("isDev", false);
    }
  });

  test("tags reports with the page hostname only", async () => {
    Object.defineProperty(globalThis, "location", {
      configurable: true,
      value: new URL("https://app.partner.example/swap?address=0xabc#top"),
    });
    const sentry = await loadInitialisedSentry();
    Reflect.deleteProperty(globalThis, "location");

    sentry.captureWidgetError(new Error("boom"), { category: "ui" });

    const { scopeData } = fakeSentry.captured();
    expect(scopeData?.tags.page_host).toBe("app.partner.example");
    expect(JSON.stringify(scopeData)).not.toContain("0xabc");
  });

  test("names the release without a slash, which Sentry would reject", async () => {
    const { initSentry } = await loadFreshSentry();

    initSentry({ dsn: TEST_DSN });

    expect(fakeSentry.clientOptions[0]?.release).toMatch(/^swapkit-widget(@|$)/);
    expect(fakeSentry.clientOptions[0]?.release).not.toContain("/");
  });

  test("calling initSentry twice only builds one client (guard check)", async () => {
    const { initSentry } = await loadFreshSentry();

    initSentry({ dsn: TEST_DSN });
    initSentry({ dsn: "https://other@sentry.invalid/2" });

    expect(fakeSentry.clientOptions).toHaveLength(1);
    expect(fakeSentry.clientOptions[0]?.dsn).toBe(TEST_DSN);
  });
});

describe("rate limit reporting", () => {
  const fetched = (url: string, status: number) =>
    ({ fetchData: { method: "GET", url }, response: { status }, startTimestamp: 0 }) as never;

  test("reports a 429 once per host with only the host", async () => {
    const { initSentry } = await loadFreshSentry();
    initSentry({ dsn: TEST_DSN });
    const [onFetch] = fakeSentry.fetchHandlers;

    onFetch?.(fetched("https://rpc.example.com/v2/SECRET?key=SECRET", 429));
    onFetch?.(fetched("https://rpc.example.com/other", 429));

    expect(fakeSentry.captureMessage).toHaveBeenCalledTimes(1);
    const [message, level, , scope] = fakeSentry.captureMessage.mock.calls[0] ?? [];
    expect(message).toBe("Rate limited (HTTP 429): rpc.example.com");
    expect(level).toBe("warning");
    expect(scope?.getScopeData().tags.host).toBe("rpc.example.com");
    expect(scope?.getScopeData().fingerprint).toEqual(["rate-limited", "rpc.example.com"]);
    expect(JSON.stringify(scope?.getScopeData())).not.toContain("SECRET");
  });

  test("reports a 429 without the widget scope's breadcrumbs, contexts or extras", async () => {
    const sentry = await loadFreshSentry();
    sentry.initSentry({ dsn: TEST_DSN });
    const setContext = spyOn(Scope.prototype, "setContext");

    sentry.addSentryBreadcrumb("User initiated swap", "swap", { sellAmount: "1.5", sellAsset: "ETH.ETH" });
    sentry.setSentryContext({ routeId: "route-1", walletType: "METAMASK" });
    const widgetScope = setContext.mock.contexts[0] as Scope;
    setContext.mockRestore();
    widgetScope.setExtra("sellAmount", "1.5");
    expect(widgetScope.getScopeData().breadcrumbs).toHaveLength(1);
    fakeSentry.fetchHandlers[0]?.(fetched("https://rpc.example.com/", 429));

    const [, , , scope] = fakeSentry.captureMessage.mock.calls[0] ?? [];
    const data = scope?.getScopeData();
    expect(data?.tags).toEqual({ host: "rpc.example.com", package: "@swapkit/ui" });
    expect(data?.breadcrumbs).toEqual([]);
    expect(data?.contexts).toEqual({});
    expect(data?.extra).toEqual({});
    expect(data?.user).toEqual({});
  });

  test("ignores other statuses, the page's own origin and SwapKit's API", async () => {
    const { initSentry } = await loadFreshSentry();
    initSentry({ dsn: TEST_DSN });
    const [onFetch] = fakeSentry.fetchHandlers;
    const page = new URL("https://host.example/swap");
    Object.defineProperty(globalThis, "location", { configurable: true, value: page });

    onFetch?.(fetched("https://rpc.example.com/", 500));
    onFetch?.(fetched("/api/balance", 429));
    onFetch?.(fetched("https://api.swapkit.dev/quote", 429));
    Reflect.deleteProperty(globalThis, "location");

    expect(fakeSentry.captureMessage).not.toHaveBeenCalled();
  });

  test("sends nothing once telemetry is disabled", async () => {
    const { disableTelemetry, initSentry } = await loadFreshSentry();
    initSentry({ dsn: TEST_DSN });
    disableTelemetry();

    fakeSentry.fetchHandlers[0]?.(fetched("https://rpc.example.com/", 429));

    expect(fakeSentry.captureMessage).not.toHaveBeenCalled();
  });
});
