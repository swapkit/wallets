import { createHash, createPublicKey, verify } from "node:crypto";
import { decodeBase58, encodeBase58, keccak256, recoverAddress, SigningKey } from "ethers";

// Checks signatures from each network's own specification, sharing no code with the SDK that made and verified them

export type Signed = { address: string; fields: Record<string, string>; message: string; signature: string };

const sha256 = (...parts: Uint8Array[]) => createHash("sha256").update(Buffer.concat(parts)).digest();

function verifyEd25519(message: Uint8Array, signature: Uint8Array, publicKey: Uint8Array) {
  if (signature.length !== 64 || publicKey.length !== 32) return false;
  const der = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), publicKey]);
  return verify(null, message, createPublicKey({ format: "der", key: der, type: "spki" }), signature);
}

function uint(value: number | bigint, bytes: number, littleEndian = false) {
  const buffer = Buffer.from(
    BigInt(value)
      .toString(16)
      .padStart(bytes * 2, "0"),
    "hex",
  );
  return littleEndian ? buffer.reverse() : buffer;
}

const MASK = (1n << 64n) - 1n;
const BLAKE_IV = [
  0x6a09e667f3bcc908n,
  0xbb67ae8584caa73bn,
  0x3c6ef372fe94f82bn,
  0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n,
  0x9b05688c2b3e6c1fn,
  0x1f83d9abfb41bd6bn,
  0x5be0cd19137e2179n,
] as const;
const SIGMA = [
  "0123456789abcdef",
  "ea489fd61c02b753",
  "b8c052fdae367194",
  "7931dcbe265a40f8",
  "905724afe1bc683d",
  "2c6a0b834d75fe19",
  "c51fed4a0763928b",
  "db7ec13950f4862a",
  "6fe9b308c2d714a5",
  "a2847615fb9e3cd0",
].map((row) => [...row].map((digit) => Number.parseInt(digit, 16)));

// RFC 7693, unkeyed: Node only offers the 64 byte output
export function blake2b(input: Uint8Array, outputLength: number) {
  const state: bigint[] = [...BLAKE_IV];
  state[0] = (state[0] ?? 0n) ^ 0x01010000n ^ BigInt(outputLength);
  const blocks = Math.max(1, Math.ceil(input.length / 128));
  const padded = Buffer.alloc(blocks * 128);
  padded.set(input);

  for (let block = 0; block < blocks; block++) {
    const isLast = block === blocks - 1;
    const words = Array.from({ length: 16 }, (_, i) => padded.readBigUInt64LE(block * 128 + i * 8));
    const v: bigint[] = [...state, ...BLAKE_IV];
    v[12] = (v[12] ?? 0n) ^ BigInt(isLast ? input.length : (block + 1) * 128);
    if (isLast) v[14] = (v[14] ?? 0n) ^ MASK;

    const at = (i: number) => v[i] ?? 0n;
    const rotate = (value: bigint, bits: bigint) => ((value >> bits) | (value << (64n - bits))) & MASK;
    const mix = (a: number, b: number, c: number, d: number, x = 0n, y = 0n) => {
      v[a] = (at(a) + at(b) + x) & MASK;
      v[d] = rotate(at(d) ^ at(a), 32n);
      v[c] = (at(c) + at(d)) & MASK;
      v[b] = rotate(at(b) ^ at(c), 24n);
      v[a] = (at(a) + at(b) + y) & MASK;
      v[d] = rotate(at(d) ^ at(a), 16n);
      v[c] = (at(c) + at(d)) & MASK;
      v[b] = rotate(at(b) ^ at(c), 63n);
    };

    for (let round = 0; round < 12; round++) {
      const order = SIGMA[round % 10] ?? [];
      const word = (i: number) => words[order[i] ?? 0];
      for (let i = 0; i < 4; i++) mix(i, i + 4, i + 8, i + 12, word(i * 2), word(i * 2 + 1));
      for (let i = 0; i < 4; i++)
        mix(i, 4 + ((i + 1) % 4), 8 + ((i + 2) % 4), 12 + ((i + 3) % 4), word(8 + i * 2), word(9 + i * 2));
    }
    for (let i = 0; i < 8; i++) state[i] = (state[i] ?? 0n) ^ at(i) ^ at(i + 8);
  }

  return Buffer.concat(state.map((word) => uint(word, 8, true))).subarray(0, outputLength);
}

// Signed as "Zcash Signed Message:\n"; the key recovered from the signature has to hash to the t1 address
function verifyZcash({ address, message, signature }: Signed) {
  const withLength = (text: string) => {
    const bytes = Buffer.from(text);
    if (bytes.length > 252) throw new Error("Only short messages are supported");
    return Buffer.concat([uint(bytes.length, 1), bytes]);
  };
  const digest = sha256(sha256(withLength("Zcash Signed Message:\n"), withLength(message)));
  const bytes = Buffer.from(signature, "base64");
  const header = bytes[0] ?? 0;
  if (bytes.length !== 65 || header < 31 || header > 34) return false;

  const [r, s] = [bytes.subarray(1, 33), bytes.subarray(33)].map((part) => `0x${part.toString("hex")}`);
  const recovered = SigningKey.recoverPublicKey(digest, { r: r ?? "", s: s ?? "", v: 27 + ((header - 31) % 2) });
  const publicKey = Buffer.from(SigningKey.computePublicKey(recovered, true).slice(2), "hex");
  const payload = Buffer.concat([
    Buffer.from("1cb8", "hex"),
    createHash("ripemd160").update(sha256(publicKey)).digest(),
  ]);
  return encodeBase58(Buffer.concat([payload, sha256(sha256(payload)).subarray(0, 4)])) === address;
}

// Intent 3, 0, 0 and the BCS message; the address is the hash of the key type and the key
function verifySui({ address, message, signature }: Signed) {
  const text = Buffer.from(message);
  if (text.length > 127) throw new Error("Only short messages are supported");
  const digest = blake2b(Buffer.concat([Buffer.from([3, 0, 0, text.length]), text]), 32);
  const bytes = Buffer.from(signature, "base64");
  const keyType = bytes[0];
  const publicKey = bytes.subarray(65);
  const owner = `0x${blake2b(Buffer.concat([Buffer.from([0]), publicKey]), 32).toString("hex")}`;
  return keyType === 0 && owner === address && verifyEd25519(digest, bytes.subarray(1, 65), publicKey);
}

type Cell = { data: Buffer; refs: Cell[]; hash: Buffer; depth: number };

// Bag of cells with a single root and no exotic cells, enough for a wallet state init
function parseCell(boc: Buffer): Cell {
  const flags = boc[4] ?? 0;
  const size = flags & 7;
  const offsetBytes = boc[5] ?? 0;
  const count = boc.readUIntBE(6, size);
  const start = 6 + size * 3 + offsetBytes;
  let position = start + size + (flags & 0x80 ? count * offsetBytes : 0);

  const raw = Array.from({ length: count }, () => {
    const descriptors = boc.subarray(position, position + 2);
    const [refCount, bits] = [(descriptors[0] ?? 0) & 7, descriptors[1] ?? 0];
    position += 2;
    const data = boc.subarray(position, position + Math.ceil(bits / 2));
    position += data.length;
    const refs = Array.from({ length: refCount }, (_, i) => boc.readUIntBE(position + i * size, size));
    position += refCount * size;
    return { data, descriptors, refs };
  });

  const build = (index: number): Cell => {
    const cell = raw[index];
    if (!cell) throw new Error("Malformed bag of cells");
    const refs = cell.refs.map(build);
    const depth = refs.length ? 1 + Math.max(...refs.map((ref) => ref.depth)) : 0;
    const hash = sha256(
      cell.descriptors,
      cell.data,
      ...refs.map((ref) => uint(ref.depth, 2)),
      ...refs.map((ref) => ref.hash),
    );
    return { data: cell.data, depth, hash, refs };
  };
  return build(boc.readUIntBE(start, size));
}

// The state init hashes to the address, and in the v3 and v4 wallets its data holds the key after two 4 byte numbers
function tonKeyFromStateInit(stateInit: string, addressHash: Buffer) {
  const root = parseCell(Buffer.from(stateInit, "base64"));
  return root.hash.equals(addressHash) ? root.refs[1]?.data.subarray(8, 40) : undefined;
}

// TON Connect signData of a text; without a public key, it comes from the state init
export function verifyTon({ address, fields, message, signature }: Signed, publicKey?: Uint8Array) {
  const raw = Buffer.from(address, "base64url");
  const [workchain, addressHash] = [raw.readInt8(1), raw.subarray(2, 34)];
  const key = publicKey ?? tonKeyFromStateInit(fields["Wallet state init"] ?? "", addressHash);
  const [domain, text] = [Buffer.from(fields.Domain ?? ""), Buffer.from(message)];
  const digest = sha256(
    Buffer.from([0xff, 0xff]),
    Buffer.from("ton-connect/sign-data/"),
    uint(workchain < 0 ? 0xffffffff : 0, 4),
    addressHash,
    uint(domain.length, 4),
    domain,
    uint(Number(fields.Timestamp), 8),
    Buffer.from("txt"),
    uint(text.length, 4),
    text,
  );
  return !!key && verifyEd25519(digest, Buffer.from(signature, "base64"), key);
}

type Cbor = number | boolean | string | Buffer | Cbor[] | Map<Cbor, Cbor>;

// Only what COSE_Sign1 and COSE_Key use
function parseCbor(bytes: Buffer) {
  let position = 0;
  const read = (): Cbor => {
    const initial = bytes[position++] ?? 0;
    const [major, info] = [initial >> 5, initial & 31];
    if (major === 7) return info === 21;
    const width = info < 24 ? 0 : 2 ** (info - 24);
    const value = width ? bytes.readUIntBE(position, width) : info;
    position += width;
    if (major === 0) return value;
    if (major === 1) return -1 - value;
    if (major === 4) return Array.from({ length: value }, read);
    if (major === 5) return new Map(Array.from({ length: value }, () => [read(), read()] as const));
    const content = bytes.subarray(position, position + value);
    position += value;
    return major === 3 ? content.toString() : content;
  };
  return read();
}

function cborBytes(major: number, content: Uint8Array) {
  const size = content.length;
  const head = size < 24 ? [major | size] : size < 256 ? [major | 24, size] : [major | 25, size >> 8, size & 255];
  return Buffer.concat([Buffer.from(head), content]);
}

function bech32Bytes(address: string) {
  const digits = [...address.slice(address.lastIndexOf("1") + 1, -6)];
  const bits = digits.map((digit) => "qpzry9x8gf2tvdw0s3jn54khce6mua7l".indexOf(digit).toString(2).padStart(5, "0"));
  return Buffer.from((bits.join("").match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
}

// CIP-8: the key hashes to the payment part of the address, and the address is in the signed header
function verifyCardano({ address, fields, message, signature }: Signed) {
  const key = parseCbor(Buffer.from(fields["Public key"] ?? "", "hex")) as Map<Cbor, Cbor>;
  const [header, , payload, signatureBytes] = parseCbor(Buffer.from(signature, "hex")) as [
    Buffer,
    Cbor,
    Buffer,
    Buffer,
  ];
  const publicKey = key.get(-2) as Buffer;
  const owner = bech32Bytes(address);
  const signedAddress = (parseCbor(header) as Map<Cbor, Cbor>).get("address") as Buffer;
  const signed = Buffer.concat([
    Buffer.from([0x84]),
    cborBytes(0x60, Buffer.from("Signature1")),
    cborBytes(0x40, header),
    cborBytes(0x40, Buffer.alloc(0)),
    cborBytes(0x40, payload),
  ]);
  return (
    payload.equals(Buffer.from(message)) &&
    signedAddress.equals(owner) &&
    blake2b(publicKey, 28).equals(owner.subarray(1, 29)) &&
    verifyEd25519(signed, signatureBytes, publicKey)
  );
}

// NEP-413: tag, message, nonce, recipient and no callback, in Borsh. A new account is named after its key
function verifyNear({ address, fields, message, signature }: Signed) {
  const text = (value: string) => Buffer.concat([uint(Buffer.byteLength(value), 4, true), Buffer.from(value)]);
  const digest = sha256(
    uint(2147484061, 4, true),
    text(message),
    Buffer.from(fields.Nonce ?? "", "base64"),
    text(fields.Recipient ?? ""),
    Buffer.from([0]),
  );
  const publicKey = uint(decodeBase58((fields["Public key"] ?? "").replace("ed25519:", "")), 32);
  return publicKey.toString("hex") === address && verifyEd25519(digest, Buffer.from(signature, "base64"), publicKey);
}

// Solana signs the UTF-8 text as it is, and the address is the public key
function verifySolana({ address, message, signature }: Signed) {
  return verifyEd25519(Buffer.from(message), uint(decodeBase58(signature), 64), uint(decodeBase58(address), 32));
}

// TIP-191: the prefix counts bytes, and the address is 0x41 plus the EVM one of the recovered key
function verifyTron({ address, message, signature }: Signed) {
  const text = Buffer.from(message);
  const digest = keccak256(Buffer.concat([Buffer.from(`\x19TRON Signed Message:\n${text.length}`), text]));
  const payload = Buffer.from(`41${recoverAddress(digest, signature).slice(2)}`, "hex");
  return encodeBase58(Buffer.concat([payload, sha256(sha256(payload)).subarray(0, 4)])) === address;
}

export const INDEPENDENT_CHECKS = {
  ADA: verifyCardano,
  NEAR: verifyNear,
  SOL: verifySolana,
  SUI: verifySui,
  TON: verifyTon,
  TRON: verifyTron,
  ZEC: verifyZcash,
} satisfies Record<string, (signed: Signed) => boolean>;
