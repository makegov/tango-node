### Added

- **DIBBS RFQ solicitation-document data**: `DibbsRfq` types the `details`, `approved_sources`, `reference_drawings` and `procurement_history` expands (Tango API 5.25.0) and the `text` expand (Tango API 5.26.0), each with its own model and parsed field types; all five need a Small plan or above.
- **`text.extracted_text` is retrieve-only**: `getDibbsRfq()` returns the full solicitation text, while `listDibbsRfqs()` returns only the counts and extraction status, and the API rejects `extracted_text` in a list shape with a 400.
- **Four `listDibbsRfqs()` filters**: `approved_source_cage_code`, `approved_part_number`, `reference_cage_code` and `prior_awardee_cage_code`, each taking several values joined by `|`; a Free key gets a 403 `tier_required`.
- **Opportunity and notice deadline fields**: `Opportunity`, `Notice` and `VehicleOpportunity` declare `response_timezone`, `deadline_suspect`, `deadline_suspect_reason` and `naics_source`, and `ContractVehicle` declares `name` and `program_acronym`, which the API already serves.

### Internal / Infra

- **Contract refreshed to Tango API 5.26.0**: re-vendored the filter/shape contract, recorded the four new RFQ filters as `|` OR lists, and regenerated the shape overlay and model keys.
