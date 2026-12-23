import { createRequire } from "node:module";
import { resolve } from "node:path";
import { Chain, EVMChains, getUTXOScriptTypeForPurpose, UTXOScriptType } from "@swapkit/helpers";
import { getToolbox } from "@swapkit/toolboxes";
import { getUtxoToolbox } from "@swapkit/toolboxes/utxo";
import { HDNodeWallet } from "ethers";
import { tonPublicKey } from "../signatures";

// Borrowed from the widget: declaring it here moves the axios version the whole repo gets
const { WalletContractV4, WalletContractV5R1 } = createRequire(
  resolve(import.meta.dirname, "../../../../packages/ui/package.json"),
)("@ton/ton");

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

// Extension wallets derive TON keys from the BIP39 seed and choose the wallet contract, unlike the SDK keystore
function tonAddresses() {
  const publicKey = Buffer.from(tonPublicKey(phrase));
  return [WalletContractV4.create({ publicKey, workchain: 0 }), WalletContractV5R1.create({ publicKey })].map(
    ({ address }) => address.toString({ bounceable: false }),
  );
}

async function derive(chain: Chain) {
  if (chain === Chain.Hype || (EVMChains as readonly Chain[]).includes(chain))
    return [HDNodeWallet.fromPhrase(phrase).address];
  if (chain === Chain.Bitcoin) return bitcoinAddresses();
  const address = await sdkAddress(chain);
  return chain === Chain.Ton ? [address, ...tonAddresses()] : [address];
}

async function deriveAtPath(chain: Chain, path: string) {
  if (chain === Chain.Hype || (EVMChains as readonly Chain[]).includes(chain))
    return [HDNodeWallet.fromPhrase(phrase, undefined, path).address];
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
