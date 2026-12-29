// SPDX-License-Identifier: AGPL-3.0-only
export const dhtPeerTimeoutMs = 15_000;
export const dhtWalkTimeoutMs = 30_000;

// Allow a placement walk and three write batches (eight replicas, three at a time).
export const dhtPublicationTimeoutMs = dhtWalkTimeoutMs + 3 * dhtPeerTimeoutMs;
