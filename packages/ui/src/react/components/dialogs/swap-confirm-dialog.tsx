import { AssetValue } from "@swapkit/helpers";
import { ChevronDown, ExternalLinkIcon, MoveDownIcon } from "lucide-react";
import { useMemo } from "react";
import { formatTokenAmount } from "../../../lib/utils";
import { useModal } from "../../hooks/use-modal";
import type { useSwapQuote } from "../../hooks/use-swap-quote";
import { getSafeExplorerAddressUrl } from "../../lib/explorer";
import { getDisplayContractAddress } from "../../lib/token-contract";
import { truncateMiddle } from "../../lib/truncate";
import { SummaryList } from "../simple/summary-list";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../ui/accordion";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { ConfirmAssetRow } from "./confirm-dialog-parts";

const CONFIRM_AMOUNT_MAX_SIGNIFICANT_DIGITS = 10;

function formatConfirmAmount(amount: number | string | null | undefined) {
  return formatTokenAmount(amount, { maximumSignificantDigits: CONFIRM_AMOUNT_MAX_SIGNIFICANT_DIGITS });
}

type SweepAmounts = {
  buyAmountUSD?: string;
  expectedBuyAmount: string;
  expectedBuyAmountMaxSlippage: string;
  sellAmount: string;
  sellAmountUSD?: string;
};

export const SwapConfirmDialog = ({
  swapRoute,
  destinationAddress,
  sweepAmounts,
}: {
  swapRoute: NonNullable<ReturnType<typeof useSwapQuote>["selectedRoute"]>;
  destinationAddress: string;
  sweepAmounts?: SweepAmounts;
}) => {
  const modal = useModal();

  const { totalFeesListItems, swapSummaryListItems } = useMemo(() => {
    const totalFeesListItems = [
      { title: "Network fee", value: swapRoute.formattedInboundNetworkFeeUSD },
      { title: "Liquidity fee", value: swapRoute.formattedLiquidityFeeUSD },
      { title: "Exchange fee", value: swapRoute.formattedExchangeFeeUSD },
    ];

    const buyAsset = swapRoute.route?.buyAsset ? AssetValue.from({ asset: swapRoute.route.buyAsset }) : undefined;
    const buyTicker = buyAsset?.ticker ?? "";
    const buyTokenAddress = getDisplayContractAddress(buyAsset);
    const buyTokenUrl = buyAsset ? getSafeExplorerAddressUrl(buyAsset.chain, buyTokenAddress) : undefined;

    const truncatedAddress = destinationAddress ? truncateMiddle(destinationAddress) : "";

    const swapSummaryListItems = [
      { title: "Estimated time", value: swapRoute.formattedEstimatedTime },
      { title: "Max. slippage", value: swapRoute?.formattedMaxSlippagePercentage },
      { title: "Recipient", value: truncatedAddress },
      ...(buyTokenAddress
        ? [
            {
              title: "Token contract",
              value: buyTokenUrl ? (
                <a
                  className="sk-ui-inline-flex sk-ui-items-center sk-ui-gap-1.5 sk-ui-font-mono hover:sk-ui-underline"
                  href={buyTokenUrl}
                  rel="noopener noreferrer"
                  target="_blank">
                  {truncateMiddle(buyTokenAddress)}
                  <ExternalLinkIcon className="sk-ui-size-3.5 sk-ui-text-muted-foreground" />
                </a>
              ) : (
                <span className="sk-ui-font-mono">{truncateMiddle(buyTokenAddress)}</span>
              ),
            },
          ]
        : []),
      {
        title: "Min received",
        value: `${formatConfirmAmount(sweepAmounts?.expectedBuyAmountMaxSlippage ?? swapRoute.expectedBuyAmountMaxSlippage)} ${buyTicker}`,
      },
    ];

    return { swapSummaryListItems, totalFeesListItems };
  }, [swapRoute, destinationAddress, sweepAmounts]);

  return (
    <Dialog {...modal}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm swap</DialogTitle>
        </DialogHeader>

        <div className="sk-ui-flex sk-ui-flex-col sk-ui-gap-2">
          <ConfirmAssetRow
            amount={formatConfirmAmount(sweepAmounts?.sellAmount ?? swapRoute.amount)}
            amountUSD={sweepAmounts ? sweepAmounts.sellAmountUSD : swapRoute.formattedInputAssetPriceUSD}
            asset={swapRoute?.route?.sellAsset}
            className="sk-ui-max-w-1/2"
          />

          <div className="sk-ui-flex sk-ui-items-center sk-ui-gap-2">
            <div className="sk-ui-h-px sk-ui-w-full sk-ui-bg-border" />

            <MoveDownIcon className="sk-ui-size-4 sk-ui-shrink-0 sk-ui-font-bold sk-ui-stroke-[2.5] sk-ui-text-[#8b8c8b]" />

            <div className="sk-ui-h-px sk-ui-w-full sk-ui-bg-border" />
          </div>

          <ConfirmAssetRow
            amount={formatConfirmAmount(sweepAmounts?.expectedBuyAmount ?? swapRoute?.expectedBuyAmount)}
            amountUSD={sweepAmounts ? sweepAmounts.buyAmountUSD : swapRoute?.formattedOutputAssetPriceUSD}
            asset={swapRoute?.route?.buyAsset}
          />
        </div>

        {sweepAmounts && (
          <p className="sk-ui-text-muted-foreground sk-ui-text-xs">
            The amount was adjusted to leave room for the network fee, so your whole balance is sold.
          </p>
        )}

        <div className="sk-ui-overflow-hidden sk-ui-rounded-lg sk-ui-border sk-ui-p-4 sk-ui-text-sm">
          <Accordion type="multiple">
            <AccordionItem value="total-fee">
              <AccordionTrigger
                className="sk-ui--mx-4 sk-ui--mt-4 sk-ui--mb-3 sk-ui-items-center sk-ui-px-4 sk-ui-py-3 sk-ui-text-muted-foreground sk-ui-outline-none sk-ui-duration-150 hover:sk-ui-text-foreground hover:sk-ui-no-underline focus:sk-ui-text-foreground"
                showChevron={false}>
                <span className="sk-ui-flex sk-ui-items-center">Total fee</span>

                <ChevronDown className="sk-ui-mt-px sk-ui-ml-1 sk-ui-size-4" />

                <span className="sk-ui-ml-auto sk-ui-font-medium sk-ui-text-foreground">
                  {swapRoute?.formattedTotalFeesUSD}
                </span>
              </AccordionTrigger>

              <AccordionContent className="sk-ui-mt-3 sk-ui-pb-0">
                <SummaryList
                  className="sk-ui-border-b sk-ui-pb-3"
                  items={totalFeesListItems}
                  valueClassName="sk-ui-break-all"
                />
              </AccordionContent>

              <SummaryList className="sk-ui-mt-3" items={swapSummaryListItems} valueClassName="sk-ui-break-all" />
            </AccordionItem>
          </Accordion>
        </div>

        <Button onClick={() => modal.resolve({ confirmed: true, data: undefined })} variant="primary">
          Confirm swap
        </Button>
      </DialogContent>
    </Dialog>
  );
};
