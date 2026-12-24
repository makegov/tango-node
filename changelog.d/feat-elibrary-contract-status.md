### Added

- **GSA eLibrary contracts carry their listing status**: `GsaElibraryContract` and the `gsa_elibrary` contract embedded on an IDV gain `active`, `listed`, `delisted_on`, and `current_option_period_end_date`, and `ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL` now requests all four.
- **`active` and `delisted` filters on `listGsaElibraryContracts()`**: narrow the list by listing status.

### Changed

- **`listGsaElibraryContracts()` returns only active contracts by default**: the API now lists only contracts GSA still lists whose current option period ends today or later, unless `active` or `delisted` is passed; `getGsaElibraryContract()` still returns a contract whatever its status.
