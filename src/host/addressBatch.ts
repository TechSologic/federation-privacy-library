import { normalizeSha256HexAddressHash } from "../protocol/lookupRecords.js";

/** One bounded queue snapshot. A worker owns an address through all of its
 * durable effects. Other workers can advance while one onion is slow. */
export async function runAddressBatch<T extends { addressHash: string }>(
  records: readonly T[],
  concurrency: number,
  stopped: () => boolean,
  processRecord: (record: T) => Promise<void>,
): Promise<void> {
  const groups = new Map<string, T[]>();
  for (const record of records) {
    const key = normalizeSha256HexAddressHash(record.addressHash);
    const group = groups.get(key);
    if (group) group.push(record);
    else groups.set(key, [record]);
  }

  const ready = Array.from(groups.values(), (items) => ({ items, index: 0 }));
  let next = 0;
  let failed = false;
  const worker = async () => {
    try {
      while (next < ready.length && !failed && !stopped()) {
        const group = ready[next++];
        await processRecord(group.items[group.index++]);
        // Give waiting addresses a turn before another potentially slow
        // connection to the same address. At most one entry per input record.
        if (group.index < group.items.length) ready.push(group);
      }
    } catch (error) {
      failed = true;
      throw error;
    }
  };
  // Never release the batch or its provider receipts while a sibling can still
  // acknowledge custody, write a retry, or complete a publication claim.
  const results = await Promise.allSettled(
    Array.from({ length: Math.min(concurrency, groups.size) }, worker),
  );
  const failure = results.find((result) => result.status === "rejected");
  if (failure) throw failure.reason;
}
