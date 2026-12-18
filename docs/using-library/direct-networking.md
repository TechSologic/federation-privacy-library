# Direct archive networking

Direct networking is an optional HTTPS transport for encrypted archive bytes,
including large message attachments. DHT bootstrap, discovery, publication,
Receive Address lookup, public-key lookup, messages and archive control requests
always use the onion network. There is no separate direct discovery or capability probe.

## Configuration and ownership

```ts
networking: { enabled: true, directOrigin: "https://node.example.com" }
```

Enabling requires an onion connector, an onion identity and a public HTTPS domain
origin without credentials, path, query or fragment. IP literals, local domains,
private DNS answers and mixed public/private answers are rejected. TLS verifies
the configured hostname and platform trust roots. Redirects are never followed.

The library learns the archive endpoint from the `x-unolock-archive-endpoint`
header on existing successful responses over the onion network from that exact onion service.
The receiving host advertises `network.archiveDirectOrigin` when enabled, or its
onion URL when disabled. This is a server transport detail: clients, signed DHT
records, archive metadata and authorization proofs remain unchanged. Existing
Safes, Receive Addresses and saved archives continue working without migration.

The built-in runtime handles these headers and transport selection automatically.
Host HTTP adapters use the same public interface:

```ts
// Discovery, messages and archive controls always use the onion network.
const control = await federation.network.connect(onionService, { signal });
// After a successful response on that onion connection only:
federation.network.acceptTorArchiveEndpoint(onionService, responseHeader);
// Encrypted archive bytes may use the learned HTTPS origin.
const transfer = await federation.network.connectArchive(onionService, { signal });
```

Only the adapter receiving a successful response through the authenticated onion
connection to that onion may call `acceptTorArchiveEndpoint`. Never learn an
endpoint from a client, a DHT record, another peer's assertions or a direct HTTPS
response. Missing, invalid or onion-valued headers clear the learned endpoint.
The in-memory cache holds at most 512 peers for five minutes; it is cleared on
policy changes and shutdown. Cold or expired entries use the onion network immediately, without
a discovery request. Their response can warm the cache for later archive parts.

Use the socket, HTTP `origin` and `pathPrefix` returned by the library. Preserve
request proof verification, streaming bounds and cancellation. The onion client provider
must detach its setup signal before returning a socket; the HTTP owner controls
request and streaming deadlines after handoff.

## Ingress and fallback

The public HTTPS proxy forwards `/federation-direct/` unchanged. The application
admits only these method/path pairs while direct policy is enabled:

- `POST /federation/v1/archive/object/read`
- `PUT /federation/v1/archive/object`
- `PUT /federation/v1/archive/multipart/part`
- `PUT /federation/v1/archive/relay/part`

DHT, public keys, messages, archive lists, grants, multipart initialization and
completion remain on onion listeners. Public proxies must block the unprefixed
federation namespaces. Reserve inbound capacity for requests over the onion network and retain
archive idle deadlines, byte limits and log redaction.

DNS and TLS setup failures may fall back to the onion network before any application bytes are
written. Once a request has started, the operation's durable owner controls
retries; the transport never replays an uncertain write. Direct failures have
bounded backoff. Disabling direct aborts pending direct setup and closes open
direct sockets. A remote withdrawal is learned on the next successful onion response;
a stale direct request can fail and its owner retries through the onion network.

## Bootstrap

Configure onion bootstrap peers. HTTPS bootstrap introductions, retained
onion-to-domain hints and the node-wide networking descriptor protocol are removed.
There is no capability refresh or direct discovery step.

## Privacy

Direct archive connections reveal server network addresses, timing and sizes.
The advertised endpoint links an HTTPS domain to an onion identity. Disabling
direct cannot undo information already disclosed. TLS protects transport; client
ciphertext, authenticated archive proofs and exact revision checks remain required.
Onion identity and discovery over the onion network remain mandatory in both modes.
