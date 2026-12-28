import { createHmac, createPrivateKey, createPublicKey, pbkdf2Sync } from "node:crypto";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { Chain, EVMChains, getUTXOScriptTypeForPurpose, UTXOScriptType } from "@swapkit/helpers";
import { getToolbox } from "@swapkit/toolboxes";
import { getUtxoToolbox } from "@swapkit/toolboxes/utxo";
import { HDNodeWallet } from "ethers";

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

// BIP39 extension wallets derive TON keys at m/44'/607'/0' (SLIP-10), unlike the SDK keystore's TON-native mnemonic
function tonPublicKey(phrase: string) {
  let node = createHmac("sha512", "ed25519 seed")
    .update(pbkdf2Sync(phrase.normalize("NFKD"), "mnemonic", 2048, 64, "sha512"))
    .digest();
  for (const index of [44, 607, 0]) {
    const data = Buffer.alloc(37);
    node.copy(data, 1, 0, 32);
    data.writeUInt32BE((index | 0x80000000) >>> 0, 33);
    node = createHmac("sha512", node.subarray(32)).update(data).digest();
  }
  const pkcs8 = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), node.subarray(0, 32)]);
  const spki = createPublicKey(createPrivateKey({ format: "der", key: pkcs8, type: "pkcs8" })).export({
    format: "der",
    type: "spki",
  });
  return new Uint8Array(spki.subarray(-32));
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
