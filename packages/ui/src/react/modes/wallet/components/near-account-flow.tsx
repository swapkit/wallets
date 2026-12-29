"use client";

import { Chain } from "@swapkit/helpers";
import { Check } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { connectErrorMessage } from "../../../lib/keystore-connect-error";
import { useSwapKit } from "../../../swapkit-context";
import { getNearAccountSwitchError, getNearNameIssue, isNamedNearAccount, normalizeNearName } from "../lib/near-name";
import { FormNotice, StatusMessage } from "./drawer-feedback";
import { DrawerScreen } from "./drawer-layout";
import { NearNameInput } from "./near-name-input";

const LABEL = "sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4";

export function NearAccountFlow({
  initialName = "",
  onBack,
  onExit,
}: {
  initialName?: string;
  onBack: () => void;
  onExit: () => void;
}) {
  const { swapKit, switchKeystoreNearAccount } = useSwapKit();
  const nameId = useId();
  const passwordId = useId();
  const currentAddress = swapKit?.getAddress(Chain.Near) ?? "";
  const usingName = isNamedNearAccount(currentAddress);

  const [input, setInput] = useState(normalizeNearName(initialName));
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"name" | "original" | null>(null);
  const [switchedTo, setSwitchedTo] = useState<string | null>(null);

  const label = normalizeNearName(input);
  const accountId = `${label}.near`;
  const issue = getNearNameIssue(label);
  const canUseName = !!label && !issue && !!password && accountId !== currentAddress && !pending;

  const switchAccount = async (target: "name" | "original") => {
    const targetAccountId = target === "name" ? accountId : undefined;
    setPending(target);
    setError(null);
    try {
      const { address } = await switchKeystoreNearAccount({ accountId: targetAccountId, password });
      setSwitchedTo(address);
    } catch (switchError) {
      setError(getNearAccountSwitchError(switchError, targetAccountId) ?? connectErrorMessage(switchError));
    } finally {
      setPending(null);
    }
  };

  if (switchedTo) {
    const named = isNamedNearAccount(switchedTo);

    return (
      <DrawerScreen
        footer={
          <Button autoFocus onClick={onExit} size="block" variant="primary">
            Done
          </Button>
        }
        title="Account switched">
        <StatusMessage
          icon={Check}
          text={
            named
              ? "Balances, sends and swaps on NEAR now use this account. You can switch back from More at any time. When you connect this wallet again, it starts on your original account."
              : "Balances, sends and swaps on NEAR use your original account again."
          }
          title={named ? `Now using ${switchedTo}` : "Back to your original account"}
          tone="success"
        />
      </DrawerScreen>
    );
  }

  return (
    <DrawerScreen
      footer={
        <>
          <Button
            disabled={!canUseName}
            isLoading={pending === "name"}
            onClick={() => void switchAccount("name")}
            size="block"
            variant="primary">
            <span className="sk-ui-truncate">{label && !issue ? `Use ${accountId}` : "Use name"}</span>
          </Button>
          {usingName && (
            <Button
              disabled={!password || !!pending}
              isLoading={pending === "original"}
              onClick={() => void switchAccount("original")}
              size="block"
              variant="secondary">
              Use my original account
            </Button>
          )}
        </>
      }
      onBack={pending ? undefined : onBack}
      title="Use a .near name">
      <p className="sk-ui-m-0 sk-ui-text-muted-foreground sk-ui-text-sm">
        A .near name you registered with this wallet is a separate account with the same key. Use it here to see its
        balance and send or swap from it. When you connect this wallet again, it starts on your original account.
      </p>

      <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1 sk-ui-rounded-lg sk-ui-bg-bg-surface sk-ui-p-3.5">
        <span className={LABEL}>{usingName ? "Using the .near name" : "Current account"}</span>
        <span className="sk-ui-break-all sk-ui-font-mono sk-ui-text-foreground sk-ui-text-sm">{currentAddress}</span>
        {usingName && (
          <span className="sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4">
            Your original account is unchanged. Enter your password and choose “Use my original account” to go back.
          </span>
        )}
      </div>

      <form
        className="sk-ui-flex sk-ui-flex-col sk-ui-gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (canUseName) void switchAccount("name");
        }}>
        <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5">
          <label className={LABEL} htmlFor={nameId}>
            Name
          </label>
          <NearNameInput
            autoFocus={!initialName}
            id={nameId}
            issue={issue}
            onChange={(value) => {
              setInput(value);
              setError(null);
            }}
            value={input}
          />
        </div>

        <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5">
          <label className={LABEL} htmlFor={passwordId}>
            Keystore password
          </label>
          <Input
            autoComplete="current-password"
            autoFocus={!!initialName}
            className="sk-ui-h-11"
            id={passwordId}
            onChange={(event) => {
              setPassword(event.target.value);
              setError(null);
            }}
            type="password"
            value={password}
            variant="filled"
          />
        </div>
        {/* Without a submit button inside the form, Enter does nothing. */}
        <button aria-hidden className="sk-ui-hidden" disabled={!canUseName} tabIndex={-1} type="submit" />
      </form>

      {error && <FormNotice tone="error">{error}</FormNotice>}
    </DrawerScreen>
  );
}
