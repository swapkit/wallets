import { useEffect, useRef } from "react";
import { SWAPKIT_WIDGET_TOASTER_ID, toast } from "../../components/ui/sonner";
import { formatProviderName, type UseSwapQuoteReturn } from "../../hooks/use-swap-quote";
import { findReplacedRoute } from "../../lib/route-support";

export function useBlockedRouteNotice({ routes, selectedRoute }: Pick<UseSwapQuoteReturn, "routes" | "selectedRoute">) {
  const shownRouteId = useRef<string | undefined>(undefined);
  const selectedRouteId = selectedRoute.route?.routeId;
  const selectedProvider = selectedRoute.providerName;

  useEffect(() => {
    const replaced = findReplacedRoute({ routes, selectedRouteId, shownRouteId: shownRouteId.current });
    shownRouteId.current = selectedRouteId;
    if (!replaced) return;

    toast.info(
      `Ledger can't sign the ${formatProviderName(replaced.providerName ?? "")} route for ZEC. Switched to ${formatProviderName(selectedProvider ?? "")}.`,
      { description: "Check the new amount before you swap.", toasterId: SWAPKIT_WIDGET_TOASTER_ID },
    );
  }, [routes, selectedProvider, selectedRouteId]);
}
