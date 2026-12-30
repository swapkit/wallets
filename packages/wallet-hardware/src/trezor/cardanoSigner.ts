import { hex } from "@scure/base";
import { Chain, type DerivationPathArray, derivationPathToString, SwapKitError } from "@swapkit/helpers";
import {
  addCardanoVkeyWitnesses,
  decodeCardanoTransaction,
  getCardanoAddressFromBytes,
  getCardanoPublicKeyHash,
} from "@swapkit/toolboxes/cardano";
import type {
  CardanoAssetGroup,
  CardanoOutput,
  CardanoSignedTxData,
  CardanoSignTransaction,
} from "@trezor/connect-web";

import { type CardanoOutputFields, readCardanoBody } from "../helpers/cardano";
import { createTrezorError } from "./trezorError";

type CardanoAddressParams = { address: string; path: string; stakingPath: string };
export type TrezorConnectModule = typeof import("@trezor/connect-web");

// Connect 10 only exports the protobuf enums as types, so their wire values live here
const CARDANO_ADDRESS_TYPE_BASE = 0;
const CARDANO_DERIVATION_TYPE_ICARUS = 1;
const CARDANO_OUTPUT_FORMAT = { babbage: 1, legacy: 0 } as const;
const CARDANO_SIGNING_MODE_ORDINARY = 0;
const CARDANO_WITNESS_TYPE_SHELLEY = 1;

function getConnectParams({ CARDANO }: TrezorConnectModule) {
  return {
    // Trezor Suite default, same as the SwapKit keystore
    derivationType: CARDANO_DERIVATION_TYPE_ICARUS,
    mainnet: { networkId: CARDANO.NETWORK_IDS.mainnet, protocolMagic: CARDANO.PROTOCOL_MAGICS.mainnet },
  };
}

function notSupported(reason: string) {
  return new SwapKitError({ errorKey: "wallet_trezor_method_not_supported", info: { chain: Chain.Cardano, reason } });
}

function signFailed(error: string) {
  return new SwapKitError({
    errorKey: "wallet_trezor_failed_to_sign_transaction",
    info: { chain: Chain.Cardano, error },
  });
}

async function toTrezorOutput(
  { address, amount, format, tokenGroups }: CardanoOutputFields,
  own: CardanoAddressParams,
): Promise<CardanoOutput> {
  const outputAddress = await getCardanoAddressFromBytes(address);
  const destination =
    outputAddress === own.address
      ? { addressParameters: { addressType: CARDANO_ADDRESS_TYPE_BASE, path: own.path, stakingPath: own.stakingPath } }
      : { address: outputAddress };
  const tokenBundle: CardanoAssetGroup[] | undefined = tokenGroups?.map(({ policyId, tokens }) => ({
    policyId: hex.encode(policyId),
    tokenAmounts: tokens.map(({ amount, assetName }) => ({ amount, assetNameBytes: hex.encode(assetName) })),
  }));

  return {
    ...destination,
    amount,
    format: format === "legacy" ? CARDANO_OUTPUT_FORMAT.legacy : CARDANO_OUTPUT_FORMAT.babbage,
    ...(tokenBundle === undefined ? {} : { tokenBundle }),
  };
}

export async function toTrezorCardanoTransaction(
  txHex: string,
  own: CardanoAddressParams,
  connect: TrezorConnectModule,
): Promise<CardanoSignTransaction> {
  const { body } = await decodeCardanoTransaction(txHex);
  const { derivationType, mainnet } = getConnectParams(connect);
  const { auxiliaryDataHash, fee, inputs, outputs, tagCborSets, ttl, validityIntervalStart } = readCardanoBody(
    body,
    "Trezor",
    notSupported,
  );

  return {
    inputs: inputs.map(({ index, txHash }) => ({ path: own.path, prev_hash: hex.encode(txHash), prev_index: index })),
    tagCborSets,
    ...mainnet,
    derivationType,
    fee,
    outputs: await Promise.all(outputs.map((output) => toTrezorOutput(output, own))),
    signingMode: CARDANO_SIGNING_MODE_ORDINARY,
    ...(auxiliaryDataHash ? { auxiliaryData: { hash: hex.encode(auxiliaryDataHash) } } : {}),
    ...(ttl === undefined ? {} : { ttl }),
    ...(validityIntervalStart === undefined ? {} : { validityIntervalStart }),
  };
}

export async function addTrezorWitnesses(
  txHex: string,
  { hash, witnesses }: Pick<CardanoSignedTxData, "hash" | "witnesses">,
  publicKey: string,
) {
  const { bodyHash } = await decodeCardanoTransaction(txHex);

  if (hash.toLowerCase() !== bodyHash) throw signFailed("Trezor signed a different transaction body");

  const vkeyWitnesses = witnesses.map(({ pubKey, signature, type }) => {
    if (type !== CARDANO_WITNESS_TYPE_SHELLEY || pubKey.toLowerCase() !== publicKey) {
      throw signFailed("Trezor returned a witness for an unexpected key");
    }
    return { publicKey: hex.decode(pubKey), signature: hex.decode(signature) };
  });

  return addCardanoVkeyWitnesses(txHex, vkeyWitnesses);
}

export async function getCardanoSigner({
  connect,
  derivationPath,
}: {
  connect: TrezorConnectModule;
  derivationPath: DerivationPathArray;
}) {
  const [purpose, coinType, account, role, index] = derivationPath;
  if (derivationPath.length !== 5 || role !== 0 || index === undefined) {
    throw new SwapKitError({
      errorKey: "wallet_trezor_derivation_path_not_supported",
      info: { chain: Chain.Cardano, derivationPath },
    });
  }

  const path = derivationPathToString(derivationPath);
  const stakingPath = derivationPathToString([purpose, coinType, account, 2, 0] as DerivationPathArray);
  const { derivationType, mainnet } = getConnectParams(connect);
  const TrezorConnect = connect.default;

  // One bundled call so the user approves once in Trezor Suite
  const keysResult = await TrezorConnect.cardanoGetPublicKey({
    bundle: [path, stakingPath].map((keyPath) => ({ derivationType, path: keyPath })),
  });
  if (!keysResult.success) {
    throw createTrezorError("wallet_trezor_failed_to_get_address", keysResult.error, {
      chain: Chain.Cardano,
      derivationPath,
    });
  }

  const [publicKey, stakingKey] = keysResult.payload.map(({ node }) => Buffer.from(node.public_key, "hex")) as [
    Buffer,
    Buffer,
  ];
  const publicKeyHash = await getCardanoPublicKeyHash(publicKey);
  const address = await getCardanoAddressFromBytes(
    Buffer.concat([Buffer.from([mainnet.networkId]), publicKeyHash, await getCardanoPublicKeyHash(stakingKey)]),
  );

  async function signTransaction(txHex: string) {
    const params = await toTrezorCardanoTransaction(txHex, { address, path, stakingPath }, connect);
    const result = await TrezorConnect.cardanoSignTransaction(params);

    if (!result.success) {
      throw createTrezorError("wallet_trezor_failed_to_sign_transaction", result.error, { chain: Chain.Cardano });
    }

    return addTrezorWitnesses(txHex, result.payload, publicKey.toString("hex"));
  }

  return { getAddress: () => address, publicKey, publicKeyHash, signTransaction };
}
