"use client";

import type { Chain } from "@swapkit/helpers";
import { QRCodeSVG } from "qrcode.react";
import { getChainLogoUrl } from "../../../components/config";
import { getChainName } from "../../../lib/chain-catalog";
import { CopyAddressButton } from "./copy-address-button";
import { DrawerScreen } from "./drawer-layout";

export function ReceiveView({ chain, address, onBack }: { chain: Chain; address: string; onBack: () => void }) {
  const chainName = getChainName(chain);
  const logoUrl = getChainLogoUrl(chain);

  return (
    <DrawerScreen onBack={onBack} title={`Receive on ${chainName}`}>
      <div className="sk-ui-flex sk-ui-justify-center">
        <div className="sk-ui-rounded-lg sk-ui-bg-white sk-ui-p-3.5">
          <QRCodeSVG
            aria-label={`QR code of your ${chainName} address`}
            bgColor="#FFFFFF"
            fgColor="#000000"
            imageSettings={logoUrl ? { excavate: true, height: 32, src: logoUrl, width: 32 } : undefined}
            level="M"
            role="img"
            size={172}
            value={address}
          />
        </div>
      </div>

      <div className="sk-ui-flex sk-ui-flex-col sk-ui-items-center sk-ui-gap-1.5">
        <CopyAddressButton address={address} variant="full" />
      </div>

      <p className="sk-ui-m-0 sk-ui-text-center sk-ui-text-muted-foreground sk-ui-text-xs sk-ui-leading-[1.45]">
        {`Only send ${chainName} assets to this address. Anything else may be lost.`}
      </p>
    </DrawerScreen>
  );
}
