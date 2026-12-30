<!-- markdownlint-disable MD024 MD013 -->

# Changelog

All notable changes to `@makegov/tango-node` will be documented in this file.

This project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [3.3.1] - 2026-12-30

### Fixed

- **An id or code that contains `/`, or is `.` or `..`, is refused before a request goes out**: a method that puts one in the path now rejects with `TangoValidationError`. No id the API accepts contains a slash.

## [3.3.0] - 2026-12-29

### Added

- **Four `listDibbsRfqs()` filters**: `approved_source_cage_code`, `approved_part_number`, `reference_cage_code` and `prior_awardee_cage_code`, each taking several values joined by `|`; a Free key gets a 403 `tier_required`.
- **`text.extracted_text` is documented as retrieve-only**: `getDibbsRfq()` returns the full solicitation text, while `listDibbsRfqs()` returns only the counts and extraction status, and the API rejects `extracted_text` in a list shape with a 400.

### Internal / Infra

- **The four new RFQ filters are recorded as `|` OR lists** in `contracts/or_filters.json`.

## [3.2.0] - 2026-12-23

### Added

- **DIBBS RFQ solicitation-document expands are typed**: `DibbsRfq` declares `details`, `approved_sources`, `reference_drawings`, `procurement_history`, and `text`, each with its own model (`DibbsRfqDetails`, `DibbsRfqApprovedSource`, `DibbsRfqReferenceDrawing`, `DibbsProcurementHistoryEntry`, `DibbsRfqText`), and the client decodes them to those types.
- **eBuy CUI fields**: `EbuyRequestRecord.contains_cui` says whether any attachment is marked, or possibly marked, as Controlled Unclassified Information, and `EbuyAttachmentRecord` gains `cui_status` and `cui_marking`. The default shapes for `listEbuyRequests()` and `getEbuyRequest()` now request them, matching the API's default shapes.
- **Opportunity deadline and NAICS provenance fields**: `Opportunity`, `Notice`, and `VehicleOpportunity` declare `response_timezone`, `deadline_suspect`, `deadline_suspect_reason`, and `naics_source`.
- **`ContractVehicle` declares `name` and `program_acronym`.**

### Fixed

- **IT Dashboard defaults include the organization**: the default shapes for `listItDashboard()` and `getItDashboard()` now request `organization(*)`, as the API's default shapes do, so `organization` is no longer empty on a default call.

### Internal / Infra

- **The vendored API contract is refreshed to the API's 5.29.0 filter/shape contract**, which publishes response field types, and the shape overlay is regenerated from it. In the exported `GENERATED_NESTED` map, `Details` now holds the DIBBS RFQ details schema (the IT Dashboard investment's moved to `Details2`); the eLibrary schema is now one `GsaElibrary` entry with `active`, `listed`, `delisted_on`, and `source_data` typed (`GsaElibrary2` is gone); and `Awards.transactions` is a list of objects. Decoding of existing fields is unchanged.

## [3.1.0] - 2026-12-23

### Added

- **GSA eLibrary contracts carry their listing status**: `GsaElibraryContract` and the `gsa_elibrary` contract embedded on an IDV gain `active`, `listed`, `delisted_on`, and `current_option_period_end_date`, and `ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL` now requests all four.
- **`active` and `delisted` filters on `listGsaElibraryContracts()`**: narrow the list by listing status.

### Changed

- **`listGsaElibraryContracts()` returns only active contracts by default**: the API now lists only contracts GSA still lists whose current option period ends today or later, unless `active` or `delisted` is passed; `getGsaElibraryContract()` still returns a contract whatever its status.

### Internal / Infra

- **The shape-overlay generator reads response field types from the API contract**: the contract now publishes each shape field's type and whether each expand is a list, and `npm run generate-shape-overlay` uses them ahead of prod's observations and the name heuristics, which remain the fallback for fields the contract types `unknown` or a contract that predates the keys. The mapping is in `docs/DEVELOPERS.md`; the committed overlay is unchanged until the vendored contract carries the new keys.
- **The fresh-contract CI gates read the contract source from the `TANGO_CONTRACT_REPO` secret** and skip with a notice until both it and `TANGO_API_REPO_ACCESS_TOKEN` are set.

## [3.0.0] - 2026-12-16

### Added

- **`verifyWebhookSignature(body, header, secrets, options?)` verifies `X-Tango-Webhook-Signature`** (Tango API 5.22.0), the header that signs `"<t>." + raw body` so a captured delivery can't be replayed: it rejects a `t` more than `toleranceSeconds` (default 300) from now, accepts any matching `v1`, and takes several secrets for a rotation. `verifyWebhookSignatureOrThrow` throws a `WebhookSignatureVerificationError` whose `reason` names the failed check, and `generateWebhookSignature`, `generateTimestampedSignature`, `parseWebhookSignatureHeader`, `WEBHOOK_SIGNATURE_HEADER`, `LEGACY_SIGNATURE_HEADER`, and `DEFAULT_SIGNATURE_TOLERANCE_SECONDS` round it out.
- **`rotateWebhookEndpointSecret(id, { overlapHours })`** issues a new signing secret and returns it once, typed `WebhookEndpointWithSecret`; the old secret keeps signing for `overlapHours` (default 24, 0 to 168).
- **`previous_secret_expires_at` on `WebhookEndpoint`**, parsed to a `Date`: when a rotated-out secret stops signing, or `null`.
- **`WebhookReceiver` takes `additionalSecrets`, `toleranceSeconds`, and `acceptLegacySignature`**, and each `Delivery` records `webhookSignatureHeader` and `verificationFailure`; `tango-node webhooks listen` takes `--accept-legacy-signature`.

### Changed

- **`WebhookEndpoint.secret` is optional**: the API returns it only on create and rotate, so list, get, and update responses no longer carry it. `createWebhookEndpoint()` now returns `WebhookEndpointWithSecret`, whose `secret` is always set.
- **`sign()` and `deliver()` set both signature headers**, as Tango does, and return the new one as `webhookSignature`; a `timestamp` option fixes its `t`.

### Breaking

- **`WebhookReceiver` and `webhooks listen` verify `X-Tango-Webhook-Signature` by default**, so a delivery carrying only the legacy `X-Tango-Signature` gets a 401 unless `acceptLegacySignature` (`--accept-legacy-signature`) is set. Tango sends both headers from API 5.22.0; a receiver on this version facing an older Tango rejects every delivery.

### Deprecated

- **`verifySignature` and `SIGNATURE_HEADER`**, which check and name the body-only `X-Tango-Signature` header: it carries no timestamp and gets no rotation overlap. Use `verifyWebhookSignature`, and `LEGACY_SIGNATURE_HEADER` where you still mean the old header. `docs/WEBHOOKS.md` covers the migration. Tango stops sending the header in API v6.1.0 (January 2027).

## [2.0.0] - 2026-12-10

### Added

- **The client identifies itself as `tango-node/<version>`** in the `User-Agent` of every request, the version read from `package.json` at build time, so the API can tell this SDK's traffic apart; Node's own `node` user agent went out before. The new `userAgent` client option replaces it, like tango-go's `WithUserAgent` and tango-python's `user_agent`.
- **`defaultShapeMode` client option** (`new TangoClient({ defaultShapeMode })`, typed `DefaultShapeMode`). `"minimal"`, the default, keeps sending each method's `ShapeConfig` preset when a call passes no `shape`; `"api_default"` sends none, so the API applies its own default fields. A call's own `shape` still wins, and `shape: ""` still sends none, in either mode; any other mode throws a `RangeError`.
- **`EbuyOpportunityRecord` and `isEbuyOpportunity(row)`** for `listOpportunities()` rows from the eBuy listing (`domain` set to `ebuy` or `sam,ebuy`), whose declared return type is now `Opportunity | EbuyOpportunityRecord`. The record types the fixed keys the API sends for every eBuy row, with `posted_at` and `closes_at` parsed to `Date` and a key the API adds later in `extra`; the guard narrows a row to it.
- **Financial-assistance awards** (Tango API 5.12.0). USAspending's grant, loan, direct-payment and other assistance awards, one endpoint per group under `/api/assistance/`. Each group gets a cursor-paginated list, a get by `key`, and the award's `/transactions/` and `/listings/` sub-routes: `listAssistanceGrants` / `getAssistanceGrant` / `listAssistanceGrantTransactions` / `listAssistanceGrantListings`, and the same four for `Loan(s)`, `DirectPayment(s)` and `Other`, plus `iterateAssistanceGrants`, `iterateAssistanceLoans`, `iterateAssistanceDirectPayments` and `iterateAssistanceOther`. All 30 of the API's filters are typed on `ListAssistanceAwardsOptions` under the API's own names, including `fain`, `uri`, `cfda_number`, `assistance_type`, `record_type`, `disaster_emergency_fund_code`, `funding_opportunity_number`, `pop_state` / `pop_country` / `pop_zip` and `obligated_gte` / `obligated_lte`. The four groups share one `AssistanceAward` model interface and shape schema, and the `ShapeConfig.ASSISTANCE_AWARDS_MINIMAL` default, which is the API's own default shape.

  The lists are keyset-only, so they take a `cursor` and reject `page`; the sub-routes are page-numbered, with transactions capped at 500 per page and listings at 100. A retired award key still resolves to the award that carries it now. To compare dollar amounts across groups, use `pragmatic_obligations`: the obligation for grants and payments, the subsidy cost for loans. These are awards already obligated; grant opportunities remain `listGrants()`.
- **`detail`, `code`, and `issues` on every `TangoAPIError`**, whatever the status; `issues` used to exist only on a 400. `detail` reads the body's `error` when it has no `detail`, which is how the API sends most errors today; `code` and `issues` are `null` and empty when the body has none (see `docs/CLIENT.md#error-handling`).
- **`TangoRateLimitError.waitInSeconds`**: the full wait the API asked for, from the body's `wait_in_seconds` or else `Retry-After`, never capped.
- **`ShapeConfig.BUDGET_ACCOUNTS_MINIMAL`, `CONTRACT_APPEALS_MINIMAL`, `CONTRACT_APPEALS_COMPREHENSIVE`, `EBUY_REQUESTS_MINIMAL`, `EBUY_REQUESTS_COMPREHENSIVE`, and `SUBGRANTS_MINIMAL`**, with tango-python's values; `BUDGET_ACCOUNTS_MINIMAL` equals the API's own budget-account default.
- **`joiner` on `ListOptionsBase` and `getEntity()`**, so every shaped list types it; it is sent only alongside `flat`.
- **`shape`, `flat`, `flatLists`, and `joiner` on fourteen detail methods** that took none: `getAgency()`, `getOffice()`, `getDepartment()`, `getNaics()`, `getPsc()`, `getMasSin()`, `getAssistanceListing()`, `getBusinessType()`, `getOrganization()`, `getOta()`, `getOtidv()`, `getSubaward()`, `getProtest()`, and `getItDashboard()`.
- **Shaping options on `listAgencies()`, `listBusinessTypes()`, `listItDashboard()`, `listProtests()`, and `listLcats()`**, which could not send `shape`, `flat`, `flatLists`, or `joiner` through typed options.
- **`exact` on `listContracts()`, `listIdvs()`, `listOpportunities()`, `listNotices()`, and the four assistance award lists**: `true` asks for an exact `count` instead of the query planner's estimate.
- **`idv_key` on `listIdvChildIdvs()` and `iterateIdvChildIdvs()`**, typed on the new `ListIdvChildIdvsOptions`, sends the API's `key` filter, a child IDV's own award key; `key` there already names the parent IDV, so the filter couldn't be sent. Several keys OR together, like `key` on `listIdvAwards()`.
- **`verbose` on `listSledOpportunities()`, `search` on `listVehicleAwardees()`, `joiner` on `getBudgetAccount()`**, and the subaward filters (`award_key`, `awarding_agency`, `funding_agency`, `fiscal_year` and its bounds, `prime_uei`, `sub_uei`, `recipient`) typed on `listEntitySubawards()`.
- **An `iterate*` helper for every paginated list**: 51 new ones, each following `next` with its route's own `page` or `cursor`. `iterate()` accepts every list name, takes a sub-resource list's parent id first, as in `iterate("listEntityContracts", uei, options)`, and types its options and rows by the method named.
- **Subgrants**: `listSubgrants()`, `getSubgrant()`, `listAssistance{Grant,Loan,DirectPayment,Other}Subgrants()`, and `listEntitySubgrants()`, with `iterate*` twins and typed `ListSubgrantsOptions`, returning the `Subgrant` model. Subgrants are subawards under grants; the API serves them only where enabled.
- **Models for every shaped resource**, adding `OTA`, `OTIDV`, `Subaward`, `Subgrant`, `GsaElibraryContract`, `Lcat`, `Organization`, `Office`, `ITDashboardInvestment`, and one per lookup resource, plus `CodeDescription`.
- **`domain` option on `listOpportunities()`.** Picks which listing to search; the API defaults to `"sam"` and returns a 400 for a value it doesn't accept. Unset by default, so existing calls send the same request.
- **`PaginatedResponse.upstreamWarnings`** lists the parts of a combined listing the API couldn't include in the page, such as `ebuy: unavailable` or `ebuy: user token required`, read from the response's top-level `upstream_warnings`. It is `null` when the page has none, and a non-empty list means a short page is not evidence that the missing source has no matches.
- **Award announcements** (Tango API 5.14.0). `listAwardAnnouncements(options)` and `getAwardAnnouncement(uuid, options)` over `/api/news/award_announcements/`, plus `AwardAnnouncement` and `AwardAnnouncementAwardee` model types, a registered shape schema with the `awardees(...)` and `organization(...)` expands, and the `AWARD_ANNOUNCEMENTS_MINIMAL` / `AWARD_ANNOUNCEMENTS_COMPREHENSIVE` defaults. Available at every tier. Every row names its `source`: `official_release` is the Department of War's daily contracts release, and `makegov_generated` rows are written by MakeGov from FPDS data with a language model and are not government text. All twenty of the API's filters are typed options on `ListAwardAnnouncementsOptions`, including `source`, `agency`, `piid`, `awardee`, `uei` and `include_withdrawn`, and `ordering` takes `published_date`, `amount` or `rank`. `text` can pass 16,000 characters, so the list default leaves it out and the detail default includes it. A list hides announcements DoD later withdrew unless `include_withdrawn` is `true`; `getAwardAnnouncement()` still returns them. The `alerts.award_announcement.match` event works through `createWebhookAlert({ query_type: "award_announcement", ... })`, which needed no SDK change.

### Changed

- The vendored API contract now tracks Tango API 5.20.3. The filters and resources it adds that the SDK doesn't type yet are recorded as known gaps in both conformance baselines. From 5.20.2 a protest docket's `decision_text` is Enterprise-only, like the case's own, and the doc comments on `ProtestRecord.decision_text` and `ProtestDocket.decision_text` say the key is absent, not null, below that tier.
- **Behavior change: only a `GET` is retried.** A failed `POST`, `PATCH`, or `DELETE` (`createWebhookEndpoint()`, `createWebhookAlert()`, `resolve()`, `validate()`, every `update*` and `delete*`) used to be retried up to 3 times, which could repeat a write that had already landed.
- **Behavior change: a 429 asking for more than 10 seconds raises at once.** `Retry-After` was capped at 10 seconds, so a daily-limit lockout was slept on and retried 3 times before failing; it now throws `TangoRateLimitError` immediately with the full wait in `waitInSeconds`.
- **`limitType` reports `"premium_daily"`** for a per-endpoint premium daily budget, matching tango-python; it used to report `"daily"`.
- **Behavior change: `limit` is no longer capped client-side.** Every list sent at most 100 (500 on transactions); the SDK now sends `limit` as given, and the API clamps it to the route's own maximum, which is higher on reference lists and on enterprise keyset lists.
- **`ShapeConfig.SLED_OPPORTUNITIES_MINIMAL` and `SLED_OPPORTUNITIES_COMPREHENSIVE` include `delisted_at`**, matching tango-python, so the SLED defaults say when a portal stopped listing a solicitation.
- **Behavior change: 28 more methods send a default shape**, as tango-python does, so a call with no `shape` returns that preset's fields rather than the API's wider default; `docs/SHAPES.md` lists each method's preset. Pass `shape: ""` for the API's default.
- **Behavior change: default `limit` matches tango-python.** The four assistance `…Listings()` methods page at 10 (was 25) and `getContractTransactions()` at 100 (was 25).
- **List, get, and iterate methods return typed models, not `Record<string, unknown>`.** Fields follow the API's shape tree, all optional (see `docs/API_REFERENCE.md#typed-models`).
- **Breaking for type-checked callers: the existing model interfaces changed shape.** Formerly required fields such as `IDV.key` and `Opportunity.title` are optional and most fields admit `null`, so code reading them as always present may need a check; `getAgency()` returns `Agency`, not `AgencyRecord`.
- **Every typed filter the API reads as several values takes an array**, per `contracts/or_filters.json`: OR filters such as `naics`, `uei`, `state`, and most full-text `search` options are typed `string | string[]`, and every `ordering` and `listOpportunities()`'s `domain` take an array.

### Breaking

- **38 `BudgetAccount` money and ratio fields come back as decimal strings**, parsed like every other amount, where they were numbers.
- **`BudgetAccountAppendix.request` is a `BudgetAccountAppendixRequest`**, typing the sixteen `requested_*` object-class amounts the API sends, each a decimal string; it was a `Record<string, number | null>` of numbers.
- **`Exclusion.references` is an `ExclusionReference`** with the `exclusionName` and `type` the API sends, like `ExclusionAddress`; it was a `Record<string, unknown>`, and a key the interface doesn't declare goes in `extra`.
- **A SLED revision's `changes` is a `SledRevisionChanges`**, on `SledRevisionPayload` and `SledOpportunityRevision`, where it was a `Record<string, unknown>`: each field that moved is a `{ from, to }` pair, text as strings, `due_date` and `posted_date` parsed to `Date`, and `category_codes` as code lists, while `files` lists the `added`, `removed`, and `replaced` document paths. A `description` over 500 characters comes as a `SledRevisionTruncatedText` with its first 500 characters and full `length`, so `from` and `to` there are `string | SledRevisionTruncatedText`.
- **Fourteen objects typed `Record<string, unknown>` have interfaces**, such as `ExclusionAddress`, `FederalObligationTotals`, `ForecastContact`, and `VehicleMetrics`, and the legislative mandates are `CodeDescription`; keys the interfaces don't declare go in `extra`.
- **Every field has one type, whatever JSON type the API sends it as**, the same type in all four SDKs, from the shared record of what prod sends (`contracts/observed_types.json`). The client reads each form the API uses (a code sent as an integer, a count as a digit string, a flag as `Y` or `N`, an object as JSON text) as that one type. 134 model fields change type:
  - Codes are strings, not numbers: `naics_code` on `Contract`, `IDV`, `IDVAward`, `ContractVehicle`, `Opportunity`, `Vehicle`, `VehicleAwardee`, `VehicleAwardeeOrder`, and `VehicleOpportunity`; `Naics.code`, `Department.code`, `OpportunityDepartment.code`, `department_id` on `Opportunity` and `VehicleOpportunity` (the department's CGAC code), `Office.department_code`, `Psc.level_1_category_code`, and `ITDashboardInvestment.agency_code` and `bureau_code`. These were `number | string` and are strings: `dod_transaction_number` on `Contract`, `IDV`, `VehicleAwardee`, and `VehicleAwardeeOrder`, and `ITDashboardInvestmentDetails`' `it_infrastructure_and_management_type`, `mission_delivery_and_management_support_area`, `national_security_system_identifier`, and `shared_services_identifier`. A `naics` expand is `CodeDescription`, and `AwardNaics` is removed.
  - Counts and years are numbers: `number_of_actions` on `IDV` and `VehicleAwardee`, `NaicsSizeStandards.employee_limit`, `Organization.obligation_rank`, and `BudgetSourceAnomalyRow.fiscal_period` (all `number | string`), and `OpportunityNoticeHistoryEntry.index` (`string`).
  - Money and ratios are decimal strings, not numbers: ten of the 38 `BudgetAccount` fields above (`actual_vs_requested_contract`, `actual_vs_requested_contract_capped`, `contract_obligated`, `contract_obligated_5yr_cagr`, `contract_obligated_estimated`, `contract_obligated_yoy_pct`, `contract_outlayed`, `contract_share_of_obligated`, `contract_share_of_obligated_capped`, and `unlinked_obligated`); `NaicsSizeStandards.revenue_limit`; `GrantFundingDetails.award_floor` and `estimated_total_funding`, which join `award_ceiling` as decimal strings though the API stores all three as integers; nine `VehicleMetrics` fields (every one but the three counts); `SledEstimatedValuePayload.min` and `max`; `SubgrantDetails.amount` and `SubgrantOfficer.amount`; `FederalObligationTotals.awards_obligated` and `subawards_obligated`; `EntityPastPerformanceSummary.total_obligated` and `EntityPastPerformanceAgency.obligations`; and the amounts and ratios of `OrganizationBudgetAppropriationSummary` (14), `OrganizationBudgetAppropriationAccount` (7), `OrganizationBudgetSpendingSummary` (2), and `OrganizationBudgetSpendingAccount` (2). These were `number | string`: the fee ranges on `IDV` and `VehicleAwardee`, `BudgetSourceAnomaly.reported_value` and `served_value`, and `BudgetSourceAnomalyRow.transaction_obligated_amount`.
  - Flags the API sends as `Y` or `N` are booleans, not strings: `government_furnished_property`, `local_area_set_aside`, and `simplified_procedures_for_certain_commercial_items` on `Contract`, `IDV`, `VehicleAwardee`, and `VehicleAwardeeOrder` (the last also on `VehicleCompetitionDetails`); `purchase_card_as_payment_method` on `Contract` and `VehicleAwardeeOrder`; `consortia` on `OTA` and `OTIDV`; and `DibbsRfq.set_aside`. `SbirTopicSolicitationRef.out_of_cycle` was `boolean | string` and is a boolean.
  - Dates are `Date`, not strings: `Entity.entity_start_date`, `EntityWorkforce.last_verified`, `Exclusion.delisted_at` and `termination_date`, `MasSin.expiration_date`, `NoticeAttachment.posted_date`, `Organization.end_date`, and `PscCurrent.end_date`. A field prod has only sent as null takes the type of the API's model field.
  - Objects and lists have one shape: `LegislativeMandates.other_statutory_authority` is `CodeDescription`, `Exclusion.more_locations` is `Record<string, unknown>`, and `VehicleAgencyDetails.awarding_office` and `funding_office` are `OrganizationOfficePayload`, each no longer `| string`; `GsaElibraryContract.file_urls` and `sins` and `changed_fields` on `SledRevisionPayload` and `SledOpportunityRevision` are `string[]`, not `unknown[]`; and `EntityPastPerformanceAgency.top_naics` is `string[]`, not `number[]`.
- **The transactions, budget-flow, metrics, version, and SLED coverage methods return typed models, not `Record<string, unknown>`**, parsed like every model, so dates are `Date`s, amounts decimal strings, codes strings, and each object carries `extra`: `getContractTransactions()` and `listIdvTransactions()` return `PaginatedResponse<AwardTransaction>`, `getBudgetAccountQuarters()` and `getBudgetAccountRecipients()` a `BudgetAccountPage` of `BudgetAccountQuarter` and `BudgetAccountRecipient` rows, with the `federalAccountSymbol` and `fiscalYear` the API sends beside them, `getEntityBudgetFlows()` an `EntityBudgetFlowsPage` of `EntityBudgetFlow` rows, with its `uei` and `fiscalYear`, `getNaicsMetrics()`, `getPscMetrics()`, `getEntityMetrics()`, and `listMetrics()` a `MetricsResponse` of `MetricsRow`s, `getVersion()` an `ApiVersion`, and `getSledCoverage()` a `SledCoverage`, and their `iterate*` helpers yield the same rows.
- **Every timestamp in a webhook or API-key response is a `Date`, not an ISO string:** `ApiKeyRecord.created`, `WebhookEndpoint.created_at` and `updated_at`, `WebhookAlert.created_at` and `last_checked_at`, and a sample delivery's `timestamp`.
- **Webhook responses carry exactly the fields the API returns.** `WebhookEndpoint` adds `disabled_reason` (`""` while active) and `disabled_at`, and `secret` is no longer optional, since every response carries it; `WebhookSampleDelivery` adds `delivery_id`; and `WebhookTestDeliveryResult` drops `response_body`, which the API withholds. The endpoint's `custom_headers`, `destination_type`, and `auth_token` are write-only, so no response carries them.
- **An FPDS choice code is a `CodeDescription` on every award and vehicle model**, the type it already had on `Contract`, with a bare code the API sends read into `code`. 72 fields change:
  - From `string`: on `IDV` and `VehicleAwardee`, `commercial_item_acquisition_procedures`, `consolidated_contract`, `contingency_humanitarian_or_peacekeeping_operation`, `contract_bundling`, `cost_accounting_standards_clause`, `cost_or_pricing_data`, `domestic_or_foreign_entity`, `epa_designated_product`, `evaluated_preference`, `fair_opportunity_limited_sources`, `fed_biz_opps`, `foreign_funding`, `inherently_governmental_functions`, `performance_based_service_acquisition`, `recovered_materials_sustainability`, `research`, `sam_exception`, `subcontracting_plan`, `tradeoff_process`, `undefinitized_action`, and `who_can_use`; on `VehicleCompetitionDetails`, `commercial_item_acquisition_procedures`, `evaluated_preference`, `extent_competed`, `other_than_full_and_open_competition`, `set_aside`, and `solicitation_procedures`; on `ContractVehicle`, `contract_type`, `set_aside`, `type_of_idc`, `vehicle_type`, and `who_can_use`; `OTIDV.idv_type`; and `Vehicle.set_aside`.
  - From `CodeDescription | string`, where the default shape sends the bare code: `award_type` and `set_aside` on `Contract` and `VehicleAwardeeOrder`; `idv_type`, `multiple_or_single_award_idv`, `set_aside`, and `type_of_idc` on `IDV` and `VehicleAwardee`; `award_type`, `extent_competed`, and `type_of_ot_agreement` on `OTA`; and `extent_competed` and `type_of_ot_agreement` on `OTIDV`.
  - Look-alikes on other sources keep their own types: an opportunity's or notice's `set_aside`, an assistance award's `assistance_type`, and an announcement's or assistance transaction's `action_type`.
- **Every award transaction is one `AwardTransaction`, and its `action_type` is a `CodeDescription`.** `ContractTransaction`, `IDVTransaction`, and `OTATransaction` are removed; the `transactions` expand on contracts, IDVs, OTAs, OTIDVs, and vehicle awardees and orders sends `action_type` as a bare code, which now reads as `{ code }` where it was a `string`, matching the `{code, description}` the `/transactions/` routes send. It also declares every field of the FPDS transaction record that the bare `transactions` field sends, which an IDV's `awards(key,transactions)` now returns for each child award where it was always null: dates as `Date`s, amounts as decimal strings, `closed_status` and `purchase_card_as_payment_method` as booleans, and `contingency_humanitarian_or_peacekeeping_operation`, `domestic_or_foreign_entity`, and `undefinitized_action` as `CodeDescription`s read from their bare codes. `IDVAward.transactions` is `AwardTransaction[]`, not `Record<string, unknown>[]`.
- **Options a route doesn't read are type errors and throw `TangoValidationError`** instead of being dropped: `page` on a keyset list, `cursor` on a page-numbered one, and shaping options on `listSledOpportunityRevisions()`.
- **Removed the deprecated `cursor` on `listIdvTransactions()`.** The route is page-numbered and never read it; pass `page`.
- **`listContracts()` and `listIdvAwards()` reject `page`, `cursor`, `limit`, or a shaping key in the `filters` bag**, naming the option to pass instead. A `cursor` there overrode the typed one, so an iterator re-fetched the same page forever.
- **A passthrough value that isn't a string, number, or boolean throws `TangoValidationError`**, such as a list, an object, or a `Date` in an index-signature filter or the `filters` bag. Wrap a list in the new `PipeParam`, `CommaParam`, or `RepeatedParam` (see `docs/API_REFERENCE.md`).
- **Every method that returns a model parses its response**, `api_default` and `shape: ""` responses included, so dates are `Date`s and decimals strings. About 40 methods that returned ISO strings and numbers now parse, and validate a `shape` before sending it (see `docs/API_REFERENCE.md#typed-models`).
- **Models carry an `extra` field instead of a `[key: string]: unknown` index signature**, at every level. A key the model doesn't declare, an alias included, moves into `extra`, so reading an undeclared key is a type error; `EbuyOpportunityRecord` rows parse `posted_at` and `closes_at` to `Date` too.
- **`ResolveResult`, `ResolveCandidate`, `ValidateResult`, and `ApiKeyRecord` are typed exactly as the API sends them**, with no index signature. `ResolveCandidate` drops `extra`, which the API never sends, and `match_tier` and `ValidateResult.type` narrow to the values it does.
- **Removed `searchOpportunityAttachments()` and `SearchOpportunityAttachmentsOptions`.** The API retired attachment search and answers 404; name `attachments(extracted_text)` in an opportunity or notice `shape` instead.
- **Removed `AgencyRecord`.** `getAgency()` returns `Agency`, where the record's never-set `agency_id` is `code`.
- **Removed `ShapeConfig.SLED_REVISIONS_MINIMAL`.** The revisions route is not shaped, so no method sent it.
- **Removed `AssistanceCodeDescription`, `AssistanceOfficers`, and `DibbsOrganizationPayload`.** Use the shared `CodeDescription`, `AwardOfficers`, and `OrganizationOfficePayload`.
- **Removed model fields the API never sends:** `Entity.key`, `ProtestRecord.docket` (use `dockets`), and `Contract`'s `id`, `award_id`, `recipient_name`, `award_amount`, `awarding_agency`, and `funding_agency`, which 1.x deprecated.

### Fixed

- **Model types match prod's responses**, checked against a sample of every route: `MasSin.naics_codes` are strings, `ContractVehicle.solicitation_date` is a `Date`, and protest dockets declare `base_case_number`.
- **Dates and timestamps parse in every form the API sends.** A `YYYYMMDD` date now parses, and a timestamp's UTC offset may be `Z`, `+HH:MM`, `+HHMM`, or `+HH`. A timestamp without an offset, such as a subaward's `action_date` or a SLED revision's `observed_at`, was read as local time and is read as UTC, and an opportunity's `notice_history` `posted_date`, whose offset has hours only (`+00`), came back `null`.
- **Objects the models type are parsed rather than passed through.** `Entity.federal_obligations` and `past_performance`, `Naics.federal_obligations`, `Organization.budget_appropriation` and `budget_spending`, `BudgetAccount.source_anomalies`, the `Exclusion` addresses, `FederalRegisterDocument.agencies`, `Forecast.primary_contact`, `SledOpportunity.category_codes`, `Vehicle.agency_details`, and an assistance recipient's `highest_owner` came back as the API sent them, so amounts the interfaces declare as decimal strings were numbers, and a vehicle office sent as JSON text stayed a string.
- **`ExclusionAddress` declares `addressLine1`, `addressLine2`, and `zipCodePlus4`**, which SAM sends and the client left in `extra`.
- **A wildcard or bare expand is parsed at every depth.** `awardees(*)` on a vehicle returned its orders' and transactions' dates and amounts as ISO strings and numbers, though the models type them `Date` and decimal strings.
- **`(*)` on an ITDashboard sub-table, such as `cio_evaluation(*)`, no longer throws.** The client took the list field for a model named `list` and threw `ShapeValidationError`; the rows now come back as sent.
- **`listOpportunities()` sends an `awardee_uei` or `ordering` array.** Both were typed to take one, but the method threw `TangoValidationError` on it.
- **Numbers go out in plain decimal.** A number from 1e21 up or below 1e-6 went out in exponent form, such as `1e+21`, which the API's number filters don't read; `NaN` and `Infinity` now throw `TangoValidationError` instead of going out as text.
- **`getEntityBudgetFlows()` returns a `PaginatedResponse`**, like its sibling paged lists `getBudgetAccountQuarters()` and `getBudgetAccountRecipients()`; it returned the raw page body.
- **Choice fields on `Competition` and `Vehicle` are typed `CodeDescription`.** `Competition.contract_type`, `extent_competed`, `solicitation_procedures`, and `other_than_full_and_open_competition`, and `Vehicle.contract_type`, `type_of_idc`, `vehicle_type`, and `who_can_use` were `Record<string, unknown>`, though the API sends each as `{code, description}`.
- **`BudgetAccount.source_anomalies` entries declare `extra`.** The client puts unknown keys there, as on every model, but the anomaly, source, and row types didn't say so.
- **`Vehicle.competition_details` is typed `VehicleCompetitionDetails`.** It was `Record<string, unknown>`, though the client parses its two solicitation dates to `Date`; its other keys are the most common value across the vehicle's IDVs, with each FPDS choice code read into a `CodeDescription`.
- **`flat` rows come back nested on every method.** About 40 methods sent `flat` and `joiner` but returned the dotted keys, while their models describe nested objects; every method now rebuilds them with the caller's `joiner`.
- **A key the shape didn't name is kept.** The shaped methods dropped any key the API sent outside the requested shape; it now stays on the row, in `extra` when the model doesn't declare it.
- **`listSledOpportunities({ verbose: true })` returns the verbose fields.** It still sent the default shape, and the API reads `verbose` only when no shape is sent, so the option did nothing; it now sends no default shape, and `verbose` with a `shape` throws.
- **Iterators start at the caller's `page` or `cursor`.** `iterate()` and every `iterate*` helper dropped both and always began at the first page, so a walk couldn't resume; the first request now sends them and later ones follow `next`.
- **`flat`, `flatLists`, and `joiner` are sent when no shape is.** With `shape: ""` the shaped list and detail methods dropped them, though the API flattens unshaped responses too; they now go out in either `defaultShapeMode`, `joiner` still only with `flat`.
- **`listExclusions()` and `getExclusion()` keep `more_locations` and `references`.** The API sends each as one JSON object, but the shape schema took them for lists, so the parsed response replaced them with `[]`; they now come back as sent, typed `Record<string, unknown>`.
- **Model field types match what the API sends.** 116 fields typed from sampled responses now carry the API's own type: every `fh_key`, `fpds_org_id`, `topic_node_id`, `delivery_order_counter`, `Naics.code`, `modification_number`, and `AssistanceListing.number` is a string; `BudgetAccount`'s counts are numbers and its `*_flag` fields booleans; `Entity.registered`, `registration_status`, `uei_status`, `public_display_flag`, and `Subaward.amount_suspect` are booleans; IDV counts are numbers; and JSON objects or lists such as `Grant.synopsis`, `Forecast.primary_contact`, and `Entity.psc_codes` are typed as such rather than as strings.
- **Aliased shape fields come back.** A `name::alias` field was dropped from parsed responses because the client looked it up by name; it now reads the alias the API returns it under and keeps it in `extra`.
- **`listOpportunities()` no longer strips eBuy and combined-listing rows down to the shape.** The API ignores `shape` for a row that carries a `domain` key, but the SDK parsed every row against it, so an eBuy row came back with little more than `title`. A combined listing's SAM row now parses against the whole `Opportunity` schema and an eBuy row as `EbuyOpportunityRecord`, in the API's order.
- **Array filters go out the way the API reads them.** An array value was sent as repeated keys, which most filters read as only the last value. Each method now encodes its typed list filters itself: OR filters joined with `|`, and `ordering`, metrics `group_by`, and the budget `*__in` filters with commas.
- **`listOrganizations()` takes several `type` values.** `type` accepts an array, sent as repeated keys, the one form that filter reads.
- **`listSledOpportunityRevisions()` sends no shape and returns `SledOpportunityRevision` rows.** The route is unshaped, yet the SDK sent a default `shape`; it now parses each row against the revision schema, so `observed_at` is a `Date`, and `iterateSledOpportunityRevisions()` yields the same type.
- **`resolve()` posts only `name`, `target_type`, `state`, `city`, and `context`.** `ResolveInput` took any key and sent it in the body, which the API is moving to reject; it no longer has an index signature.
- **Metrics methods send `group_by`, `fiscal_year`, and `rolling`.** `getNaicsMetrics()`, `getPscMetrics()`, and `getEntityMetrics()` take them as a new `options` argument, and `listMetrics()` types them and drops its index signature; `group_by` takes an array, sent comma-separated.
- **`ValidateResult.errors` is `string[]`**, the list of messages the API sends for a PIID; it was typed as objects, and `result` is documented as `valid`, `not_valid`, or `low_confidence` (not `invalid`).
- **`listApiKeys()` returns `ApiKeyRecord[]`**: the API answers with a bare array of `{ name, key, created, is_active }`, which the old `Record` return type misdescribed.
- **`joiner` is sent only with `flat`, and flat rows are rebuilt with it.** `listContracts()`, `listEntities()`, `listForecasts()`, `listOpportunities()`, `listNotices()`, and `listGrants()` never sent it and rebuilt rows on `.`, while `listVehicles()` and the raw lists sent it even without `flat`.
- **`listIdvTransactions()` can reach past page 1.** It sent `cursor`, which the page-numbered route ignores, and never `page`; it now takes `page`.
- **Keyset lists no longer send `page`.** `listOtas()`, `listOtidvs()`, and `listOtidvAwards()` always sent `page=1`, and the four entity and two agency contract lists forwarded a typed `page`; they now send `cursor` and `limit` only.
- **`getContractTransactions()` takes only `page` and `limit`.** It forwarded `shape`, `flat`, and `flatLists`, and the API rejects a `shape` on transactions.
- **`getBudgetAccountQuarters()` and `getBudgetAccountRecipients()` take `page`**, so pages past the first are reachable.
- **`getEntityBudgetFlows()` takes `fiscal_year`, `page`, and `limit`**; it sent no params at all.
- **`listAgencies()` sends `search`.** The option was typed but dropped, along with every option except `page` and `limit`.
- **`business_types(...)` expands on entities.** The shape schema took an entity's `business_types` for a single object, but the API sends a list of `{code, description}`, so `listEntities()` and `getEntity()` threw `ModelInstantiationError` on any `business_types(...)` expand.

### Internal / Infra

- **Nine integration cassettes are re-recorded against prod with the requests the SDK sends now.** The organizations, budget, protests, subawards, and assistance direct-payment tests no longer pin `shape: ""` or a limit to match the old recordings.
- **`npm run observe-shape-types` derives `contracts/observed_shape_types.json` from `contracts/observed_types.json`**, the cross-SDK record of the JSON types prod sent at every path, without example values, pinned byte for byte as all four SDKs pin it; `-- --pin PATH` refuses a copy that still carries values. The record marks objects sent as JSON text, timestamps with hours-only or no offsets, and data-keyed maps (one `<map>.*` path), so the derivation needs no corrections of its own. One rule set gives each concept one type, CI fails when the derived file drifts, and the typed-model test sends every path in each form prod used and requires the model to declare exactly the type it decodes to (see `docs/DEVELOPERS.md`).
- **The overlay generator types a path one route never sent from another route the same model types**, before falling back to the field's name, so a field prod only sent as null on vehicle orders takes the type contracts gave it.
- **The overlay generator types object-valued fields**: a `{code, description}` pair parses with `CodeDescription`, and any other object stays a freeform dict.
- **`npm run check-or-filters` checks every typed filter against `contracts/or_filters.json`**, the pinned record of which params the API reads as a `|` list, a comma list, or repeated keys. CI fails when an option's type or wire encoding disagrees with it (see `docs/DEVELOPERS.md`).
- **`scripts/smoke-parity.ts` expects the retired attachment search to answer 404**, so the live smoke no longer reports a guaranteed FAIL, and it stops sending the deprecated `topK`.
- **`npm run check-model-contract` ties the models to the contract.** A CI gate diffs every model interface's keys against its routes' shape trees, fails when the registry parses an object a model types with an interface as a freeform dict, and the typed-model decode test now builds rows from those trees with sampled value types and checks them against the real interfaces (see `docs/DEVELOPERS.md`).
- **Every list and get method runs through one list helper and one detail helper**, which own paging, the default limit, the shaping params, and row parsing; `iterate()` derives its method names from one list and rejects a name outside it.
- **A labeled merge releases.** Merging a PR labeled `version:patch`, `version:minor`, or `version:major` runs the new `version.yml` workflow: `scripts/bump-version.ts` sets the new version in `package.json` and `package-lock.json` together, and the shared `makegov/actions` release actions graduate `## [Unreleased]`, tag `vX.Y.Z`, create the GitHub Release, and dispatch `publish.yml` at the tag. `skip version` keeps a PR out of the tally, an unlabeled merge never releases, and `workflow_dispatch` cuts a release on demand.
- **Changelog entries are fragments.** A PR adds `changelog.d/<branch>.md` instead of editing `CHANGELOG.md`, every merge to `main` folds the fragments into `## [Unreleased]`, and the new changelog check fails a PR that changes source without one.
- **Docs dispatch holds no credential.** `docs-dispatch.yml` assumes an AWS role through GitHub OIDC and invokes the `sdk-docs-dispatch` Lambda, which sends the docs-site rebuild request; the workflow no longer needs a GitHub App key.

## [1.5.0] - 2026-10-29

### Added

- **`fsc` filter on `listDibbsRfqs()`, `listDibbsRfps()` and `listDibbsAwards()`** (Tango API 5.13.0). Filters by Federal Supply Class, the first four digits of the 13-digit NSN (NSN `6515012345678` is FSC `6515`). Each value must be exactly four digits, and several are OR'd with `|`, e.g. `"6515|6530"`; any other value makes the API return a 400. It combines with every other filter, `nsn` and `part_number` included.

### Changed

- The vendored API contract now tracks Tango API 5.13.0. Its new financial-assistance award endpoints are not yet in the SDK and are recorded as known gaps in both conformance baselines.

## [1.4.1] - 2026-10-19

### Changed

- Dev-dependency security update: vitest and @vitest/coverage-v8 move to 4.1.12, which also brings @vitest/mocker to its patched release. The published package is unaffected; its only runtime dependency remains `commander`.

### Fixed

- **`rateLimitInfo.limitType` now says which limit a 429 hit.** It only read an `X-RateLimit-Type` header the API never sends, so it was always `null`. On a 429 it now reads the rate's name from the API's detail (`Rate limit exceeded for daily. Please try again in 16 hours, 58 minutes.`) and reports `"daily"` or `"burst"`, matching tango-python's `limit_type`; a per-endpoint premium daily budget reports `"daily"`. It is `null` when the detail names neither, and an `X-RateLimit-Type` header still wins if one is sent. `TangoRateLimitError` gains the same `limitType`, plus `detail` with the API's message.

## [1.4.0] - 2026-10-19

### Added

- **`obligations_by_fiscal_year(fiscal_year, obligated)` shape expand on contracts, IDVs, OTAs and OT IDVs** (Tango API 5.11.0; parity with tango-python). Returns the award's obligations per federal fiscal year, oldest first, each rounded to cents. The new `FiscalYearObligation` model type and schema carry `fiscal_year` as an integer and `obligated` as a decimal, which the shaped response normalizes to a string like every money field. The API always sends `null` on IDVs and OT IDVs, whose transactions report a running lifetime total; the shaped contract and IDV methods read a `null` nested list as `[]`, as they do for every nested list.

- **`attachments(extraction_status)` shape field on opportunities and notices** (Tango API 5.11.0; parity with tango-python). Reports `pending`, `extracting`, `completed`, `failed` or `unsupported` for each attachment, so you can tell why `extracted_text` is missing. `OpportunityAttachment` gains the field, typed as an open string.

- **`commercial_item_acquisition_procedures` filter on `listContracts()` and `listIdvs()`** (Tango API 5.10.0; parity with tango-python), and on `listIdvAwards()` and `listIdvChildIdvs()`, which share those options. Filters by the FPDS commercial item acquisition procedures code: `A` (commercial products/services), `B` (products or services pursuant to FAR 12.102(f)), `C` (services pursuant to FAR 12.102(g)), `D` (commercial procedures not used) or `E` (DoD Section 803 Commercial Solutions Opening). Codes are case-insensitive and pipe-separated for OR, e.g. `"A|E"`; an unknown or multi-character code matches nothing. The API does not offer it on OTAs or OT IDVs, so `listOtas()` and `listOtidvs()` do not type it.

- **`PaginatedResponse.countType`** (parity with tango-python). `"exact"` or `"approximate"`, read from the API's `X-Results-CountType` header on every list method (`null` when the API doesn't send it). Past 1,000 matches the contract, IDV, opportunity and notice lists may return a query-planner estimate as `count`, which can be well off; this is how a caller tells the two apart. It is taken from each response itself, so concurrent calls on one client can't see each other's value the way `lastResponseHeaders` can.

- **Attachment file and link counts on opportunities and notices** (Tango API 5.9.0; parity with tango-python). Opportunities accept `meta(files_count,links_count)` beside `meta(attachments_count)`, and notices accept `file_count` and `link_count` beside `attachment_count`. An attachment's `type` is `file` (a document; only a file has extracted text) or `link` (a URL the notice lists). The new fields count each, and the existing total still counts every attachment, links included. An attachment of any other type counts only in the total, so files plus links need not equal it. The new fields are `null` until a record has been counted, so read `null` as unknown, not zero. `Opportunity` gains a typed `meta` (the new `OpportunityMeta`), `Notice` gains the three counts, and `docs/API_REFERENCE.md` documents the rules. The SDK's default shapes are unchanged, so name the fields in `shape`.

- **Federal Register documents** (Tango API 5.3.0; parity with tango-python). `listFederalRegisterDocuments(options)` and `getFederalRegisterDocument(uuid, options)` over `/api/federal_register/`, plus a `FederalRegisterDocument` model interface, a registered shape schema, and the `FEDERAL_REGISTER_MINIMAL` / `FEDERAL_REGISTER_COMPREHENSIVE` defaults. These are the rules, proposed rules, notices and presidential documents published in the Federal Register since 1994. All seventeen of the API's filters are typed options on `ListFederalRegisterDocumentsOptions`, including `comments_open`, `cfr_title` / `cfr_part`, `rin`, and both `agency` (a Tango organization, including its sub-agencies) and `fr_agency` (the Federal Register's own agency slug).

  `getFederalRegisterDocument()` takes the document's `uuid`, not its `document_number`, because a document number is not unique on its own: the Federal Register reused some before 2016. Look a document up by number with `listFederalRegisterDocuments({ document_number })`. `full_text` is available on the detail method only when named in `shape`, and neither default shape includes it, since it can run to several MB. `ordering: "rank"` requires a non-empty `search`. Documents published before 2008 are mostly typed `Uncategorized Document`, so a `type` filter undercounts that era.

- **Award fields on opportunities and notices** (Tango API 5.5.0; parity with tango-python). `ListOpportunitiesOptions` types the `awarded` and `awardee_uei` filters, both of which search every opportunity rather than only active ones. Opportunity shapes accept `awarded`, `award_count`, `award_date`, `award_amount`, `awardee`, `awardee_uei`, `solicitation_opportunity_id` and an `awards(...)` expand (a list, with `award_number`, `award_date`, `award_amount`, `awardee`, `awardee_uei`, `notice_id`, `opportunity_id`); notice shapes accept `award_date`, `award_amount`, `awardee` and `awardee_uei`.

- **`agency` filter on `listBudgetAccounts()`, `listExclusions()` and `listItDashboard()`** (Tango API 5.3.0; parity with tango-python). It takes a Tango agency name, abbreviation, code or organization key (e.g. `EPA`) and matches the whole organization, so a department includes its sub-agencies; OR several with `|`. On exclusions it scopes by the excluding agency. On IT Dashboard it is available at every plan.

- **`cycle_name` filter on `listSbirTopics()`** (Tango API 5.3.1), an exact match on the DSIP solicitation cycle such as `DOD_SBIR_2026_P1_CBZ`. SBIR topic shapes accept `cycle_name`.

- **Budget account `source_anomalies` and `account_category`** (Tango API 5.7.0). `BudgetAccount` gains `account_category` (`"budgetary"` or `"credit_financing"` today, typed as an open string) and `source_anomalies`, a list that is `[]` when the row is clean. Each entry is a new `BudgetSourceAnomaly` (with `BudgetSourceAnomalySource` and `BudgetSourceAnomalyRow` for its upstream rows), and every property on it is optional. `action` is `"capped"` when a served value was clamped to its bound and `"flagged"` when it is served as reported; `code` is an open string. `ListBudgetAccountsOptions` types the new `account_category` and `account_category__in` filters. There is no anomaly filter. The default ordering now puts accounts with a null `enacted_ba` last, which is documented on the options interface and in `docs/API_REFERENCE.md`.

- **Budget account `data_through_period`** (Tango API 5.8.0). `BudgetAccount` gains `data_through_period`, the File A fiscal period (1–12) an account-year's figures run through, so the latest fiscal year is partial until it reaches 12; it is null when the row has no File A data. `ListBudgetAccountsOptions` types the `data_through_period`, `data_through_period__gte`, `data_through_period__lte` and `data_through_period__isnull` filters, sent verbatim under their dunder names.

- **Shapes accept the fields the API added through 5.9.0.** The `organization(...)` expand on budget accounts, exclusions, SBIR topics and SBIR solicitations (with `organization_id` on the first two); `account_category`, `data_through_period` and `source_anomalies` on budget accounts; and `holder_count` and `order_winner_count` on vehicles. The SDK rejected these client-side before. Default shapes are unchanged.

- **`matched_by` on agency-filter diagnostics** (Tango API 5.9.0; parity with tango-python). Each entry of `PaginatedResponse.meta.resolved_filters[<filter name>]` that resolved now says how its token matched: `key` (an organization UUID), `code` (a 3-digit CGAC or 4-digit FPDS code), `name` (the organization's name, including a department's everyday name, a spelling variant or a rename), `alias` (an abbreviation or the organization's own alias) or `fuzzy` (a looser text match, worth checking against the resolved name). An entry that did not resolve has no `matched_by`. `meta` is passed through as the API sends it, so no code change was needed to receive the field; it is now documented on the interface and in `docs/API_REFERENCE.md` and pinned by a test. `agencyWarnings`, `unresolvedAgencyTokens` and `resolvedAgencies` are unchanged.

- **GSA eBuy requests** (Tango API 5.1.0). Four methods: `listEbuyRequests(options)` over `/api/ebuy/requests/`, `getEbuyRequest(rfqId, options)`, `getEbuyAttachmentUrl(rfqId, docSeqNum)` and `getEbuyAccess()`. Every filter the API accepts is a typed option on `ListEbuyRequestsOptions` (`search`, `rfq_id`, `reference_number`, `request_type`, `status`, `sin`, `schedule`, `buyer_agency`, `agency`, `contract_number`, the `issue_date_*` and `close_date_*` bounds, `ordering`; `agency` needs Tango API 5.3.0), with new `EbuyRequestRecord`, `EbuyAttachmentRecord` and `EbuyAccess` types and registered `EbuyRequest` / `EbuyAttachment` shape schemas.

  Results are scoped to the GSA schedule contracts linked to the caller's account, and an account with none gets an empty list rather than an error; `getEbuyAccess()` reports `enabled`, a `reason` (`tier_required` or `no_contract_grant`) and the caller's own `contracts`. `status` is frozen at the last-seen state, so `Open` means "open the last time it was seen" — `last_seen` is the staleness signal.

  `getEbuyAttachmentUrl()` returns the short-lived presigned URL the download endpoint redirects to, without following it. An attachment that is an external link throws the new `TangoEbuyAttachmentLinkError`, a `TangoValidationError` whose `url` is the link target. The HTTP client gained `getRedirectLocation()` to support it.

  `attachments(extracted_text)` returns the text extracted from an attachment's document (Tango API 5.9.1). The field joins `EbuyAttachmentRecord` and the `EbuyAttachment` shape schema. It must be named: the default detail shape and `attachments(*)` do not carry it. The key is absent rather than null for a link, an empty scan, or a document not yet extracted.

- **Vehicle company counts** (Tango API 5.8.0). `Vehicle` gains `holder_count` (distinct companies holding one of the vehicle's IDVs) and `order_winner_count` (distinct companies that have won a task order under it), and both join the `VEHICLES_MINIMAL` and `VEHICLES_COMPREHENSIVE` defaults next to `awardee_count`, so `listVehicles()` and `getVehicle()` return them without a custom `shape`. Neither is orderable or filterable.

- **Boards-of-contract-appeals decisions** (Tango API 4.26.0). `listContractAppeals(options)` and `getContractAppeal(uuid, options)` over `/api/contract_appeals/`, with every filter the API accepts declared as a typed option on `ListContractAppealsOptions` (`search`, `board`, `docket`, `appellant`, `judge`, `decision_type`, the `decision_date_after` / `_before` pair, `listed`, `document_id`, `ordering`), the new `ContractAppealRecord` return type, and a registered `ContractAppeal` shape schema so the typed shape API resolves the resource's fields.

  These are Contract Disputes Act decisions from the CBCA (civilian) and the ASBCA (defense) — a dispute under an existing contract, not a challenge to an award. Bid protests remain the separate `listProtests()` resource, and the two do not overlap.

  Two properties are documented on the record type and in `docs/API_REFERENCE.md`. An unshaped list returns only a **core subset** of the decision, so every property on `ContractAppealRecord` is optional and anything past the subset has to be named in a `shape`. And `decision_text` is **Enterprise-only, with the key absent rather than null** below that tier — a caller checks for presence, not for a nullish value.

- **`attachments(extracted_text)` — SLED document bodies on the Small plan and above** (Tango API 4.25.1; parity with tango-python). The leaf joins `SledAttachmentPayload` and the explicit shape schema, and the contract was re-vendored so it validates instead of being rejected client-side. Three properties are documented on the interface and in `docs/API_REFERENCE.md`: the leaf must be **named** (neither `ShapeConfig` default includes it, and `attachments(*)` does not carry it, because the API only resolves the body for a caller who asked); the **key is absent rather than null** when the text is not being served; and a **contested document never returns text at any plan**. Searching document text stays ungated on every plan and returns no fragment of it.

- **State, local and education (SLED) procurement support** (Tango API 4.25.0; parity with tango-python). Six methods over the new `/api/sled/` namespace: `listSledOpportunities`/`getSledOpportunity`, `listSledOpportunityRevisions`, `getSledCoverage`, `listSledForecasts`/`getSledForecast`, plus `iterateSledOpportunities` / `iterateSledForecasts` and their `IterableListMethod` entries. New model interfaces `SledOpportunity`, `SledOpportunityRevision`, `SledForecast` and the six nested payload types; explicit shape schemas for all of them; five `ShapeConfig` defaults. Every one of the API's 27 solicitation filters and 13 forecast filters is a typed option.

  Four behaviors are documented on the options interfaces because each misleads a caller who assumes federal semantics. **Passing neither `status` nor `active` returns open solicitations only** — that default is the API's, and the SDK deliberately does not synthesize a `status` param, since doing so would make `active: false` unreachable (pinned by a test). **`status` is Tango-derived and refreshed every fifteen minutes**; the portal's own word is served as `source_status`, is frozen at last capture, and is not a liveness filter. **Category scheme tagging is mid-migration**, so `naics` matches only the small tagged share and `category_code` is the escape hatch. And **`meta.attachment_count` can be lower than `attachments.length`**, because an auto-generated portal cover sheet is listed and flagged `is_generated_summary` but excluded from the count.

  `SLED_REVISIONS_MINIMAL` omits `changes` on purpose: the per-field before/after needs a Small plan, so naming it by default would 403 a Free caller.

- **Fourteen nested sub-resource routes now mapped in the conformance gate.** `agencies_contracts_awarding`, `agencies_contracts_funding`, `contracts_subawards`, `entities_contracts`, `entities_idvs`, `entities_lcats`, `entities_otas`, `entities_otidvs`, `entities_subawards`, `idvs_awards`, `idvs_idvs`, `idvs_lcats`, `otidvs_awards` and `vehicles_orders` all have SDK methods and are published by the newer contract for the first time; unmapped, each was a hard conformance error. Mapping them turns those into the honest finding, which is that most of their options interfaces accept filters through an index signature rather than declaring them.

### Changed

- Re-vendored `contracts/filter_shape_contract.json` for Tango API 5.11.0 and regenerated the overlay.
- Dev-dependency security update via `npm audit fix`: js-yaml, brace-expansion and source-map-js move to their patched releases. The published package is unaffected; its only runtime dependency remains `commander`.
- Documented that `recipient_uei` on `listContracts()` (and `uei` on `listIdvs()`, `listOtas()` and `listOtidvs()`) accepts several UEIs joined by `|`, up to 500 (Tango API 5.11.0); the SDK already passed the value through unchanged.
- Re-vendored the contract for Tango API 5.9.0 (51 resources) and regenerated the overlay: 385 fields across 28 containers, 76 nested schemas. `contracts/observed_shape_types.json` is re-vendored from tango-python as well, so the new fields carry the types the API returns (`awards` is a list, `awarded` a boolean, `data_through_period` an integer) instead of types guessed from their names.
- Re-vendored `contracts/filter_shape_contract.json` (schema_version 2, 48 resources) and regenerated `src/shapes/generatedOverlay.ts` from it — 359 fields across 25 containers, 73 nested schemas.
- Re-vendored the contract for Tango API 5.1.0 and regenerated the overlay, which now merges a model's expand when two resources embed it instead of letting the narrower copy win.
- Wrapping eBuy maps `ebuy/requests` in the conformance gate and removes it from both coverage baselines.
- Baselined 14 reverse-shape-coverage gaps in `contracts/shape_coverage_baseline.json`, matching tango-python. All 14 are the nested sub-resource routes above, which reuse the parent resource's model rather than carrying one of their own; none is SLED, and none is a regression — they became visible only with the re-vendored contract.

### Deprecated

- `Vehicle.awardee_count` is deprecated in favor of `order_winner_count`, which carries the same value. The API keeps serving it as an alias until its next major version.

### Fixed

- **API errors now carry the server's reason** (parity with tango-python). A 403 or other non-2xx response the SDK had no dedicated error class for threw `TangoAPIError("API request failed with status 403")`, so a caller refused for a G2X-only shape field or a plan-gated filter couldn't tell why without digging into `responseData`. The message now ends with the API's own explanation (`API request failed with status 403: G2X shape fields are not allowed for your account.`), and the parsed body stays on `responseData`. Non-JSON bodies, such as a proxy's 502 page, keep the old message.
- **`attachments(name,doc_role,doc_role_alt)` no longer throws `ShapeValidationError`** on `getOpportunity`, `listOpportunities`, `getNotice` and `listNotices`; the API serves both fields on the Pro plan and above when they are named. New `OpportunityAttachment` and `AttachmentDocRole` types cover the six roles and are used on `Opportunity` and `Notice`.
- **SLED solicitations accept `delisted_at` and `meta(jurisdiction_declared)`**, which were rejected client-side. `SledOpportunity` and `SledMetaPayload` carry the new fields, and `status_reason` now documents `delisted`.
- **`ProtestRecord` types `agency` and `protester` as the strings the API returns**, and gains `title`, `docket_url`, `decision_url`, `organization`, `dockets` and `decisions`. The never-served `docket` property is deprecated in favor of `dockets`.
- **`getProtest` takes the case's `case_id` UUID**, which is all the route accepts; a case number returns 404. The parameter is renamed `caseId` and the docs say how to look a case up by number, and `listProtests` is documented as covering GAO, COFC and SBA OHA.

### Documentation

- `docs/API_REFERENCE.md` covers `obligations_by_fiscal_year`, `commercial_item_acquisition_procedures`, pipe-joined UEIs, `attachments(extraction_status)` and `countType`. `docs/WEBHOOKS.md` notes that `alerts.federal_register.match` and `alerts.ebuy_request.match` are alertable, with `query_type: "federal_register"` and `"ebuy_request"`.
- New **Federal Register** section in `docs/API_REFERENCE.md` with both methods and the full filter table, and both new constants in the `docs/SHAPES.md` preset table. `README.md`'s method list gained both methods.
- New **GSA eBuy** section in `docs/API_REFERENCE.md` covering all four methods, the full filter table, and the data caveats (the frozen `status`, the empty-list-not-error scoping, the short-lived attachment URL, the named-only `attachments(extracted_text)`). `README.md`'s method and error lists gained the new methods and error.
- New **Contract Appeals** section in `docs/API_REFERENCE.md` covering both methods, the full filter table, and the two properties that catch people out (the core-subset default and the tier-gated, absent-rather-than-null `decision_text`). `README.md`'s method list gained both methods.
- New **State & Local (SLED) — Beta** section in `docs/API_REFERENCE.md` covering all six methods, both defaults that surprise people, and the new `ShapeConfig` constants.
- `docs/WEBHOOKS.md` troubleshooting gained the date-lapse rule and its one exception. An exclusion or a DIBBS solicitation reaching its date fires nothing, because open/closed is derived at query time — but `alerts.sled_opportunity.match` **does** fire on a closing, since SLED liveness is a stored column a fifteen-minute sweep writes.

## [1.3.0] - 2026-08-14

### Changed

- **Node.js 20 is now the minimum supported version** (`engines.node >= 20`); the CI matrix moves from 18/20/22 to 20/22/24. Node 18 has been end-of-life since April 2025, and the security-patched test toolchain below requires 20+. Nothing in the published code changed — existing installs on Node 18 keep working, but they are no longer tested or supported.
- Dev-dependency security upgrade clearing all six open Dependabot alerts (vitest 2.1.9 → 4.x, @vitest/coverage-v8 to match, tsx to the esbuild-0.28 line — the published package is unaffected, its only runtime dependency remains `commander`). One test-only fix for vitest 4's stricter mocks: constructable mocks now use regular-function implementations.

## [1.2.0] - 2026-08-14

### Added

- **DIBBS, exclusions, and SBIR/STTR endpoint support** (parity with tango-python v1.3.0). Six endpoint families had no SDK support at all — no models, no methods. Added `listDibbsRfqs`/`getDibbsRfq`, `listDibbsRfps`/`getDibbsRfp`, `listDibbsAwards`/`getDibbsAward`, `listExclusions`/`getExclusion`, `listSbirTopics`/`getSbirTopic`, and `listSbirSolicitations`/`getSbirSolicitation`, with every filter param in the API contract exposed as a typed option, explicit shape schemas (including the nested organization/awardee/topic/document expands), `ShapeConfig` defaults, and async iterators (`iterateDibbsRfqs`, `iterateDibbsRfps`, `iterateDibbsAwards`, `iterateExclusions`, `iterateSbirTopics`, `iterateSbirSolicitations`, plus the matching `IterableListMethod` entries for the generic `iterate()`). New model interfaces: `DibbsRfq`, `DibbsRfp`, `DibbsAward`, `Exclusion`, `SbirTopic`, `SbirSolicitation`.

  Two API behaviors are worth knowing. `is_open` (DIBBS) and `is_currently_excluded` (exclusions) are derived at query time, so filter with the `open` / `active` options rather than shaping on those fields. And DIBBS `total_contract_price` is the _order_ total repeated on every line item — never sum it across rows; deduplicate on award + delivery-order number first.

- **Full typed filter surface on `listBudgetAccounts`** (parity with tango-python and the API contract). `ListBudgetAccountsOptions` now declares every `budget/accounts` filter param — the exact / `__gte` / `__lte` triplet for all 26 numeric lifecycle, ratio, and trend fields (`requested_ba`, `enacted_ba`, `apportioned`, `obligated_total`, `outlayed_total`, `unobligated_balance`, the contract/assistance breakdowns, the `*_pct` / `*_capped` ratios, YoY + 5-year-CAGR trends, and `actual_vs_requested_contract`), plus the `__in` / `__icontains` variants of the categorical filters (`federal_account_symbol`, `fiscal_year`, `agency_code`, `bureau_name`, `bea_category`, `subfunction_code`, `account_title__icontains`).
- `getGsaElibraryContract(uuid, options)` for `/api/gsa_elibrary_contracts/{uuid}/` (parity with tango-python), with the standard `shape` / `flat` / `flatLists` / `joiner` options and the `GSA_ELIBRARY_CONTRACTS_MINIMAL` default shape.
- Typed filter options that previously worked only through the index-signature escape hatch: `key` on `listContracts` / `listIdvs` / `listOtas` / `listOtidvs`, `cage` on `listEntities`, `id` on `listForecasts`, `opportunity_id` on `listOpportunities`, `previous_uii` on `listItDashboard`, `naics_code` on `listProtests` (sent verbatim, not remapped to `naics`), and `has_awards` on `listPsc`. The filter-shape conformance gate now reports zero index-signature warnings.
- **Generated shape-coverage overlay** (parity with tango-python v1.4.0): `src/shapes/generatedOverlay.ts`, machine-generated by the new `scripts/generate-shape-overlay.ts` from the vendored contract plus `contracts/observed_shape_types.json` (live-API type observations vendored from tango-python). `SchemaRegistry` merges the overlay over the curated explicit schemas, so the typed shape API now accepts every field and expand the API returns — including entity `relationships(type, source)`, previously-unmapped models (`Naics`, `PSC`, `MasSin`, `BudgetAccount`, `AssistanceListing`, `BusinessType`), and all the code/description expands that were flattened to scalars. The reverse shape-coverage gate now reports **zero** gaps and `contracts/shape_coverage_baseline.json` is empty (416 → 0).
- **Agency-filter diagnostics on `PaginatedResponse`** (parity with tango-python v1.5.0). Every list method now surfaces the API's `meta` payload, plus three parsed views: `agencyWarnings` (human-readable notes about dropped or loosely-matched agency tokens), `unresolvedAgencyTokens` (tokens that matched no organization, keyed by filter name), and `resolvedAgencies` (the organizations each token actually resolved to — the only way to catch a token fuzzy-matching an agency you did not intend). All three are total: absent or malformed `meta` yields empty values, never a throw. On the `PaginatedResponse` type, `meta` and the three parsed views are declared as optional properties — responses built by the client always populate them, but existing code that constructs the type without them keeps compiling.
- **Structured shape errors on `TangoValidationError`** (parity with tango-python's `.issues` / `.available_fields`): new `issues` and `availableFields` getters expose the API's structured 400 payload — entries like `{"path": "tradeoff_process", "reason": "unknown_field"}` and the endpoint's valid field set — instead of leaving callers to parse `responseData` by hand.
- Vendored the canonical API filter/shape contract at `contracts/filter_shape_contract.json` (API 4.22.0), so conformance checking is fully offline — no token, no sibling checkout.
- New reverse shape-coverage gate `scripts/check-shape-coverage.ts` (npm script `check-shape-coverage`): walks every resource's shape tree in the vendored contract against the SDK's explicit schema registry and fails on any field or expand the SDK does not capture, unless recorded in `contracts/shape_coverage_baseline.json` as tracked backlog.
- Accepted-gaps baselines: `contracts/conformance_baseline.json` (missing filters + unimplemented resources) and `contracts/shape_coverage_baseline.json` (known shape-coverage gaps). Baselined gaps report as warnings; anything new is an error.
- **Recorded integration test layer** (parity with tango-python's VCR-cassette suite): a record/replay harness (`tests/integration/harness.ts`) around the SDK's injectable `fetchImpl`, with JSON cassettes in `tests/cassettes/` recorded against the live API. Default runs replay offline — a missing cassette is a hard failure so drift is loud, while an absent cassettes directory (a fork without the corpus) skips the suite with a warning. `TANGO_REFRESH_CASSETTES=true` re-records serially against the live API; `TANGO_USE_LIVE_API=true` bypasses cassettes. Cassettes never store request headers, keep only an allowlisted response-header subset, and the recorder throws rather than serialize API-key material anywhere in an interaction (asserted by unit tests in `tests/unit/integration-harness.test.ts`).
- Per-resource integration tests (`tests/integration/*.test.ts`, 44 tests / 44 cassettes) covering contracts (including cursor pagination and shaping), entities, IDVs, vehicles, opportunities, notices, grants, forecasts, agencies + organizations, protests, budget accounts (fiscal-year range round-trip), DIBBS, exclusions, SBIR, NAICS/PSC reference data, subawards, and edge cases (404, invalid ordering, empty result page).
- **Env-gated production smoke suite** (`tests/production/smoke.test.ts`, the node port of tango-python's `tests/production/`): runs only with `TANGO_LIVE_TESTS=true` plus `TANGO_API_KEY`, asserting light live-API invariants (pagination shape, shaping, rate-limit header parsing). Excluded from default runs and CI by `vitest.config.ts`.

### Changed

- Both conformance baselines shrank with the new resources: `dibbs/*`, `exclusions`, and `sbir/*` left `unimplemented_resources` in `contracts/conformance_baseline.json`, and their `unmapped_resource` entries left `contracts/shape_coverage_baseline.json` (422 → 416 known gaps, then 416 → 0 with the generated overlay above).
- `scripts/check-filter-shape-conformance.ts` now defaults to the vendored contract instead of a checked-out copy of the API source repo (`TANGO_CONTRACT_PATH` or `--manifest` still point it at one), covers every resource in the 4.22.0 contract in its resource map, and treats an unimplemented resource as an error unless baselined.
- Removed the dead legacy `.eslintrc.cjs` — the flat `eslint.config.js` has been the operative ESLint config since the flat-config migration, and the leftover file only invited divergent edits.

### Fixed

- The six new list methods (`listDibbsRfqs`, `listDibbsRfps`, `listDibbsAwards`, `listExclusions`, `listSbirTopics`, `listSbirSolicitations`) leaked a caller-supplied `joiner` to the server as a bare query param and ignored it when unflattening `flat: true` responses (always unflattening on the default `.`). `joiner` is now threaded the same way as `listIdvs`: sent only alongside `flat=true`, and used as the unflatten separator.
- `listBudgetAccounts`: the `fiscal_year_gte`, `fiscal_year_lte`, and `account_title` options were sent verbatim, which the API silently ignores. They are kept as legacy aliases and now remapped to the forms the API understands (`fiscal_year__gte`, `fiscal_year__lte`, `account_title__icontains`); an explicitly passed dunder param wins over its alias.
- Docs: removed the stale `getIdvSummary` / `listIdvSummaryAwards` sections from `README.md` and `docs/API_REFERENCE.md` — those methods were removed from the SDK in 1.1.0. Documented the full new surface (DIBBS/exclusions/SBIR, budget accounts and their filter surface, `getGsaElibraryContract`, the newly typed filters, `PaginatedResponse` meta diagnostics, structured `TangoValidationError` details), completed the `ShapeConfig` preset table in `docs/SHAPES.md`, and rewrote the maintainer half of `docs/DEVELOPERS.md` around the conformance gates and the cassette record/replay workflow (the old text still claimed the SDK had no cassette mechanism).

### CI

- `package-lock.json` is now committed, and the CI + publish workflows install with `npm ci --ignore-scripts` instead of `npm install` — installs are reproducible from the lockfile instead of re-resolving dependency ranges on every run.
- The test job's Node 20 leg runs the suite once with `--coverage` (instead of a second full pass), the default `npx vitest run` now includes the integration suite replayed offline from the committed cassettes, and both setup-node steps cache the npm store off the committed lockfile. No coverage fail-under gate, matching tango-python.
- The `conformance` job is now a hard gate that runs both conformance directions offline against the vendored contract on every PR — it no longer needs `TANGO_API_REPO_ACCESS_TOKEN` and no longer skips silently without it. When the token is configured, both checks additionally run as hard gates against the fresh contract at the API source repo's HEAD, with a re-vendor warning when the vendored copy has drifted.
- The `conformance` job also regenerates `src/shapes/generatedOverlay.ts` and fails on any diff, so a contract or curated-schema change that alters generator output can't land without a regenerated overlay. `scripts/generate-shape-overlay.ts` honors the same `TANGO_CONTRACT_PATH` / `--contract` override as the two check scripts.

## [1.1.0] - 2026-05-29

### Changed (breaking)

- Removed `getIdvSummary` and `listIdvSummaryAwards`. These called
  `/api/idvs/{id}/summary/` and `/api/idvs/{id}/summary/awards/`, which have
  never existed in the Tango API (no OpenAPI backing), so no consumer could
  have been using them successfully. Use `getIdv` + `listIdvAwards` instead.

### Fixed

- `Contract` interface: removed dead fields (`id`, `award_id`,
  `recipient_name`, `award_amount`, `awarding_agency`, `funding_agency`) and
  added the real API fields from `ContractListSerializer` (`key`, `piid`,
  `obligated`, `total_contract_value`, `base_and_exercised_options_value`,
  `awarding_office`, `funding_office`, `naics_code`, `psc_code`, `set_aside`,
  `solicitation_identifier`, `parent_award`, `legislative_mandates`,
  `subawards_summary`, `place_of_performance`). All fields optional (the
  endpoint is shape-on-demand). The deprecated fields remain declared (marked
  `@deprecated`) for one minor cycle and will be removed in `2.0.0`. New
  exported types: `OrganizationOfficePayload`, `PlaceOfPerformance`,
  `SubawardsSummary`, `LegislativeMandates`, `ParentAwardReference`,
  `EntityBasic`.
- `listContracts`: no longer sends `page=1` to the cursor-only `/api/contracts/`
  endpoint. When no cursor is supplied, neither `page` nor `cursor` is sent and
  the API returns the first page by default. The stale code comment claiming
  page-based pagination support has been corrected.
- Shape validation: registered the `ContractOrIDVCompetition` nested schema
  (alias of `Competition`) so nested selections like
  `competition(extent_competed,number_of_offers_received)` on contract / IDV
  shapes validate instead of raising a shape-validation error.

### Added

- Budget accounts surface (Tango API v4.6.8): `listBudgetAccounts`,
  `getBudgetAccount`, `getBudgetAccountQuarters`, `getBudgetAccountRecipients`.
  New exported `BudgetAccount` interface and `ListBudgetAccountsOptions`.
- Singleton detail GETs: `getContract`, `getContractSubawards`,
  `getContractTransactions`, `getForecast`, `getGrant`, `getNotice`,
  `getOpportunity`, `getSubaward`.
- `getEntityBudgetFlows(uei)` for `/api/entities/{uei}/budget-flows/`.
- `listVehicleOrders(uuid, options)` for `/api/vehicles/{uuid}/orders/`
  (parity with Python).
- `grantId` filter on `listGrants` (camelCase alias mapped to the `grant_id`
  API param; `grant_id` also accepted directly).

### CI

- Added `ci.yml` PR + push-to-main gate (lint, typecheck, build, test on Node
  18/20/22). The filter/shape conformance check is a separate job that skips
  cleanly until a `TANGO_API_REPO_ACCESS_TOKEN` secret for the private manifest
  repo is configured, at which point it becomes a hard gate.
- Gave the webhooks real-HTTP-server round-trip tests an explicit 20s timeout
  (the default 5s was tight on the slower Node 18 CI runtime).

## [1.0.0] - 2026-05-13

First stable release. `tango-node` is now at **full feature parity** with both the Tango API and `tango-python` for the surface that remains after the subject-based webhook removal (see "Removed" below). Every read method and every endpoint/alert/signing helper available on `tango_python.TangoClient` has an idiomatic camelCase counterpart on `TangoClient`, the SDK's docs are auto-published to `docs.makegov.com/sdks/node/` via the composer pipeline, and from `1.x` on we'll only ship breaking changes on a major bump.

### Changed (breaking)

- **`createWebhookEndpoint({ name, ... })`** — `name` is now required. Previously the SDK silently fell back to the callback URL's host when `name` was omitted, which masked the server's `unique(user, name)` constraint until the second duplicate endpoint. Raising client-side gives a clearer error and matches `tango-python` 1.0.0's behavior.
- **`createWebhookAlert({ filters, ... })`** — `filters` is now validated as a non-empty plain object. Previously `{}` and arrays passed the check; the error message claimed "non-empty object" but didn't enforce it. Matches the server-side validation.

### Fixed

- `tests/unit/client.iterate.test.ts` — corrected the comment above the first `page` assertion; previous text claimed the first call should NOT carry a page, but the assertion (correctly) expects `page=1` since `listContracts` defaults to it.
- `docs/DEVELOPERS.md` — `listContracts({ offset: 25 })` example replaced with `{ page: 2 }` and "manual offset tracking" → "manual page/cursor tracking" (the method has never accepted `offset`).
- `CHANGELOG.md` — corrected "4 new unit test files" to "5"; the parenthesized list always contained 5 paths.
- Lint cleanup ahead of the npm publish — 44 redundant `as AnyRecord` / `as <T>` type-assertion casts dropped across `src/` (`@typescript-eslint/no-unnecessary-type-assertion` fires under the newer plugin minor that CI resolves). `src/webhooks/receiver.ts`: dropped the unused `AddressInfo` import, simplified `Delivery.bodyJson: unknown | null` → `unknown` (the latter already includes `null`), and restructured `WebhookReceiver.run()` to avoid `const receiver = this` (replaced with arrow-function closures over `getUrl`/`getDeliveries`/`stop`). No behavior change — tests still pass 220/220.
- `eslint.config.js` — disabled the core `no-undef` rule for TS files. TypeScript itself does undefined-symbol checking with knowledge of TS-only types (`AsyncDisposable`, `Disposable`, etc.); the core rule double-fires and false-flags those. Matches the typescript-eslint upstream guidance.

### Internal

- Pinned `devDependencies` to exact versions (dropped `^` from `package.json`). The previous unpinned ranges + gitignored `package-lock.json` meant CI re-resolved deps on every run and could pick up minor versions with stricter behavior that local installs hadn't seen yet — that's how the lint mismatch above slipped past local checks.

### Docs

- **README** updated for the docs-review sweep:
  - Added `TangoTimeoutError` to the documented error class list (it has been exported from `src/errors.ts` since v0.4 but the README omitted it).
  - Replaced the "_(Coming Soon!)_" marker on the docs link with the live `https://docs.makegov.com/sdks/node/` URL.
  - Rewrote the "Comprehensive API Coverage" feature bullet — the old enumeration listed fewer than half of the actually-implemented domains. New bullet points at the canonical "API Methods" section for the full surface.
- New `docs/CLIENT.md` — `TangoClient` constructor reference, environment variables, full retry/backoff semantics (including `Retry-After` handling), error-handling patterns, `fetchImpl` injection, and staging/local targeting. Ported from `docs.makegov.com/sdks/node/client.md` ahead of the docs-site auto-pull cutover.
- `docs/API_REFERENCE.md` enriched with notes from the docs-site `methods.md` that hadn't been folded in yet: `listContracts` page/cursor mutual exclusion, `getIdvSummary` / `listIdvSummaryAwards` deprecation (server returns 404), `listIdvLcats` clarification, `listOrganizations` `level` semantics, `createWebhookEndpoint` snake_case canonical vs camelCase legacy aliases (`name` is required either way per the 1.0.0 change above), `testWebhookEndpoint` post-#2252 cleanup (`{ endpoint: <id> }` is canonical), and `createWebhookAlert` field-rename notes (`name` vs `subscription_name`, `filters` vs `filter_definition`, singular `query_type`, update-writable field list).

### CI

- New `.github/workflows/docs-dispatch.yml` — fires on push to `main` when `docs/**`, `README.md`, or `CHANGELOG.md` changes and dispatches `external_updated` to the docs composer so the public docs site rebuilds with the latest SDK content. Required for the docs site's auto-pull pipeline.

### Parity closure — all previously-tracked gaps addressed

Every gap surfaced in the May 2026 parity audit is now closed:

#### Typed filter `Options` interfaces

- `listForecasts`, `listOpportunities`, `listNotices`, `listGrants` — previously `ListOptionsBase & Record<string, unknown>` with zero typed filters; now ship full `Options` interfaces (`ListForecastsOptions`, `ListOpportunitiesOptions`, `ListNoticesOptions`, `ListGrantsOptions`) enumerating every filter kwarg from the Python signatures. `ListNoticesOptions` deliberately omits `ordering` (server rejects it).
- `ListContractsOptions` expanded to enumerate all 27+ Python kwargs (`award_date*`, `awarding_agency`, `funding_agency`, `obligated_gte/lte`, `pop_*`, `expiring_*`, `keyword`/`recipient_name`/`recipient_uei`/`set_aside_type`/`naics_code`/`psc_code` aliases, `sort`+`order`→`ordering`, etc.).
- `ListEntitiesOptions` expanded with the 12 Python kwargs (`cage_code`, `naics`, `name`, `psc`, `purpose_of_registration_code`, `socioeconomic`, `state`, `total_awards_obligated_gte/lte`, `uei`, `zip_code`).
- `ListVehiclesOptions` expanded with all 21 filter kwargs (`vehicle_type`, `type_of_idc`, `contract_type`, `who_can_use`, `total_obligated_min/max`, etc.).
- `ListIdvsOptions` expanded with the full IDV filter surface.
- `ListOtasOptions` / `ListOtidvsOptions` expanded with the missing `_gte`/`_lte` ranges (`award_date_gte/lte`, `fiscal_year_gte/lte`, `expiring_gte/lte`, `pop_start_date_gte/lte`, `pop_end_date_gte/lte`).
- `ListAgenciesOptions` added (was inline `{ page?, limit? }`).

All `Options` interfaces keep a `[key: string]: unknown` index signature for forward-compatibility with new server-side filters that haven't been ported yet — typed fields give autocomplete and typo-protection on known filters; unknown fields still pass through.

#### `ShapeConfig` preset parity

Added: `PROTESTS_MINIMAL`, `OTAS_MINIMAL`, `OTIDVS_MINIMAL`, `SUBAWARDS_MINIMAL`, `GSA_ELIBRARY_CONTRACTS_MINIMAL`, `ORGANIZATIONS_MINIMAL`, `VEHICLE_ORDERS_MINIMAL`, `ITDASHBOARD_INVESTMENTS_MINIMAL`, `ITDASHBOARD_INVESTMENTS_COMPREHENSIVE`.

Updated to match Python field lists: `ENTITIES_COMPREHENSIVE` (now uses `federal_obligations(*)` expansion), `VEHICLES_MINIMAL` (extended to mirror Python's larger field list), `VEHICLES_COMPREHENSIVE` (dropped `competition_details(*)` per SDK v0.6.0; added `program_acronym`, `is_synthetic_solicitation`, `metrics(*)`, organization expansion).

#### Explicit schemas

Added 11 schemas + registry entries: `ORGANIZATION_OFFICE_SCHEMA`, `VEHICLE_METRICS_SCHEMA`, `ORGANIZATION_SCHEMA`, `OTA_SCHEMA`, `OTIDV_SCHEMA`, `SUBAWARD_SCHEMA`, `PROTEST_DOCKET_SCHEMA`, `PROTEST_SCHEMA`, `GSA_ELIBRARY_IDV_REF_SCHEMA`, `GSA_ELIBRARY_CONTRACT_SCHEMA`, `ITDASHBOARD_INVESTMENT_SCHEMA`. Wired into the `EXPLICIT_SCHEMAS` registry under canonical model names.

Also extended `VEHICLE_SCHEMA` with the fields the new `VEHICLES_*` presets reference: `is_synthetic_solicitation`, `program_acronym`, `organization` (expandable to `OrganizationOffice`), `metrics` (expandable to `VehicleMetrics`), `idv_count`, `total_obligated`, `latest_award_date`, `opportunity_id`, `description`.

#### Typed return models

- `client.resolve(input)` → `Promise<ResolveResult>` with typed `ResolveCandidate[]` (was `Promise<{ candidates: AnyRecord[]; count: number }>`).
- `client.validate(input)` → `Promise<ValidateResult>` (was `Promise<AnyRecord>`).
- `client.getAgency(code)` → `Promise<AgencyRecord>` (was `Promise<AnyRecord>`).
- `client.getProtest(caseNumber)` → `Promise<ProtestRecord>` with typed `docket`, `resolved_*`, etc.

All new types exported from package root.

#### Observability — `rateLimitInfo` + `lastResponseHeaders`

Two new instance properties on `TangoClient` mirroring Python's `rate_limit_info` / `last_response_headers`:

```typescript
await client.listContracts({ limit: 5 });
console.log(client.rateLimitInfo);
// { remaining: 98, limit: 100, resetIn: 60, retryAfter: null, limitType: "per_minute" }
console.log(client.lastResponseHeaders?.["x-request-id"]);
```

Both `null` until the first request completes; populated after every successful request. `HttpClient` parses `X-RateLimit-{Remaining,Limit,Reset,Type}` + `Retry-After` headers into a `RateLimitInfo` snapshot.

#### `listContracts` cursor pagination (non-breaking)

`ListContractsOptions` now accepts `cursor` alongside `page`. When `cursor` is supplied, the request omits `page` and uses keyset pagination (Python parity); otherwise falls back to page-based. `PaginatedResponse` gained a `cursor` field auto-extracted from `next` so callers can `client.listContracts({ cursor: resp.cursor })` for the next page without parsing the URL themselves.

#### `WebhookReceiver` framework

New `src/webhooks/receiver.ts`. `WebhookReceiver` dataclass-style class with `start()`, `stop()`, `url`, `deliveries`, `onDelivery` callback, optional `forwardTo` mirror, history cap, signature verification (via existing `verifySignature`). Two run patterns shipped:

- `await using rx = await new WebhookReceiver(opts).run();` (modern, `Symbol.asyncDispose`).
- `await WebhookReceiver.withRunning(opts, async (rx) => { ... });` (portable callback scope).

Pure `node:http` + native `fetch` — no new dependencies.

#### Webhook simulator

New `src/webhooks/simulate.ts`. `sign(payload, secret)` returns a `SignedRequest` (body bytes, signature header value, content-type). `deliver({ targetUrl, payload, secret, ... })` signs and POSTs via native `fetch` with `AbortSignal.timeout()`. Includes a `stableStringify` helper that matches Python's `json.dumps(sort_keys=True, separators=(",", ":"))` byte-for-byte so signatures are reproducible across languages.

#### Webhook CLI — `tango-node webhooks`

New `bin/tango-node` (entry in `src/bin/tango-node.ts`) backed by `commander`. Subcommands: `listen`, `simulate`, `trigger`, `fetch-sample`, `list-event-types`, `endpoints {list, get, create, delete}` — mirroring the Python `tango webhooks` CLI. New runtime dep: `commander@^12.1.0`.

#### Conformance gate

New `scripts/check-filter-shape-conformance.ts` + `npm run check-conformance` script. Walks `src/client.ts` with the TypeScript compiler AST, extracts each `list*` method's `Options` interface, and validates against the canonical manifest at `tango/contracts/filter_shape_contract.json`. JSON output + exit codes match the Python conformance script. Current state: **0 errors, 0 warnings** — parity verified.

#### Test coverage

Net **+74 tests** across the new work (220 total now passing, up from 146 pre-audit):

- ShapeConfig preset parity (`config.shapes.parity`)
- Explicit schema parity (`shapes.schema.parity`, 12 tests)
- WebhookReceiver lifecycle, signature paths, forwarding, history cap, `withRunning` + `Symbol.asyncDispose` (`webhooks/receiver`, 21 tests)
- Webhook simulator stable-stringify, sign-verify round-trip, deliver against a real `http.createServer`, timeout (`webhooks/simulate`, 17 tests)
- CLI subcommand wiring (`webhooks/cli`, 7 tests)
- Conformance script (`scripts/conformance`, 5 tests)
- Observability + cursor pagination + typed return models (`client.observability`, 11 tests)

### Internal

- `tsx` added as a devDependency to run the new conformance script.
- `HttpClient` constructor body unchanged; just adds two readonly fields (`lastResponseHeaders`, `rateLimitInfo`) populated on every successful response.

### Removed

- **Subject-based webhook subscriptions** are gone. The Tango API is dropping the `/api/webhooks/subscriptions/` surface for subject delivery; `tango-node` mirrors that here. Removed methods: `listWebhookSubscriptions`, `getWebhookSubscription`, `createWebhookSubscription`, `updateWebhookSubscription`, `deleteWebhookSubscription`. Removed types: `WebhookSubscription`, `WebhookSubscriptionCreateInput`, `WebhookSubscriptionUpdateInput`, `WebhookSubscriptionPayload`, `WebhookSubscriptionPayloadRecord`, `WebhookSubjectTypeDefinition`, `WebhookSampleSubject`, `ListWebhookSubscriptionsOptions`. `WebhookEventTypesResponse` no longer carries `subject_types` / `subject_type_definitions`; `WebhookEventType` no longer carries `default_subject_type`; sample-payload responses no longer carry `sample_subjects` / `sample_subscription_requests`. Use `createWebhookAlert` (filter-based delivery via `/api/webhooks/alerts/`) — that's the only remaining subscription path.

SemVer-major (`0.3.0` → `0.4.0`).

### Added

#### API parity — read methods

- **Lookups**: `listNaics`, `getNaics`, `listPsc`, `getPsc`, `listMasSins`, `getMasSin`, `listAssistanceListings`, `getAssistanceListing`, `listOrganizations`, `getOrganization`, `listOffices`, `getOffice`, `listDepartments` (`@deprecated` JSDoc), `getDepartment`, `getBusinessType`.
- **Awards completeness**: `listOtas`, `getOta`, `listOtidvs`, `getOtidv`, `listOtidvAwards`, `listSubawards`, `listGsaElibraryContracts`, `listLcats` (accepts `{ uei }` or `{ idvKey }`).
- **Other resources**: `listProtests`, `getProtest`, `listItDashboard`, `getItDashboard`, `listMetrics` (parameterized over `ownerType` since the API exposes metrics only under owner-scoped paths).
- **Utility endpoints**: `resolve(input)` (POST `/api/resolve/` — returns `{ candidates, count }`), `validate(input)` (POST `/api/validate/`).

#### API parity — typed wrappers for Python's `get_*_metrics` helpers

- `getEntityMetrics(uei, months, periodGrouping)`
- `getNaicsMetrics(code, months, periodGrouping)`
- `getPscMetrics(code, months, periodGrouping)`

#### API parity — entity, IDV, and agency sub-resources

- `listEntityContracts`, `listEntityIdvs`, `listEntityOtas`, `listEntityOtidvs`, `listEntitySubawards`, `listEntityLcats`
- `listIdvLcats(key, options?)` — typed sibling of the generic `listLcats({ idvKey })`
- `listAgencyAwardingContracts`, `listAgencyFundingContracts`

#### Webhook write API

- Endpoints: `createWebhookEndpoint` (now `name` is first-class; defaults to URL host if omitted), `updateWebhookEndpoint`, `deleteWebhookEndpoint`. `testWebhookEndpoint(endpointId)` is the canonical method; `testWebhookDelivery` is kept as an auto-resolving variant (omit `endpointId` to let the API pick the sole endpoint).
- Alerts (filter-subscription API): `listWebhookAlerts`, `getWebhookAlert`, `createWebhookAlert`, `updateWebhookAlert`, `deleteWebhookAlert`. `WebhookAlertCreateInput` now has an optional `endpoint` field — required for multi-endpoint accounts, optional for single-endpoint accounts (the API auto-resolves).

New typed input interfaces exported from the package root: `WebhookEndpointCreateInput`, `WebhookEndpointUpdateInput`, `WebhookAlertCreateInput`, `WebhookAlert`, plus options types for the new sub-resources.

#### Webhook signature helpers (parity with `tango_python.webhooks.signing`)

- `verifySignature(body, header, secret)` — constant-time HMAC-SHA256 verification. Accepts `"sha256=<hex>"` and bare-hex forms. Returns `boolean`, never throws.
- `generateSignature(body, secret)` — emits `"sha256=<hex>"` matching the dispatcher format.
- `parseSignatureHeader(header)` — returns `{ algorithm, signature } | null` for cleaner branching in receivers.

All exported from the package root; receivers don't need to instantiate `TangoClient`.

#### Async iterator pagination

For convenience, list methods now have async-iterator wrappers that handle `next` / `cursor` for you:

```typescript
for await (const contract of client.iterateContracts({ awarding_agency: "9700" })) {
  console.log(contract.piid, contract.total_contract_value);
}
```

Typed iterators: `iterateContracts`, `iterateEntities`, `iterateOpportunities`, `iterateNotices`, `iterateGrants`, `iterateForecasts`, `iterateIdvs`, `iterateVehicles`. Iteration is sequential (no concurrent requests) to respect API rate limits.

#### Retry with exponential backoff

`HttpClient` now automatically retries failed requests:

- Retries on 5xx, 408 (Request Timeout), 429 (Too Many Requests), network errors, and client-side timeouts.
- Does **not** retry on other 4xx — those surface as the appropriate `Tango*` error immediately.
- Exponential backoff: base `retryBackoffMs` (default 250ms), doubled per attempt, capped at 10s.
- Honors `Retry-After` headers (delta-seconds and HTTP-date) on 429/503.

#### Constructor surface

- `retries` (default `3`) and `retryBackoffMs` (default `250`) options on `TangoClientOptions`. Set `retries: 0` to disable.
- `timeout` accepted as a shorthand alias for `timeoutMs` (both in ms; `timeoutMs` wins if both are supplied).

#### Environment variable fallback

- `TANGO_BASE_URL` env var is now read when `baseUrl` is not passed to the constructor — parity with `TANGO_API_KEY`.

#### Misc

- `searchOpportunityAttachments`, `getVersion`, `listApiKeys` round out parity with the Python SDK's introspection / search surface.
- Shape generator now accepts `naics(code,description)` / `psc(code,description)` as canonical expands on Contract, Opportunity, Notice, Forecast, and Vehicle (IDV already had them).

### Changed

- `createWebhookEndpoint` and related write methods accept the canonical Tango API payload shape in addition to the previous camelCase wrappers — see the new typed input interfaces.
- `testWebhookEndpoint` / `testWebhookDelivery` now send the canonical `{ endpoint }` body key instead of the deprecated `{ endpoint_id }` (server still accepts both as aliases).
- `ListSubawardsOptions.ordering` narrowed from `string` to the literal union `"last_modified_date" | "-last_modified_date"`, matching the server-side enum (no other values are accepted; others 400).
- Shape generator rewrites legacy `naics_code(...)` / `psc_code(...)` expand spellings to canonical `naics(...)` / `psc(...)` before validation, matching the API's own expand aliases. Scalar `naics_code` / `psc_code` (no parens) is untouched and still returns the raw column value.

### Fixed

- `ShapeConfig.IDVS_COMPREHENSIVE` no longer includes `base_and_exercised_options_value`, which is not a valid IDV shape field — the API was returning `400 Invalid shape` on this preset. Now aligned with `tango_python.IDVS_COMPREHENSIVE`. Also reconciled `recipient.cage_code` → `recipient.cage` to match the Python preset exactly.
- `createWebhookAlert` now plumbs an explicit `endpoint` UUID through to the API. Multi-endpoint accounts can now create alerts directly instead of relying on the server's single-endpoint auto-resolution.
- **`Subaward` schema matches the server's `SubawardSerializer`.** The previous `SUBAWARD_SCHEMA` (ported from the broken Python schema) declared two fields the server has never exposed (`id`, `amount`) and was missing every real field — including `piid`, `key`, `awarding_office` / `funding_office` / `place_of_performance` / `subaward_details` / `fsrs_details` / `highly_compensated_officers` / `usaspending_permalink`, and the denormalized `prime_awardee_*` / `recipient_*` lookup columns. Shape strings that referenced any real field (e.g. `shape: "piid"`) would fail client-side validation with `unknown_field`. `SUBAWARD_SCHEMA` is now derived directly from `awards.serializers.subawards.SubawardSerializer` and the resource's runtime `available_fields`. New nested schemas `SubawardDetails`, `FsrsDetails`, `SubawardPlaceOfPerformance`, and `HighlyCompensatedOfficer` are registered so the corresponding shape expansions validate end-to-end.

### Internal

- Live smoke harnesses at `scripts/smoke-{reads,writes,extras,parity}.ts` exercise every new method against a running Tango instance. All four require `TANGO_API_KEY` in the environment (hard-fail if unset — no fallback).
- 5 new unit test files (`tests/unit/{client.parity,client.iterate,client.baseurl,webhooks.signing,config.shapes}.test.ts`) added; total suite is now 16 files / 111 tests / 82% line coverage.
- ESM build (`tsc -p tsconfig.json`) clean.

## [0.3.0] - 2026-02-09

### Added

- Vehicles endpoints: `listVehicles`, `getVehicle`, and `listVehicleAwardees` (supports shaping + flattening).
- IDV endpoints: `listIdvs`, `getIdv`, `listIdvAwards`, `listIdvChildIdvs`, `listIdvTransactions`, `getIdvSummary`, `listIdvSummaryAwards`.
- Webhooks v2 client support: event type discovery, subscription CRUD, endpoint management, test delivery, and sample payload helpers.

### Changed

- HTTP client now supports PATCH/PUT/DELETE for non-GET endpoints.
- `joiner` is now respected when unflattening `flat=true` responses on supported endpoints.

## [0.1.0] - 2025-11-21

- Initial Node.js port of the Tango Python SDK.
- Basic project scaffolding for client, models, and shapes.
- ESM + TypeScript build configuration.

## [0.1.4] - 2025-11-21

- Added tests and cleaned up formatting and structure of SDK.
