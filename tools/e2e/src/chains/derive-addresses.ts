import { Chain, getUTXOScriptTypeForPurpose, UTXOScriptType } from "@swapkit/helpers";
import { getToolbox } from "@swapkit/toolboxes";
import { getUtxoToolbox } from "@swapkit/toolboxes/utxo";

const phrase = (await Bun.stdin.text()).trim();

async function sdkAddress(chain: Chain) {
  const toolbox = await getToolbox(chain as Chain.Ethereum, { phrase } as never);
  return (toolbox as { getAddress: () => Promise<string> }).getAddress();
}

// Wallets give Bitcoin accounts of any script type, and the SDK derives the first account of each
function bitcoinAddresses() {
  return Promise.all(
    Object.values(UTXOScriptType).map(async (scriptType) =>
      (await getUtxoToolbox(Chain.Bitcoin, { phrase, scriptType })).getAddress(),
    ),
  );
}

const derive = async (chain: Chain) => (chain === Chain.Bitcoin ? bitcoinAddresses() : [await sdkAddress(chain)]);

async function deriveAtPath(chain: Chain, path: string) {
  const derivationPath = (path.match(/\d+/g) ?? []).map(Number);
  const scriptType = getUTXOScriptTypeForPurpose(derivationPath[0] ?? 0);
  const toolbox = await getToolbox(chain as Chain.Ethereum, { derivationPath, phrase, scriptType } as never);
  return [await (toolbox as { getAddress: () => Promise<string> }).getAddress()];
}

const entries = await Promise.all(
  process.argv.slice(2).map(async (request) => {
    const [chain, path] = request.split("=") as [Chain, string?];
    return [chain, await (path ? deriveAtPath(chain, path) : derive(chain)).catch(() => [])];
  }),
);
console.info(JSON.stringify(Object.fromEntries(entries)));
process.exit(0);
