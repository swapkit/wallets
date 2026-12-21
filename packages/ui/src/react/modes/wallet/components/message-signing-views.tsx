"use client";

import { Chain } from "@swapkit/helpers";
import { Check, CircleCheck, CircleX, Copy } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { cn } from "../../../../lib/utils";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Notice } from "../../../components/ui/notice";
import { Textarea } from "../../../components/ui/textarea";
import { useCopyToClipboard } from "../../../hooks/use-copy-to-clipboard";
import { getChainName } from "../../../lib/chain-catalog";
import { isUserRejection } from "../../../lib/user-rejection";
import { captureWidgetError } from "../../../sentry";
import { useSwapKit } from "../../../swapkit-context";
import {
  getMessageScheme,
  getSchemeLabel,
  getSignMessageErrorText,
  type MessageScheme,
  signWithWallet,
  verifySignedMessage,
} from "../lib/message-signing";
import { FormNotice } from "./drawer-feedback";
import { DrawerScreen } from "./drawer-layout";
import { RowGroup } from "./drawer-rows";

const LABEL = "sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-4";
const MONO_FIELD = "sk-ui-font-mono sk-ui-text-xs";

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();

  return (
    <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-1.5">
      <label className={LABEL} htmlFor={id}>
        {label}
      </label>
      {children(id)}
    </div>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const { copied, copy } = useCopyToClipboard(value);

  return (
    <Button onClick={copy} size="sm" variant="secondary">
      {copied ? <Check className="sk-ui-size-3.5" /> : <Copy className="sk-ui-size-3.5" />}
      {/* Both labels share one grid cell so the button keeps the width of the longer one. */}
      <span className="sk-ui-inline-grid">
        <span className={cn("sk-ui-col-start-1 sk-ui-row-start-1", copied && "sk-ui-invisible")}>{label}</span>
        <span aria-hidden={!copied} className={cn("sk-ui-col-start-1 sk-ui-row-start-1", !copied && "sk-ui-invisible")}>
          Copied
        </span>
      </span>
    </Button>
  );
}

type Signed = {
  address: string;
  message: string;
  signature: string;
  scheme: MessageScheme | undefined;
  domain?: string;
  timestamp?: number;
};

function SignatureResult({ signed }: { signed: Signed }) {
  const scheme = signed.scheme ? getSchemeLabel(signed.scheme) : undefined;
  const proof = JSON.stringify({
    address: signed.address,
    domain: signed.domain,
    message: signed.message,
    scheme: signed.scheme,
    signature: signed.signature,
    timestamp: signed.timestamp,
  });

  return (
    <RowGroup title={scheme ? `Signature (${scheme})` : "Signature"}>
      <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-3 sk-ui-p-3.5">
        <span className="sk-ui-break-all sk-ui-font-mono sk-ui-text-foreground sk-ui-text-xs">{signed.signature}</span>
        {signed.domain && (
          <span className="sk-ui-font-mono sk-ui-text-muted-foreground sk-ui-text-xs">
            {`Domain ${signed.domain} · Timestamp ${signed.timestamp}`}
          </span>
        )}
        <div className="sk-ui-flex sk-ui-flex-wrap sk-ui-gap-2">
          <CopyButton label="Copy signature" value={signed.signature} />
          <CopyButton label="Copy as JSON" value={proof} />
        </div>
      </div>
    </RowGroup>
  );
}

export function SignMessageView({ chain, onBack }: { chain: Chain; onBack: () => void }) {
  const { swapKit } = useSwapKit();
  const [message, setMessage] = useState("");
  const [signed, setSigned] = useState<Signed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);

  const sign = async () => {
    const wallet = swapKit?.getWallet(chain);
    if (!wallet) return;
    const { address } = wallet;

    setIsPending(true);
    setError(null);
    try {
      const [result, scheme] = await Promise.all([signWithWallet(wallet, message), getMessageScheme(chain, address)]);
      setSigned({ address, message, scheme, ...result });
    } catch (signError) {
      setError(getSignMessageErrorText(signError));
      if (!isUserRejection(signError))
        captureWidgetError(signError, { category: "wallet", tags: { chain, stage: "sign_message" } });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <DrawerScreen
      footer={
        <Button disabled={!message} isLoading={isPending} onClick={sign} size="block" variant="primary">
          Sign message
        </Button>
      }
      onBack={onBack}
      title="Sign message">
      <p className="sk-ui-m-0 sk-ui-text-muted-foreground sk-ui-text-sm">
        {`Sign a text with your ${getChainName(chain)} address to prove you own it. Signing doesn't move any funds.`}
      </p>

      <Field label="Message">
        {(id) => (
          <Textarea
            className={MONO_FIELD}
            disabled={isPending}
            id={id}
            onChange={(event) => {
              setMessage(event.target.value);
              setSigned(null);
            }}
            placeholder="Text to sign"
            value={message}
          />
        )}
      </Field>

      {error && <FormNotice tone="error">{error}</FormNotice>}
      {signed && <SignatureResult signed={signed} />}
    </DrawerScreen>
  );
}

type Verdict = { valid: boolean; scheme: MessageScheme | undefined } | "error";

export function VerifyMessageView({ chain, onBack }: { chain: Chain; onBack: () => void }) {
  const { swapKit } = useSwapKit();
  const [address, setAddress] = useState(() => swapKit?.getAddress(chain) ?? "");
  const [message, setMessage] = useState("");
  const [signature, setSignature] = useState("");
  const [domain, setDomain] = useState("");
  const [timestamp, setTimestamp] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [isPending, setIsPending] = useState(false);

  const edit = (setter: (value: string) => void, value: string) => {
    setter(value);
    setVerdict(null);
  };

  const verify = async () => {
    setIsPending(true);
    try {
      const params = {
        address: address.trim(),
        chain,
        message,
        signature: signature.trim(),
        ...(needsSignedData && { domain: domain.trim(), timestamp: Number(timestamp.trim()) }),
      };
      setVerdict(await verifySignedMessage(params));
    } catch (verifyError) {
      setVerdict("error");
      captureWidgetError(verifyError, { category: "wallet", tags: { chain, stage: "verify_message" } });
    } finally {
      setIsPending(false);
    }
  };

  const needsSignedData = chain === Chain.Ton;
  const hasSignedData = !needsSignedData || (domain.trim() && /^\d+$/.test(timestamp.trim()));
  const schemeSuffix = verdict && verdict !== "error" && verdict.scheme ? ` (${getSchemeLabel(verdict.scheme)})` : "";

  return (
    <DrawerScreen
      footer={
        <Button
          disabled={!(address.trim() && message && signature.trim() && hasSignedData)}
          isLoading={isPending}
          onClick={verify}
          size="block"
          variant="primary">
          Verify signature
        </Button>
      }
      onBack={onBack}
      title="Verify message">
      <Field label="Address">
        {(id) => (
          <Input
            autoComplete="off"
            className={MONO_FIELD}
            disabled={isPending}
            id={id}
            onChange={(event) => edit(setAddress, event.target.value)}
            spellCheck={false}
            value={address}
            variant="filled"
          />
        )}
      </Field>

      <Field label="Message">
        {(id) => (
          <Textarea
            className={MONO_FIELD}
            disabled={isPending}
            id={id}
            onChange={(event) => edit(setMessage, event.target.value)}
            placeholder="The exact text that was signed"
            value={message}
          />
        )}
      </Field>

      <Field label="Signature">
        {(id) => (
          <Textarea
            className={MONO_FIELD}
            disabled={isPending}
            id={id}
            onChange={(event) => edit(setSignature, event.target.value)}
            placeholder="Signature to check"
            spellCheck={false}
            value={signature}
          />
        )}
      </Field>

      {needsSignedData && (
        <>
          <Field label="Domain">
            {(id) => (
              <Input
                autoComplete="off"
                className={MONO_FIELD}
                disabled={isPending}
                id={id}
                onChange={(event) => edit(setDomain, event.target.value)}
                placeholder="The app domain the wallet signed for"
                spellCheck={false}
                value={domain}
                variant="filled"
              />
            )}
          </Field>

          <Field label="Timestamp">
            {(id) => (
              <Input
                autoComplete="off"
                className={MONO_FIELD}
                disabled={isPending}
                id={id}
                inputMode="numeric"
                onChange={(event) => edit(setTimestamp, event.target.value)}
                placeholder="Unix seconds the wallet signed at"
                spellCheck={false}
                value={timestamp}
                variant="filled"
              />
            )}
          </Field>
        </>
      )}

      {verdict === "error" && <FormNotice tone="error">Couldn’t verify the signature. Try again.</FormNotice>}
      {verdict &&
        verdict !== "error" &&
        (verdict.valid ? (
          <Notice icon={CircleCheck} role="status" tone="success" variant="filled">
            <span>{`Valid signature${schemeSuffix}. This address signed this exact message.`}</span>
          </Notice>
        ) : (
          <Notice icon={CircleX} role="status" tone="error" variant="filled">
            <span>{`Invalid signature${schemeSuffix}. It wasn't made by this address for this exact message.`}</span>
          </Notice>
        ))}
    </DrawerScreen>
  );
}
