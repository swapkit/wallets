import type { Chain } from "@swapkit/helpers";
import { parseUnits } from "ethers";
import { widgetAuthHeaders } from "./api";
import { testWalletAddress } from "./chains/addresses";
import { API_URL } from "./env";

type ApiBalance = { decimal: number; identifier: string; value: string };

// The request behind the SDK's getBalance, which can only sign it with a widget key inside a browser
export async function readBalances(chain: Chain, address: string) {
  const response = await fetch(`${API_URL}/balance?${new URLSearchParams({ address, chain })}`, {
    headers: await widgetAuthHeaders(),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`The API answered ${response.status} for the ${chain} balance`);
  return (await response.json()) as ApiBalance[];
}

// In base units, of the test wallet unless another address is given
export async function assetBalance(asset: string, address?: string) {
  const chain = asset.split(".")[0] as Chain;
  const balances = await readBalances(chain, address ?? (await testWalletAddress(chain)));
  const held = balances.find(({ identifier }) => identifier.toLowerCase() === asset.toLowerCase());
  return held ? parseUnits(held.value, held.decimal) : 0n;
}
