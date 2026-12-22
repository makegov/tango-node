### Internal / Infra

- **The fresh-contract CI gates read the API source repo from the `TANGO_CONTRACT_REPO` secret**: they skip with a notice until both it and `TANGO_API_REPO_ACCESS_TOKEN` are set, and code comments, docs, and workflow messages describe API behavior without pointing at non-public repositories.
