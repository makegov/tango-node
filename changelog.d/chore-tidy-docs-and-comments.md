### Internal / Infra

- **The fresh-contract CI gates read the contract source from the `TANGO_CONTRACT_REPO` secret** and skip with a notice until both it and `TANGO_API_REPO_ACCESS_TOKEN` are set.
