import { expect, test } from "bun:test";
import { formatDuration } from "../format-duration";

test.each([
  [45, "45 seconds"],
  [89, "1 minute"],
  [725, "12 minutes"],
  [3570, "1 hour"],
  [61005, "17 hours"],
  [87000, "1 day"],
  [95400, "1 day, 3 hours"],
  [880000, "10 days, 4 hours"],
  [0, null],
  [-1, null],
])("formats %d seconds as %p", (seconds, text) => {
  expect(formatDuration(seconds)).toBe(text);
});
