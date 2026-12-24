### Added

- **DIBBS RFQ solicitation-document expands are typed**: `DibbsRfq` declares `details`, `approved_sources`, `reference_drawings`, `procurement_history`, and `text`, each with its own model (`DibbsRfqDetails`, `DibbsRfqApprovedSource`, `DibbsRfqReferenceDrawing`, `DibbsProcurementHistoryEntry`, `DibbsRfqText`), and the client decodes them to those types.
- **eBuy CUI fields**: `EbuyRequestRecord.contains_cui` says whether any attachment is marked, or possibly marked, as Controlled Unclassified Information, and `EbuyAttachmentRecord` gains `cui_status` and `cui_marking`. The default shapes for `listEbuyRequests()` and `getEbuyRequest()` now request them, matching the API's default shapes.
- **Opportunity deadline and NAICS provenance fields**: `Opportunity`, `Notice`, and `VehicleOpportunity` declare `response_timezone`, `deadline_suspect`, `deadline_suspect_reason`, and `naics_source`.
- **`ContractVehicle` declares `name` and `program_acronym`.**

### Fixed

- **IT Dashboard defaults include the organization**: the default shapes for `listItDashboard()` and `getItDashboard()` now request `organization(*)`, as the API's default shapes do, so `organization` is no longer empty on a default call.

### Internal / Infra

- **The vendored API contract is refreshed to the API's 5.29.0 filter/shape contract**, which publishes response field types, and the shape overlay is regenerated from it. In the exported `GENERATED_NESTED` map, `Details` now holds the DIBBS RFQ details schema (the IT Dashboard investment's moved to `Details2`); the eLibrary schema is now one `GsaElibrary` entry with `active`, `listed`, `delisted_on`, and `source_data` typed (`GsaElibrary2` is gone); and `Awards.transactions` is a list of objects. Decoding of existing fields is unchanged.
