"use client";

import { Chain } from "@swapkit/helpers";
import { ShieldCheck } from "lucide-react";
import { useState } from "react";
import { cn } from "../../../../lib/utils";
import { UnshieldDialog } from "../../../components/dialogs/unshield-dialog";
import { NOTICE_TONE_SURFACE } from "../../../components/ui/notice";
import { showModal } from "../../../hooks/use-modal";
import { getAleoShieldedDeliveryHashes } from "../../../lib/aleo-shielded-deliveries";
import { useTransactionHistoryStore } from "../../../stores/transaction-history-store";
import { useSwapKit } from "../../../swapkit-context";
import { MediaRow, NestedRow, RowGroup } from "./drawer-rows";

function ShieldMedia({ className, iconClassName }: { className: string; iconClassName: string }) {
  return (
    <span
      className={cn(
        "sk-ui-flex sk-ui-shrink-0 sk-ui-items-center sk-ui-justify-center sk-ui-rounded-full",
        NOTICE_TONE_SURFACE.info,
        className,
      )}>
      <ShieldCheck aria-hidden="true" className={iconClassName} />
    </span>
  );
}

export function AleoShieldedRow({ address, variant }: { address: string; variant: "nested" | "row" }) {
  const { swapKit, refreshBalances } = useSwapKit();
  const [hashes, setHashes] = useState(() => getAleoShieldedDeliveryHashes(address));

  if (!(hashes.length && swapKit)) return null;
  const wallet = swapKit.getWallet(Chain.Aleo);
  if (!wallet) return null;

  const handleUnshield = () => {
    void showModal(
      <UnshieldDialog
        address={address}
        onCompleted={(completedHashes) => {
          const completed = new Set(completedHashes);
          const { transactions, updateTransaction } = useTransactionHistoryStore.getState();
          for (const transaction of transactions) {
            if (transaction.shieldedDeliveryHash && completed.has(transaction.shieldedDeliveryHash)) {
              updateTransaction(transaction.id, { shieldedDeliveryHash: undefined });
            }
          }
          setHashes(getAleoShieldedDeliveryHashes(address));
        }}
        onRefreshBalance={refreshBalances}
        wallet={wallet}
      />,
    );
  };

  const title = `Shielded swap deliver${hashes.length === 1 ? "y" : "ies"} (${hashes.length})`;
  const action = <span className="sk-ui-text-info-foreground">Unshield</span>;
  const label = `Unshield ${title.toLowerCase()} on Aleo`;

  if (variant === "nested") {
    return (
      <NestedRow
        amount={action}
        label={label}
        media={<ShieldMedia className="sk-ui-size-6" iconClassName="sk-ui-size-3.5" />}
        onClick={handleUnshield}
        title={title}
      />
    );
  }

  return (
    <RowGroup>
      <MediaRow
        amount={action}
        chevron={false}
        label={label}
        media={<ShieldMedia className="sk-ui-size-9" iconClassName="sk-ui-size-[18px]" />}
        onClick={handleUnshield}
        sub="Move them to your public balance"
        title={title}
      />
    </RowGroup>
  );
}
