### Internal / Infra

- **The shape-overlay generator reads response field types from the API contract**: the contract now publishes each shape field's type and whether each expand is a list, and `npm run generate-shape-overlay` uses them ahead of prod's observations and the name heuristics, which remain the fallback for fields the contract types `unknown` or a contract that predates the keys. The mapping is in `docs/DEVELOPERS.md`; the committed overlay is unchanged until the vendored contract carries the new keys.
