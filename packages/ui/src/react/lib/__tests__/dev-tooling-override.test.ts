import { afterEach, describe, expect, mock, test } from "bun:test";
import { isDevToolingEnabled, setDevToolingOverride, subscribeDevTooling } from "../node-env";

describe("dev tooling override", () => {
  afterEach(() => setDevToolingOverride(undefined));

  test("the host app's choice wins over the build and host rules", () => {
    const fallback = isDevToolingEnabled();

    setDevToolingOverride(!fallback);
    expect(isDevToolingEnabled()).toBe(!fallback);

    setDevToolingOverride(undefined);
    expect(isDevToolingEnabled()).toBe(fallback);
  });

  test("notifies subscribers only when the value changes", () => {
    const listener = mock(() => {});
    const unsubscribe = subscribeDevTooling(listener);

    setDevToolingOverride(true);
    setDevToolingOverride(true);
    setDevToolingOverride(false);
    unsubscribe();
    setDevToolingOverride(undefined);

    expect(listener).toHaveBeenCalledTimes(2);
  });
});
