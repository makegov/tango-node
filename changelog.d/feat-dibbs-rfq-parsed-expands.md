### Added

- **Four `listDibbsRfqs()` filters**: `approved_source_cage_code`, `approved_part_number`, `reference_cage_code` and `prior_awardee_cage_code`, each taking several values joined by `|`; a Free key gets a 403 `tier_required`.
- **`text.extracted_text` is documented as retrieve-only**: `getDibbsRfq()` returns the full solicitation text, while `listDibbsRfqs()` returns only the counts and extraction status, and the API rejects `extracted_text` in a list shape with a 400.

### Internal / Infra

- **The four new RFQ filters are recorded as `|` OR lists** in `contracts/or_filters.json`.
