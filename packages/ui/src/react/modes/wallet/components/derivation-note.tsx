"use client";

import type { Chain } from "@swapkit/helpers";
import { cn } from "../../../../lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "../../../components/ui/tooltip";
import { type DerivationDescription, derivationBadgeText, describeDerivation } from "../../../lib/derivation-presets";
import { useWalletsConfig } from "../../../swapkit-config-context";
import { useSwapKit } from "../../../swapkit-context";

export type ChainDerivation = { path: string; description: DerivationDescription };

export function useChainDerivation() {
  const { derivationPaths, forcedScriptTypes } = useSwapKit();
  const { allowDerivationSelection } = useWalletsConfig();

  return (chain: Chain): ChainDerivation | null => {
    const path = allowDerivationSelection ? derivationPaths[chain] : undefined;
    const description = path ? describeDerivation(chain, path, forcedScriptTypes[chain]) : null;
    return path && description ? { description, path } : null;
  };
}

export function DerivationNote({ derivation, className }: { derivation: ChainDerivation; className?: string }) {
  const { description, path } = derivation;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className={cn(
            "sk-ui-w-fit sk-ui-max-w-full sk-ui-truncate sk-ui-text-[11px] sk-ui-leading-4",
            description.format ? "sk-ui-text-warning-foreground" : "sk-ui-text-muted-foreground",
            className,
          )}>
          {derivationBadgeText(description)}
          <span className="sk-ui-sr-only">{`, derivation path ${path}`}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent className="sk-ui-max-w-[260px] sk-ui-break-all sk-ui-font-mono sk-ui-text-xs sk-ui-leading-snug">
        {`Derivation path: ${path}`}
      </TooltipContent>
    </Tooltip>
  );
}
