import { expect } from "@playwright/test";
import { assertMaySpend } from "../spending";
import type { Widget } from "./widget";

// Moves the wallet's shielded deliveries to its public balance from the Aleo screen, and returns the label of the
// button it pressed, which says how much the widget expects to move
export async function unshield(widget: Widget) {
  if (await widget.drawer.isVisible()) await widget.drawer.getByRole("button", { name: "Close" }).click();
  await widget.walletButton.click();
  await widget.drawer.getByRole("button", { exact: true, name: "Aleo" }).click();
  await widget.drawer.getByRole("button", { name: /^Unshield shielded swap deliver/ }).click();

  const dialog = widget.page.getByRole("dialog", { name: "Unshield Aleo" });
  const button = dialog.getByRole("button", { name: /^(Unshield [\d.]+ ALEO|Resume unshield)$/ });
  await expect(button).toBeEnabled({ timeout: 60_000 });
  const label = await button.textContent();
  assertMaySpend();
  await button.click();
  const outcome = dialog.getByText("Unshield complete").or(dialog.getByText("Unshield needs attention"));
  await expect(outcome).toBeVisible({ timeout: 40 * 60_000 });
  await expect(dialog, "the widget completes the unshield").toContainText("Unshield complete");
  return label;
}
