"use client";

import { useState } from "react";
import { useModal } from "../../hooks/use-modal";
import { truncateMiddle } from "../../lib/truncate";
import { SummaryList, type SummaryListItem } from "../simple/summary-list";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { ConfirmAssetRow } from "./confirm-dialog-parts";

export type SendConfirmDetails = {
  asset: string;
  amount: string;
  amountUSD?: string;
  recipient: string;
  network: string;
  fee: string;
  feeDetail?: string;
  memo?: string;
  memoType?: string;
  destinationTag?: string;
  note?: string;
};

function getSummaryItems({ recipient, network, fee, feeDetail, memo, memoType, destinationTag }: SendConfirmDetails) {
  const items: SummaryListItem[] = [
    {
      title: "Recipient",
      value: <span title={recipient}>{truncateMiddle(recipient, { end: 8, start: 10 })}</span>,
      valueClassName: "sk-ui-font-mono",
    },
    { title: "Network", value: network },
    {
      title: "Network fee",
      value: (
        <>
          {fee}
          {feeDetail && (
            <span className="sk-ui-block sk-ui-break-normal sk-ui-font-normal sk-ui-text-muted-foreground sk-ui-text-xs">
              {feeDetail}
            </span>
          )}
        </>
      ),
    },
  ];
  if (memo)
    items.push({ title: memoType ? `Memo (${memoType})` : "Memo", value: memo, valueClassName: "sk-ui-font-mono" });
  if (destinationTag)
    items.push({ title: "Destination tag", value: destinationTag, valueClassName: "sk-ui-font-mono" });
  return items;
}

export const SendConfirmDialog = ({ details }: { details: SendConfirmDetails }) => {
  const modal = useModal();
  const [returnFocus] = useState(() => {
    const opener = typeof document === "undefined" ? null : document.activeElement;
    return [opener, opener?.closest("[role=dialog]")].filter((el) => el instanceof HTMLElement);
  });

  return (
    <Dialog {...modal}>
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocus.find((el) => el.isConnected)?.focus();
        }}>
        <DialogHeader>
          <DialogTitle>Confirm send</DialogTitle>
        </DialogHeader>

        <ConfirmAssetRow
          amount={details.amount}
          amountUSD={details.amountUSD}
          asset={details.asset}
          className="sk-ui-max-w-1/2"
        />

        {details.note && <p className="sk-ui-text-muted-foreground sk-ui-text-xs">{details.note}</p>}

        <div className="sk-ui-overflow-hidden sk-ui-rounded-lg sk-ui-border sk-ui-p-4 sk-ui-text-sm">
          <SummaryList items={getSummaryItems(details)} valueClassName="sk-ui-break-all" />
        </div>

        <Button onClick={() => modal.resolve({ confirmed: true, data: undefined })} variant="primary">
          Confirm send
        </Button>
      </DialogContent>
    </Dialog>
  );
};
