import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import "../../__tests__/setup-dom";

import { Chain, SKConfig } from "@swapkit/helpers";
import { applyPersistedStartupConfig } from "../use-swapkit-widget-controls-form";

if (typeof globalThis.localStorage === "undefined") {
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: window.localStorage });
}

const originalNodeEnv = process.env.NODE_ENV;
const defaultEthRpc = SKConfig.get("rpcUrls")[Chain.Ethereum];

// A production build on a host outside SwapKit's dev studios, such as the dashboard
describe("saved developer settings on reload", () => {
  beforeEach(() => {
    process.env.NODE_ENV = "production";
    SKConfig.setEnv("isDev", false);
    SKConfig.setEnv("apiUrl", "https://api.swapkit.dev");
    SKConfig.set({ rpcUrls: { [Chain.Ethereum]: defaultEthRpc } });
    localStorage.setItem(
      "formValues",
      JSON.stringify({
        apiBaseUrl: "https://custom-api.example",
        developMode: true,
        rpcUrls: { [Chain.Ethereum]: "https://eth.example" },
      }),
    );
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    localStorage.removeItem("formValues");
  });

  test("are applied when the host app opts in", () => {
    applyPersistedStartupConfig(true);

    expect(SKConfig.get("envs").isDev).toBe(true);
    expect(SKConfig.get("envs").apiUrl).toBe("https://custom-api.example");
    expect(SKConfig.get("rpcUrls")[Chain.Ethereum][0]).toBe("https://eth.example");
  });

  test("are ignored when it does not", () => {
    applyPersistedStartupConfig(undefined);

    expect(SKConfig.get("envs").isDev).toBe(false);
    expect(SKConfig.get("envs").apiUrl).toBe("https://api.swapkit.dev");
    expect(SKConfig.get("rpcUrls")[Chain.Ethereum]).not.toContain("https://eth.example");
  });
});
