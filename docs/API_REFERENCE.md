# Tango Node SDK – API Reference

This document provides the full API reference for the **Node.js / TypeScript**
version of the Tango SDK. It is a translation of the Python SDK documentation,
rewritten for JavaScript runtime semantics, async/await, and the TypeScript
type system.

## Importing

```ts
import { TangoClient, ShapeConfig } from "@makegov/tango-node";
// Models (optional)
import type { Contract } from "@makegov/tango-node/models";
```

All methods are async and return Promises.

A filter given as a string goes out verbatim, so `"A|B"` reaches the API as typed. A typed filter takes a list (its type says `string | string[]`) exactly when the API reads several values, and the list is encoded the way the API reads it: OR filters joined with `|`, `ordering`, `listOpportunities()`'s `domain`, metrics `group_by`, and the budget `*__in` filters joined with commas, and `listOrganizations()`'s `type` as repeated keys. A filter the API reads as one value, such as `piid` or a date, takes one value.

A filter passed through an options object's index signature (one the SDK doesn't type yet) must be a string, number, or boolean. A boolean goes out as `true` or `false` and a number in plain decimal (`1000000000000000000000`, never `1e+21`); `NaN`, `Infinity`, a `Date`, an object, and a plain array throw `TangoValidationError`. To send a list there, wrap it in the encoding the API reads, since the SDK can't know it:

```ts
import { CommaParam, PipeParam, RepeatedParam } from "@makegov/tango-node";

await client.listEntities({ some_new_filter: new PipeParam(["a", "b"]) }); // some_new_filter=a|b
```

Every list and get method of a shaped resource returns that resource's model from `@makegov/tango-node/models` (`Contract`, `Entity`, `Opportunity`, and so on), wrapped in `PaginatedResponse` for lists. See [Typed models](#typed-models).

## Default shapes

When you pass no `shape`, the client's `defaultShapeMode` picks what a shaped method sends:

- `"minimal"` (the default) sends the method's `ShapeConfig` preset, a short field list ([`SHAPES.md`](SHAPES.md#shapeconfig-presets) lists each method's).
- `"api_default"` sends no shape, so the API applies its own default fields; the client still parses the response against the resource's schema.

```ts
const client = new TangoClient({ defaultShapeMode: "api_default" }); // or "minimal", the default
```

Per call, `shape: "..."` is always sent, whatever the mode, and `shape: ""` sends none in either mode.

---

## Agencies

### `listAgencies(options?)`

List federal departments and subagencies.

```ts
const resp = await client.listAgencies({ search: "defense", page: 1, limit: 25 });
```

#### Parameters

| Name     | Type     | Description                                                |
| -------- | -------- | ---------------------------------------------------------- |
| `search` | `string` | Search agencies by name, abbreviation, or code.            |
| `page`   | `number` | Page number (default 1).                                   |
| `limit`  | `number` | Max results per page (default 25; the API caps it at 100). |

It also takes `shape`, `flat`, `flatLists`, and `joiner` (see [Shapes](SHAPES.md)). It sends no default shape, so with none the API returns its own default: `code`, `name`, `abbreviation`, and `department(name,code)`.

#### Returns (Agencies)

`PaginatedResponse<Agency>`

---

### `getAgency(code, options?)`

Fetch a single agency by its code.

```ts
const agency = await client.getAgency("2000", { shape: "code,name,abbreviation" });
```

Takes `shape`, `flat`, `flatLists`, and `joiner`. Returns the agency (`code`, `name`, `abbreviation`, `department`).

---

## Contracts

### `listContracts(options)`

Search and list contract records.

```ts
const resp = await client.listContracts({
  keyword: "cloud",
  naics_code: "541511",
  shape: ShapeConfig.CONTRACTS_MINIMAL,
  flat: true,
});
```

#### Search / Filter Parameters

These mirror the Python SDK:

| Filter           | Maps to API param |
| ---------------- | ----------------- |
| `keyword`        | `search`          |
| `naics_code`     | `naics`           |
| `psc_code`       | `psc`             |
| `recipient_name` | `recipient`       |
| `recipient_uei`  | `uei`             |
| `set_aside_type` | `set_aside`       |

`key` is also a typed filter — pass a contract key (or several separated by `|`) to fetch specific records through the list endpoint.
The same `key` filter exists on `listIdvs`, `listOtas`, and `listOtidvs`.

`recipient_uei` (and `uei` on `listIdvs`, `listOtas` and `listOtidvs`) accepts several UEIs joined by `|`, matching awards to any of them, up to 500 (Tango API 5.11.0).
The SDK passes the value through unchanged.

`commercial_item_acquisition_procedures` filters by the FPDS commercial item acquisition procedures code (Tango API 5.10.0): `A` (commercial products/services), `B` (products or services pursuant to FAR 12.102(f)), `C` (services pursuant to FAR 12.102(g)), `D` (commercial procedures not used) or `E` (DoD Section 803 Commercial Solutions Opening).
Codes are case-insensitive and pipe-separated for OR, e.g. `"A|E"`; an unknown or multi-character code matches nothing.
It is also typed on `listIdvs`, `listIdvAwards` and `listIdvChildIdvs`, but the API does not offer it on OTAs or OT IDVs.

**Obligations by fiscal year — `obligations_by_fiscal_year(fiscal_year, obligated)`** (Tango API 5.11.0):

```ts
import type { FiscalYearObligation } from "@makegov/tango-node/models";

const resp = await client.listContracts({
  piid: "SOME_PIID",
  shape: "key,piid,obligated,obligations_by_fiscal_year(fiscal_year,obligated)",
});
for (const year of (resp.results[0].obligations_by_fiscal_year ?? []) as FiscalYearObligation[]) {
  console.log(year.fiscal_year, year.obligated); // number, decimal string
}
```

- Sums the award's transactions per federal fiscal year (October 1 starts the next fiscal year), oldest year first, each rounded to cents. A de-obligation nets against its own year, so a year can be zero or negative.
- Returned only when named: no default shape includes it.
- The same expand works on `listIdvs()`, `listOtas()`, `listOtidvs()` and the `get*` methods. On IDVs and OT IDVs the API always sends `null`, because their transactions report a running lifetime total rather than each action's obligation.
- The API also sends `null` for a contract or OTA with no dated transactions. On the shaped methods (`listContracts`, `getContract`, `listIdvs`, `getIdv` and the IDV child lists) the client reads a `null` nested list as `[]`, as it does for every nested list; `listOtas()` and `listOtidvs()` return the API's JSON as-is.

Sorting:

```ts
sort: "award_date",
order: "desc"   // -> ordering="-award_date"
```

Pagination + shaping options:

```ts
shape: string,
flat: boolean,
flatLists: boolean,
limit: number,
cursor: string,  // from the previous page's `cursor`
```

The contract list is keyset-paginated: pass the previous page's `cursor`, or walk it with `iterateContracts()`. It reads no `page`, so `page` is a type error and throws `TangoValidationError` at runtime. The `filters` bag is for filters only: a `page`, `cursor`, `limit`, or shaping key in it throws, naming the option to pass instead.

#### Returns (Contracts)

`PaginatedResponse<Contract>` materialized according to the requested shape. Date/datetime fields are parsed, decimals normalized to strings, nested recipients, agencies, and locations are objects.

### `getContractTransactions(key, options?)`

```ts
const tx = await client.getContractTransactions("CONTRACT_KEY", { page: 2 });
```

Page-numbered and unshaped: takes `page` and `limit` (the API caps it at 500) and sends nothing else, since the API rejects a `shape` on transactions. Rows are `AwardTransaction`, the type an award's `transactions` expand holds too: `transaction_date` a `Date`, `obligated` a decimal string, and `action_type` a `CodeDescription` (the expand sends only the code, so its `description` is absent there).

---

## Vehicles

Vehicles provide a solicitation-centric grouping of related IDVs.

### `listVehicles(options)`

```ts
const resp = await client.listVehicles({
  search: "GSA schedule",
  shape: ShapeConfig.VEHICLES_MINIMAL,
  page: 1,
  limit: 25,
});
```

Supported parameters:

- `search` (vehicle-level full-text search)
- `page`, `limit` (the API caps `limit` at 100)
- `shape`, `flat`, `flatLists`

Company counts (on both the list and detail defaults; neither is orderable or filterable):

- `holder_count`: distinct companies holding one of the vehicle's IDVs.
- `order_winner_count`: distinct companies that have won a task order under the vehicle.
- `awardee_count`: deprecated alias of `order_winner_count` (same value), removed at the API's next major version.

### `getVehicle(uuid, options?)`

```ts
const vehicle = await client.getVehicle("00000000-0000-0000-0000-000000000001", {
  shape: ShapeConfig.VEHICLES_COMPREHENSIVE,
});
```

Notes:

- On vehicle detail, `search` filters expanded `awardees(...)` when included in your `shape` (it does not filter the vehicle itself).
- When using `flat: true`, you can override the joiner with `joiner` (default `"."`).

### `listVehicleAwardees(uuid, options?)`

```ts
const awardees = await client.listVehicleAwardees("00000000-0000-0000-0000-000000000001", {
  shape: ShapeConfig.VEHICLE_AWARDEES_MINIMAL,
  search: "booz",
});
```

`search` narrows the awardees by full-text search.

---

## IDVs

IDVs (indefinite delivery vehicles) are the parent “vehicle award” records that can have child awards/orders under them.

### `listIdvs(options)`

```ts
const idvs = await client.listIdvs({
  limit: 25,
  cursor: null,
  shape: ShapeConfig.IDVS_MINIMAL,
  awarding_agency: "4700",
});
```

Notes:

- This endpoint uses **keyset pagination** (`cursor` + `limit`) rather than `page`.

### `getIdv(key, options?)`

```ts
const idv = await client.getIdv("SOME_IDV_KEY", {
  shape: ShapeConfig.IDVS_COMPREHENSIVE,
});
```

### `listIdvAwards(key, options?)`

Lists child awards (contracts) under an IDV.

```ts
const awards = await client.listIdvAwards("SOME_IDV_KEY", { limit: 25 });
```

### `listIdvChildIdvs({ key, ...options })`

```ts
const children = await client.listIdvChildIdvs({ key: "SOME_IDV_KEY", limit: 25 });
```

`key` names the parent IDV and picks the route, so the API's `key` filter, a child IDV's own award key, is the `idv_key` option.

### `listIdvTransactions(key, options?)`

```ts
const tx = await client.listIdvTransactions("SOME_IDV_KEY", { page: 2, limit: 100 });
```

Page-numbered: takes `page` and `limit` (default 100; the API caps it at 500), and nothing else; a `cursor` throws `TangoValidationError`, since the route never read it. Rows are `AwardTransaction`, as from `getContractTransactions()`.

---

## Entities

### `listEntities(options)`

```ts
const resp = await client.listEntities({
  search: "Acme",
  shape: ShapeConfig.ENTITIES_MINIMAL,
});
```

Filters:

- `search`
- `cage` (CAGE code, typed alongside the existing `cage_code`)
- any field names supported by the API

### `getEntity(uei, options?)`

Fetch a single entity by UEI or CAGE.

Returns a shaped entity object with nested addresses/fields based on the shape.

---

## Forecasts

### `listForecasts(options)`

Forecast search, with optional shaping.
`id` is a typed filter for fetching specific forecast records through the list endpoint.

---

## Opportunities

### `listOpportunities(options)`

Search SAM.gov opportunities with shaping.
`opportunity_id` is a typed filter for fetching specific opportunities through the list endpoint.

`awarded` (boolean) filters by whether the opportunity has an award, either posted on it or linked to it from a separate award notice, and `awardee_uei` filters by the awardee's UEI (case-insensitive; OR several with `|`).
Both search every opportunity rather than only active ones, and both require Tango API 5.5.0.

`domain` picks which listing to search; the API defaults to `"sam"` and returns a 400 for a value it doesn't accept.

**Attachment counts.** `meta(attachments_count,files_count,links_count)` counts an opportunity's attachments.
An attachment's `type` is `file` (a document; only a file has extracted text) or `link` (a URL the notice lists).
`files_count` and `links_count` count each, and `attachments_count` still counts every attachment, links included.
An attachment of any other type counts only in the total, so `files_count + links_count` need not equal `attachments_count`.
Both new counts are `null` until the opportunity has been counted, so read `null` as unknown, not zero.
They require Tango API 5.9.0 and are not in the SDK's default shape; name them in `shape`.

```ts
const page = await client.listOpportunities({
  shape: "opportunity_id,title,meta(attachments_count,files_count,links_count)",
});
```

**Extraction status.** `attachments(extraction_status)` reports where text extraction stands for each attachment: `pending`, `extracting`, `completed`, `failed` or `unsupported`, so you can tell why `extracted_text` is missing (Tango API 5.11.0).
It works on notices too, and like every attachment field it must be named, e.g. `shape: "opportunity_id,attachments(name,extracted_text,extraction_status)"`.

**eBuy and combined rows.** Rows from the eBuy listing (`domain` set to `ebuy` or `sam,ebuy`) come back as `EbuyOpportunityRecord`.
The API ignores `shape` for them and always sends the same keys: `domain` (always `"ebuy"`), `request_id`, `request_type`, `title`, `description`, `set_aside_type`, `contract_type`, `award_method`, `reference_number`, `buyer_name`, `buyer_department`, `buyer_agency`, `posted_at`, and `closes_at`.
Every one except `domain` can be `null`; the client parses `posted_at` and `closes_at` to `Date`, as on `EbuyRequestRecord`, and puts a key the API adds later in `extra`.
When the combined listing returns SAM rows, the API doesn't apply `shape` to them either, so the client parses them against the whole `Opportunity` schema; `domain: "sam"` and other keys `Opportunity` doesn't declare, such as `notice_id`, are in `extra`.
A row with no `domain` key is shaped exactly as before.
The declared row type is `Opportunity | EbuyOpportunityRecord`; `isEbuyOpportunity(row)` narrows a row to `EbuyOpportunityRecord`, and the other branch to `Opportunity`.
`upstreamWarnings` on the page lists the parts of a combined listing the API couldn't include in it (see [Pagination](#pagination)).
`domain=ebuy` needs eBuy access (a linked GSA Schedule contract): without it the API returns 403, and where eBuy isn't enabled it returns 400.

```ts
import { isEbuyOpportunity } from "@makegov/tango-node";

const page = await client.listOpportunities({ domain: "sam,ebuy" });
for (const row of page.results) {
  if (isEbuyOpportunity(row)) console.log(row.request_id, row.closes_at);
  else console.log(row.domain, row.title);
}
if (page.upstreamWarnings) console.warn(page.upstreamWarnings);
```

---

## Notices

### `listNotices(options)`

**Attachment counts.** `file_count` and `link_count` sit beside `attachment_count` and follow the same rules as the opportunity counts above: files are documents, links are URLs the notice lists, `attachment_count` still counts every attachment, the two need not add up to it, and each is `null` (unknown, not zero) until the notice has been counted.
They require Tango API 5.9.0; name them in `shape`, e.g. `shape: "notice_id,title,attachment_count,file_count,link_count"`.

---

## Grants

### `listGrants(options)`

---

## Organizations / Offices / Departments

### `listOrganizations(options?)`

The canonical agency/department/office hierarchy. `level` filters by hierarchy depth: `1` = department, `2` = agency, `3` = sub-agency, and so on.

`type` takes one organization type (`DEPARTMENT`, `AGENCY`, `OFFICE`, …) or an array of them, which goes out as repeated `type` keys, the only form this filter reads; a `|`-joined string matches nothing.

```ts
const orgs = await client.listOrganizations({
  level: 1, // 1 = department, 2 = agency, 3 = sub-agency, …
  include_inactive: false,
  search: "Defense",
  limit: 25,
});
```

### `getOrganization(identifier, options?)`

```ts
const org = await client.getOrganization("ORG_KEY");
```

### `listOffices(options?)`

```ts
const offices = await client.listOffices({ search: "acquisitions" });
```

### `getOffice(code, options?)`

```ts
const office = await client.getOffice("4732XX");
```

Takes `shape`, `flat`, `flatLists`, and `joiner`; with no `shape`, the API returns its own default.

### `listDepartments(options?)`

> **Deprecated.** Use `listOrganizations({ level: 1 })` instead. The standalone departments endpoint is retained for backward compatibility and will be removed in a future API version.

```ts
const depts = await client.listDepartments({ page: 1, limit: 25 });
```

### `getDepartment(code, options?)`

```ts
const dept = await client.getDepartment("097");
```

Takes `shape`, `flat`, `flatLists`, and `joiner`; with no `shape`, the API returns its own default.

---

## OTAs

Other Transaction Agreements — non-FAR-based awards.

### `listOtas(options?)`

Uses **keyset pagination** (`cursor` + `limit`).

```ts
const otas = await client.listOtas({ limit: 25, awarding_agency: "4700" });
```

### `getOta(key, options?)`

```ts
const ota = await client.getOta("OTA_KEY");
```

---

## OTIDVs

Other Transaction IDVs — umbrella OT agreements with child awards.

### `listOtidvs(options?)`

Uses **keyset pagination** (`cursor` + `limit`).

```ts
const otidvs = await client.listOtidvs({ limit: 25 });
```

### `getOtidv(key, options?)`

```ts
const otidv = await client.getOtidv("OTIDV_KEY");
```

### `listOtidvAwards(key, options?)`

```ts
const awards = await client.listOtidvAwards("OTIDV_KEY", { limit: 25 });
```

Uses **keyset pagination** (`cursor` + `limit`), like `listOtas()` and `listOtidvs()`; none of the three sends `page`.

---

## Subawards

### `listSubawards(options?)`

```ts
const subs = await client.listSubawards({ prime_uei: "ABC123DEF456", limit: 25 });
const sub = await client.getSubaward("SUBAWARD_KEY", { shape: "award_key,subaward_details(amount)" });
```

`getSubaward(key, options?)` takes `shape`, `flat`, `flatLists`, and `joiner`, like the other detail methods.

---

## Subgrants

Subawards reported under federal grants and cooperative agreements, from USAspending.

### `listSubgrants(options?)` / `getSubgrant(key, options?)`

```ts
const subgrants = await client.listSubgrants({ prime_uei: "PRIMEUEI1234", fiscal_year: 2025 });
const report = await client.getSubgrant(subgrants.results[0].key as string);
```

`getSubgrant()` takes the report UUID and answers retired reports too.

### Per-award and per-entity lists

- `listAssistanceGrantSubgrants(key, options?)`, `listAssistanceLoanSubgrants(key, options?)`, `listAssistanceDirectPaymentSubgrants(key, options?)`, `listAssistanceOtherSubgrants(key, options?)`: the subgrants under one prime assistance award, by the award's `key` (a retired key still resolves).
- `listEntitySubgrants(uei, options?)`: the subgrants an entity received, by the subgrantee's UEI.

#### Parameters (subgrants)

Every list takes the same options (`ListSubgrantsOptions`), and the API rejects any other param with a 400:

| Name                                       | Type               | Description                                                                                                 |
| ------------------------------------------ | ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `assistance_listing`                       | `string`           | The prime award's assistance listing (CFDA) number, e.g. `12.300`.                                          |
| `award_key`                                | `string`           | The prime award's key.                                                                                      |
| `fain`                                     | `string`           | The prime award's FAIN, case-insensitive.                                                                   |
| `fiscal_year` / `_gte` / `_lte`            | `number \| string` | Fiscal year, exact or bounded.                                                                              |
| `include_retired`                          | `boolean`          | Include reports USAspending has retired; a list hides them otherwise.                                       |
| `key`                                      | `string`           | Subgrant report UUID. OR several with `\|`.                                                                 |
| `prime_assistance_group`                   | `string`           | `grant`, `loan`, `direct_payment`, or `other`. OR several with `\|`.                                        |
| `prime_uei` / `sub_uei`                    | `string`           | The prime awardee's or the subgrantee's UEI.                                                                |
| `recipient`                                | `string`           | Search by recipient, at least 2 characters.                                                                 |
| `ordering`                                 | `string`           | `last_modified_date` or `-last_modified_date`.                                                              |

The standard `page` / `limit` / `shape` / `flat` / `flatLists` / `joiner` options apply. Every list and `getSubgrant()` default to `ShapeConfig.SUBGRANTS_MINIMAL` (`award_key,prime_recipient(uei,display_name),subgrant_recipient(uei,display_name)`), and rows come back typed as `Subgrant`, with dates parsed. Each list has an `iterate*` twin, e.g. `iterateSubgrants()` and `iterateEntitySubgrants(uei)`.

---

## Financial-Assistance Awards

Federal financial-assistance awards from USAspending, in four groups by GSDM assistance type. Requires Tango API 5.12.0.

| Group                              | Assistance types                                                              | List                             | Detail                            | Transactions                                   | Listings                                   |
| ---------------------------------- | ----------------------------------------------------------------------------- | -------------------------------- | --------------------------------- | ---------------------------------------------- | ------------------------------------------ |
| `/api/assistance/grants/`          | `F001` grant, `F002` cooperative agreement                                    | `listAssistanceGrants()`         | `getAssistanceGrant(key)`         | `listAssistanceGrantTransactions(key)`         | `listAssistanceGrantListings(key)`         |
| `/api/assistance/loans/`           | `F003` direct loan, `F004` loan guarantee                                     | `listAssistanceLoans()`          | `getAssistanceLoan(key)`          | `listAssistanceLoanTransactions(key)`          | `listAssistanceLoanListings(key)`          |
| `/api/assistance/direct_payments/` | `F006` direct payment for specified use, `F007` with unrestricted use         | `listAssistanceDirectPayments()` | `getAssistanceDirectPayment(key)` | `listAssistanceDirectPaymentTransactions(key)` | `listAssistanceDirectPaymentListings(key)` |
| `/api/assistance/other/`           | `F005` insurance, `F008` asset forfeiture, `F009` property sale, `F010` other | `listAssistanceOther()`          | `getAssistanceOther(key)`         | `listAssistanceOtherTransactions(key)`         | `listAssistanceOtherListings(key)`         |

All four groups take the same filters and return the same shape. These are awards already obligated; grant opportunities you can apply for are `listGrants()`.

### `listAssistanceGrants(options?)` (and the other three lists)

```ts
const grants = await client.listAssistanceGrants({
  cfda_number: "93.778",
  pop_state: "VA",
  fiscal_year: 2026,
  ordering: "-obligated",
  limit: 25,
});

for (const award of grants.results) {
  console.log(award.key, award.award_date, award.obligated, (award.recipient as { legal_business_name?: string } | null)?.legal_business_name);
}

const next = await client.listAssistanceGrants({ cfda_number: "93.778", cursor: grants.cursor });
```

The lists are cursor-paginated: pass the previous page's `cursor`, or walk them with `iterateAssistanceGrants()` / `iterateAssistanceLoans()` / `iterateAssistanceDirectPayments()` / `iterateAssistanceOther()`. `page` is a type error and throws `TangoValidationError`. The API caps `limit` at 100. Every list defaults to `ShapeConfig.ASSISTANCE_AWARDS_MINIMAL`, the API's own default shape.

#### Parameters (financial-assistance awards)

| Name                                       | Type               | Description                                                                                                                                       |
| ------------------------------------------ | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `key`                                      | `string`           | Award key, exact. OR several with `\|`.                                                                                                           |
| `fain`                                     | `string`           | Federal Award Identification Number, exact. OR several with `\|`.                                                                                 |
| `uri`                                      | `string`           | Unique Record Identifier, carried by aggregate records, exact. OR several with `\|`.                                                              |
| `funding_opportunity_number`               | `string`           | The funding opportunity number the award was made under, as on the Grants.gov opportunity. OR several with `\|`.                                  |
| `uei`                                      | `string`           | Recipient UEI, exact. OR several with `\|`.                                                                                                       |
| `recipient`                                | `string`           | Recipient name or UEI; each term matches the recipients closest to it by name. A term under three characters returns 400. OR several with `\|`.   |
| `awarding_agency` / `funding_agency`       | `string`           | Agency code, name or abbreviation (best-effort matching). OR several with `\|`.                                                                   |
| `cfda_number`                              | `string`           | The award's primary assistance listing (CFDA) number, e.g. `93.778`. OR several with `\|`.                                                        |
| `assistance_type`                          | `string`           | GSDM assistance type code (`F001`-`F010`), case-insensitive. OR several with `\|`.                                                                |
| `record_type`                              | `string`           | `1` aggregate, `2` non-aggregate, `3` individual recipient (PII-redacted). OR several with `\|`.                                                  |
| `business_funds_indicator`                 | `string`           | `NON` (not Recovery Act) or `REC` (Recovery Act), case-insensitive.                                                                               |
| `disaster_emergency_fund_code`             | `string`           | Disaster Emergency Fund Code, e.g. `L`, case-insensitive. OR several with `\|`.                                                                   |
| `award_date` / `award_date_gte` / `_lte`   | `string`           | Award date, exact or range (`YYYY-MM-DD`).                                                                                                        |
| `fiscal_year` / `fiscal_year_gte` / `_lte` | `number \| string` | Federal fiscal year of the award, exact or range.                                                                                                 |
| `pop_start_date_gte` / `_lte`              | `string`           | Period of performance start date range (`YYYY-MM-DD`).                                                                                            |
| `pop_end_date_gte` / `_lte`                | `string`           | Period of performance current end date range (`YYYY-MM-DD`).                                                                                      |
| `pop_state` / `pop_country` / `pop_zip`    | `string`           | Place of performance state code, ISO 3166 alpha-3 country code, or five-digit ZIP. OR several with `\|`.                                          |
| `obligated_gte` / `obligated_lte`          | `number \| string` | Obligated amount range (USD).                                                                                                                     |
| `search`                                   | `string`           | Full-text search over identifiers, recipient names, assistance listing titles and award descriptions. Web-search syntax: `a b`, `a or b`, `a -b`. |
| `ordering`                                 | `string`           | `award_date` (default `-award_date`), `obligated` or `pragmatic_obligations`.                                                                     |

To compare dollar amounts across the four groups, read or order by `pragmatic_obligations`: it's the obligation for grants and payments, and the subsidy cost for loans.

### `getAssistanceGrant(key, options?)` (and the other three)

```ts
const award = await client.getAssistanceGrant("ASST_NON_693JF72440048_069", {
  shape: "key,fain,obligated,recipient(uei,legal_business_name),listings(*),obligations_by_fiscal_year(*)",
});
```

Takes the award's `key`. A retired key (one in the award's `former_award_keys`) returns the award that carries it now, with its current `key` in the body. An award lives under one group's endpoint; if its assistance type moves to another group, its old URL returns 404. Defaults to `ShapeConfig.ASSISTANCE_AWARDS_MINIMAL`.

- `recipient` is a shared recipient record under `Entity`'s field names, and is `null` on aggregate and PII-redacted records (record types `1` and `3`). Its `business_types` are USAspending's recipient-type codes, not SAM.gov's.
- `listings(...)`, `transactions(...)`, `officers(...)`, `recipient_address(...)` and `obligations_by_fiscal_year(...)` are available only when named in `shape`.
- Dates are parsed to `Date` and money fields to decimal strings. The `AssistanceAward` interface in `@makegov/tango-node/models` lists every field.

### `listAssistanceGrantTransactions(key, options?)` / `listAssistanceGrantListings(key, options?)` (and the other three)

```ts
const transactions = await client.listAssistanceGrantTransactions("ASST_NON_693JF72440048_069", { limit: 100 });
const listings = await client.listAssistanceGrantListings("ASST_NON_693JF72440048_069");
```

An award's transactions, latest first, and its money broken out by assistance listing, primary listing first. Both are page-numbered (`page`, `limit`) and unshaped; rows come back typed `AssistanceTransaction` and `AssistanceAwardListing`, with dates parsed and money as decimal strings. Transactions default to 100 per page and cap at 500; listings default to 25 and cap at 100.

---

## GSA eLibrary Contracts

### `listGsaElibraryContracts(options?)`

Returns only active contracts by default: ones GSA still lists on eLibrary whose current option period ends today or later. Pass `active` or `delisted` to replace that default; `active: false` returns every inactive contract, and `delisted: true` returns the ones GSA no longer lists.

```ts
const contracts = await client.listGsaElibraryContracts({ schedule: "MAS", limit: 25 });
const delisted = await client.listGsaElibraryContracts({ delisted: true });
```

Each contract carries `active`, `listed`, `delisted_on`, and `current_option_period_end_date`, and so does the `gsa_elibrary` contract embedded on an IDV, which is never filtered by status.

### `getGsaElibraryContract(uuid, options?)`

Fetch a single GSA eLibrary contract by UUID, whatever its status, with the standard `shape` / `flat` / `flatLists` / `joiner` options.
Defaults to `ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL` when no shape is passed.

```ts
const contract = await client.getGsaElibraryContract("00000000-0000-0000-0000-000000000001", {
  shape: ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL,
});
```

---

## GSA eBuy

Requests for quotes, proposals and information (RFQs, RFPs, RFIs) posted to GSA eBuy under GSA schedule contracts. Requires the Pro tier or above; below it the request endpoints return 403.

eBuy results are scoped to the GSA schedule contracts linked to your account. A caller with no linked contract gets an **empty list, not an error** — call `getEbuyAccess()` to tell "no access" from "no matches".

### `listEbuyRequests(options?)`

```ts
const requests = await client.listEbuyRequests({
  sin: "54151S",
  status: "Open",
  close_date_after: "2026-10-01",
  limit: 25,
});
```

#### Parameters (GSA eBuy)

| Name                           | Type     | Description                                                                                                                                |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `search`                       | `string` | Full-text search over title, description, reference number, request id and attachment text. Ranks by relevance unless `ordering` is given. |
| `rfq_id`                       | `string` | eBuy request id, exact (e.g. `RFQ1835158`).                                                                                                |
| `reference_number`             | `string` | The buyer's own solicitation number; dashed and undashed spellings both match.                                                             |
| `request_type`                 | `string` | `RFQ`, `RFP` or `RFI`.                                                                                                                     |
| `status`                       | `string` | `Open` or `Cancelled` — frozen at the last-seen state (see below).                                                                         |
| `sin`                          | `string` | Special Item Number the request was posted under.                                                                                          |
| `schedule`                     | `string` | GSA schedule the request was posted under.                                                                                                 |
| `buyer_agency`                 | `string` | Buying department as fed, free text.                                                                                                       |
| `agency`                       | `string` | Agency name, abbreviation or code, including every sub-agency and office beneath it (Tango API 5.3.0+).                                    |
| `contract_number`              | `string` | Narrow to one of your own linked contracts. A contract you do not hold returns nothing rather than an error.                               |
| `issue_date_after` / `_before` | `string` | `YYYY-MM-DD`, inclusive.                                                                                                                   |
| `close_date_after` / `_before` | `string` | `YYYY-MM-DD`, inclusive.                                                                                                                   |
| `ordering`                     | `string` | `issue_date` (default `-issue_date`), `close_date`, `last_seen`, or `modified`; prefix `-` for descending.                                 |

Every filter except `contract_number` and the date bounds accepts `|` for OR. The standard `page` / `limit` / `shape` / `flat` / `flatLists` / `joiner` options apply. The default list shape is `ShapeConfig.EBUY_REQUESTS_MINIMAL`: `rfq_id,request_type,title,schedule,sin,status,buyer_name,buyer_agency,buyer_agency_code,reference_number,issue_date,close_date,attachment_count,link_count,last_seen`.

Three properties of the data worth knowing:

- **`status` is frozen at the last-seen state.** eBuy only carries currently-active requests, so a request that closes stops appearing rather than getting a final row. `Open` means "open the last time it was seen" — use `last_seen` for staleness.
- **The contract number a request was posted under is never returned** in any payload.
- **`buyer_agency_code`** and several buyer and contracting-officer fields are sparse on older requests.

### `getEbuyRequest(rfqId, options?)`

```ts
const request = await client.getEbuyRequest("RFQ1835158");
for (const attachment of request.attachments ?? []) {
  console.log(attachment.doc_seq_num, attachment.doc_name, attachment.is_link);
}
```

Returns an `EbuyRequestRecord`. The default shape, `ShapeConfig.EBUY_REQUESTS_COMPREHENSIVE`, is every field plus `organization(*)` (the buying office, in the same shape as other resources' awarding office) and each attachment's fields other than `extracted_text`. A request outside your contract scope throws `TangoNotFoundError`, the same as an id that does not exist.

**Reading a document's text — `attachments(extracted_text)`** (Tango API 5.9.1+):

```ts
const request = await client.getEbuyRequest("RFQ1835158", {
  shape: "rfq_id,attachments(doc_seq_num,doc_name,extracted_text)",
});
for (const attachment of request.attachments ?? []) {
  if ("extracted_text" in attachment) console.log(attachment.doc_name, attachment.extracted_text);
}
```

`extracted_text` is the text extracted from an attachment's document. Three behaviors to know:

- **It must be named.** Ask for it alone or alongside other attachment fields.
- **Neither the default detail shape nor `attachments(*)` carries it.**
- **The key is absent rather than null** for an attachment with no text: a link, an empty scan, or a document not yet extracted. Check with `in` rather than for a nullish value.

### `getEbuyAttachmentUrl(rfqId, docSeqNum)`

```ts
const url = await client.getEbuyAttachmentUrl("RFQ1835158", 3852759);
const res = await fetch(url);
```

Returns a presigned download URL for one attachment without downloading it. The URL expires after about five minutes, so fetch it promptly rather than storing it.

- An attachment with `is_link: true` is an external link, not a stored document: the call throws `TangoEbuyAttachmentLinkError`, whose `url` is the link target.
- A document that has not been captured yet throws `TangoNotFoundError`.

### `getEbuyAccess()`

```ts
const access = await client.getEbuyAccess();
// { enabled: false, reason: "no_contract_grant", contracts: [] }
```

Returns `{ enabled, reason, contracts }`. `reason` is `"tier_required"` below the Pro tier, `"no_contract_grant"` when no contract is linked to your account, and `null` when `enabled` is true; `tier_required` wins when both apply. `contracts` lists your own active grants, sorted.

---

## Protests

### `listProtests(options?)`

Bid protests from GAO, the Court of Federal Claims (COFC) and SBA OHA.

```ts
const protests = await client.listProtests({ source_system: "gao", limit: 25 });
```

`naics_code` is a typed filter sent to the API verbatim (it is **not** remapped to `naics`, unlike the contracts alias).

### `getProtest(caseId, options?)`

```ts
const protest = await client.getProtest("CASE_UUID");
```

Takes the case's `case_id` UUID, not a case number. To look a case up by number, list with `case_number` and read `case_id` off the result.

---

## Contract Appeals

Contract Disputes Act decisions from the two boards of contract appeals — the CBCA (civilian) and the ASBCA (defense). These are disputes under an existing contract; a challenge to an award is a bid protest, which is the separate [Protests](#protests) resource.

### `listContractAppeals(options?)`

```ts
const appeals = await client.listContractAppeals({
  board: "asbca",
  decision_date_after: "2026-01-01",
  limit: 25,
});
```

#### Parameters (Contract Appeals)

| Name                              | Type      | Description                                                                            |
| --------------------------------- | --------- | -------------------------------------------------------------------------------------- |
| `search`                          | `string`  | Ranked full-text search across the decision.                                           |
| `board`                           | `string`  | `cbca` or `asbca`.                                                                     |
| `docket`                          | `string`  | Docket number, as the board publishes it.                                              |
| `appellant`                       | `string`  | Appellant name.                                                                        |
| `judge`                           | `string`  | Deciding judge.                                                                        |
| `decision_type`                   | `string`  | Normalized decision type.                                                              |
| `decision_date_after` / `_before` | `string`  | ISO date bounds on the decision date.                                                  |
| `listed`                          | `boolean` | Whether the decision is currently on the board's published listing.                    |
| `document_id`                     | `string`  | The board's own document identifier.                                                   |
| `ordering`                        | `string`  | `decision_date` (default `-decision_date`), `appellant`, `first_listed_at`, or `rank`. |

`rank` ordering is only meaningful with a non-empty `search`. The standard `page` / `limit` / `shape` / `flat` / `flatLists` / `joiner` options apply.

The list defaults to `ShapeConfig.CONTRACT_APPEALS_MINIMAL` and `getContractAppeal()` to `ShapeConfig.CONTRACT_APPEALS_COMPREHENSIVE`, the API's own defaults, so name other fields in `shape` when you need them. `decision_text` is served on the Enterprise tier only, and below it the key is **absent rather than null** — test for presence, not for a nullish value.

### `getContractAppeal(uuid, options?)`

```ts
const appeal = await client.getContractAppeal("00000000-0000-0000-0000-000000000001", {
  shape: "uuid,board,docket_numbers,decision_date,appellant,judge,decision_text",
});
```

Returns a `ContractAppealRecord`. Every property on it is optional, for the same two reasons: an unshaped list carries only the core subset, and `decision_text` is tier-gated.

---

## Federal Register

Federal Register documents: rules, proposed rules, notices and presidential documents published since 1994.

A document is identified by `uuid`. `document_number` is not unique on its own: the Federal Register reused some numbers before 2016, so `document_number` can return more than one document.

### `listFederalRegisterDocuments(options?)`

```ts
const documents = await client.listFederalRegisterDocuments({
  type: "Proposed Rule",
  comments_open: true,
  agency: "EPA",
  limit: 25,
});

for (const doc of documents.results) {
  console.log(doc.document_number, doc.publication_date, doc.title, doc.comments_close_on);
}
```

#### Parameters (Federal Register)

| Name                                       | Type               | Description                                                                                                                                                                                                                                                      |
| ------------------------------------------ | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `search`                                   | `string`           | Ranked full-text search over the title, abstract and action. Wrap in double quotes for a phrase.                                                                                                                                                                 |
| `document_number`                          | `string`           | Exact FR document number, e.g. `2016-31922`. OR several with `\|`.                                                                                                                                                                                               |
| `type`                                     | `string`           | `Notice`, `Rule`, `Proposed Rule`, `Presidential Document`, `Correction`, `Sunshine Act Document` or `Uncategorized Document` (case-insensitive). OR several with `\|`. An unknown type is an error, not an empty page.                                          |
| `agency`                                   | `string`           | A Tango agency name, abbreviation, code or organization key, e.g. `EPA`. Matches a document when any agency it lists falls within that organization, so a department includes its sub-agencies. OR several with `\|`.                                            |
| `fr_agency`                                | `string`           | The Federal Register's own agency slug, e.g. `environmental-protection-agency`. OR several with `\|`.                                                                                                                                                            |
| `publication_date_after` / `_before`       | `string`           | Publication date range (`YYYY-MM-DD`).                                                                                                                                                                                                                           |
| `effective_on_after` / `_before`           | `string`           | Effective date range (`YYYY-MM-DD`).                                                                                                                                                                                                                             |
| `comments_close_on_after` / `_before`      | `string`           | Comment-deadline range (`YYYY-MM-DD`).                                                                                                                                                                                                                           |
| `comments_open`                            | `boolean`          | `true` for documents whose comment period closes today or later, `false` for those already closed. Documents with no comment deadline match neither.                                                                                                             |
| `cfr_title`                                | `string \| number` | A CFR title number, e.g. `40`.                                                                                                                                                                                                                                   |
| `cfr_part`                                 | `string \| number` | A CFR part number, e.g. `52`. Requires `cfr_title`, and both must match the same CFR reference, so `cfr_title: 40, cfr_part: 52` finds 40 CFR 52.                                                                                                                |
| `significant`                              | `boolean`          | Significant under Executive Order 12866.                                                                                                                                                                                                                         |
| `rin`                                      | `string`           | A Regulation Identifier Number, e.g. `2060-AV16`. OR several with `\|`.                                                                                                                                                                                          |
| `executive_order_number`                   | `string \| number` | Exact executive order number.                                                                                                                                                                                                                                    |
| `ordering`                                 | `string`           | `publication_date` (default `-publication_date`), `effective_on`, `comments_close_on`, `document_number` or `rank`.                                                                                                                                              |

`rank` ordering requires a non-empty `search`. The standard `page` / `limit` / `shape` / `flat` / `flatLists` / `joiner` options apply, and the list defaults to `ShapeConfig.FEDERAL_REGISTER_MINIMAL`.

Documents published before 2008 are mostly `Uncategorized Document`, so a `type` filter undercounts that era.

### `getFederalRegisterDocument(uuid, options?)`

```ts
const document = await client.getFederalRegisterDocument("00000000-0000-0000-0000-000000000001", {
  shape: "uuid,document_number,title,full_text",
});
```

Takes the document's `uuid`, not its `document_number`. To look one up by number, use `listFederalRegisterDocuments({ document_number })`. Defaults to `ShapeConfig.FEDERAL_REGISTER_COMPREHENSIVE`.

- `agencies`, `cfr_references`, `dockets` and `topics` are the Federal Register's own structures, served as published. `agencies` carries Federal Register agency slugs, not Tango organization keys.
- `full_text`, the document's plain text, is available on this method only and only when named in `shape`. It can run to several MB, so neither default shape includes it.
- `publication_date`, `effective_on`, `comments_close_on` and `signing_date` are parsed to `Date`. The `FederalRegisterDocument` interface in `@makegov/tango-node/models` lists every field.

---

## Award Announcements

Federal award announcements from two sources, named on every row by `source`. Available at every tier.

- `official_release` rows are the awards of $7.5 million or more that the Department of War publishes in its daily contracts release, with the text as published.
- `makegov_generated` rows cover new civilian IDVs of $25 million or more and every new OTA and OT IDV. They are written by MakeGov from FPDS data with a language model and are not government text.

A generated announcement is dropped when an official release covers the same award.

### `listAwardAnnouncements(options?)`

```ts
const announcements = await client.listAwardAnnouncements({
  source: "official_release",
  agency: "Navy",
  amount_min: 100000000,
  ordering: "-amount",
  limit: 25,
});

for (const item of announcements.results) {
  console.log(item.published_date, item.amount, item.value_kind, item.title);
}
```

#### Parameters (Award Announcements)

| Name | Type | Description |
| ---- | ---- | ----------- |
| `search` | `string` | Full-text search over the title and text; a match in the title ranks above a match in the text. Wrap in double quotes for a phrase. |
| `source` | `string` | `official_release` or `makegov_generated`. |
| `agency` | `string` | A Tango agency name, abbreviation, code or organization key, e.g. `Navy`. OR several with `\|`. |
| `component` | `string` | The section header of the official release as printed, e.g. `NAVY`. Case-insensitive exact match; OR several with `\|`. Generated announcements have no component. |
| `published_date_after` / `_before` | `string` | Publication date range (`YYYY-MM-DD`). |
| `award_date_after` / `_before` | `string` | Award date range (`YYYY-MM-DD`). |
| `amount_min` / `amount_max` | `number \| string` | Amount range in USD. |
| `piid` | `string` | A contract number named in the announcement, e.g. `N00019-25-C-0070` or `N0001925C0070`. Dashes and case are ignored. OR several with `\|`. |
| `awardee` | `string` | Case-insensitive substring match on the awardee names, at least 3 characters. |
| `uei` | `string` | An exact UEI of an awardee. Official releases print no UEI, so this matches only where one was resolved. |
| `action_type` | `string` | Action type, e.g. `new_award`. OR several with `\|`. |
| `announcement_type` | `string` | Announcement type. OR several with `\|`. |
| `civilian` | `boolean` | Announces a civilian award. |
| `small_business` | `boolean` | `true` keeps announcements with at least one small-business awardee, `false` keeps those whose awardees are stated not to be small. Generated announcements state neither, so both exclude them. |
| `is_modification` | `boolean` | Announces a modification to an existing contract. |
| `is_multiple_award` | `boolean` | Names more than one awardee. |
| `include_withdrawn` | `boolean` | Include announcements DoD later withdrew, which a list otherwise hides. |
| `ordering` | `string` | `published_date` (default `-published_date`, or `-rank` under `search`), `amount` or `rank`. |

`rank` ordering requires a non-empty `search`. Announcements with no stated amount sort last under `-amount`. The standard `page` / `limit` / `shape` / `flat` / `flatLists` / `joiner` options apply, and the list defaults to `ShapeConfig.AWARD_ANNOUNCEMENTS_MINIMAL`.

`amount` is not comparable across `value_kind`s: a ceiling is an upper bound, and a modification value is a change. Compare it only within one kind.

### `getAwardAnnouncement(uuid, options?)`

```ts
const announcement = await client.getAwardAnnouncement("00000000-0000-0000-0000-000000000001", {
  shape: "uuid,source,title,text,awardees(name,uei),organization(agency_name,office_name)",
});
```

Defaults to `ShapeConfig.AWARD_ANNOUNCEMENTS_COMPREHENSIVE`, and a withdrawn announcement stays retrievable here.

- `text` is in the detail default but not the list default, because a paragraph can pass 16,000 characters. Name it in `shape` to get it on a list.
- `awardees(...)` and `organization(...)` are the two expands. Both defaults include `awardees(*)`, and only the detail default includes `organization(*)`.
- `published_date` and `award_date` are parsed to `Date`, and `amount` and `obligated_at_award` are normalized to strings. The `AwardAnnouncement` interface in `@makegov/tango-node/models` lists every field.

Alerts: create one with `createWebhookAlert({ query_type: "award_announcement", ... })`, which delivers `alerts.award_announcement.match`.

---

## IT Dashboard

### `listItDashboard(options?)`

```ts
const investments = await client.listItDashboard({ search: "cloud", limit: 25 });
```

### `getItDashboard(uii, options?)`

```ts
const investment = await client.getItDashboard("023-000001234");
```

`listItDashboard` also accepts `previous_uii` as a typed filter, for tracing an investment across UII renumbering.

`agency` takes a Tango agency name, abbreviation, code or organization key (e.g. `EPA`) and matches the whole organization, so a department includes its sub-agencies; OR several with `|`. It is available at every plan and requires Tango API 5.3.0.

---

## Budget Accounts

OMB budget appendix accounts with lifecycle amounts (requested → enacted → apportioned → obligated → outlayed), derived ratios, and trends.

### `listBudgetAccounts(options?)`

```ts
const accounts = await client.listBudgetAccounts({
  fiscal_year: 2025,
  agency_code: "097",
  unobligated_balance__gte: 1_000_000_000,
  ordering: "-unobligated_balance",
});
```

`ListBudgetAccountsOptions` types the **full** filter surface of `/api/budget/accounts/` — every numeric lifecycle, ratio, and trend field exposes an exact / `__gte` / `__lte` triplet, and categorical filters carry `__in` / `__icontains` variants.
The range filters use the API's **dunder wire names** (double underscore, e.g. `fiscal_year__gte`) — these are passed through verbatim.
A representative sample:

| Filter family                    | Example params                                                                                                                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity / categorical           | `federal_account_symbol`, `fiscal_year`, `agency`, `agency_code__in`, `bureau_name__icontains`, `bea_category`, `account_category__in`, `subfunction_code`, `account_title__icontains` |
| Lifecycle amounts                | `requested_ba__gte`, `enacted_ba__lte`, `apportioned__gte`, `obligated_total__gte`, `outlayed_total__lte`, `unobligated_balance__gte`                                                  |
| Contract / assistance breakdowns | `contract_obligated__gte`, `assistance_outlayed__lte`, `contract_share_of_obligated_capped__gte`                                                                                       |
| Ratios                           | `obligated_to_apportioned_pct__gte`, `apportioned_to_enacted_pct_capped__lte`, `outlayed_to_obligated_pct__gte`, `unobligated_pct__gte`                                                |
| Trends                           | `enacted_ba_yoy_pct__gte`, `obligated_yoy_pct__lte`, `enacted_ba_5yr_cagr__gte`, `ba_growth_next_year_pct__gte`, `actual_vs_requested_contract__gte`                                   |

See `ListBudgetAccountsOptions` in `src/client.ts` for the complete list — every filter is a typed, autocompleted option.
Any of the numeric fields is a valid `ordering` target (`ordering: "-unobligated_balance"` ranks by largest headroom first), and `search` covers account title, agency name, and bureau name.
With no `ordering`, rows come back newest fiscal year first, then by `enacted_ba` descending, with accounts that have no `enacted_ba` last.

**Data through period.** Each row carries `data_through_period`, the File A fiscal period (1–12) the account-year's figures run through, so the latest fiscal year is partial until it reaches 12.
It is null when the row has no File A data.
`data_through_period`, `data_through_period__gte`, `data_through_period__lte` and `data_through_period__isnull` filter on it; for example, `data_through_period__isnull: false` keeps only rows with File A data.

**Account category.** Each row carries `account_category` (`"budgetary"` or `"credit_financing"` today; treat it as an open string), and `account_category` / `account_category__in` filter on it.
For example, `account_category: "budgetary"` leaves out credit financing accounts.

**Source anomalies.** Each row carries `source_anomalies`, a list typed as `BudgetSourceAnomaly[]` that is `[]` when the row is clean.
An entry records a source-data inconsistency the API found and what it did: `action: "capped"` means a served value was clamped to its bound (`reported_value` is what the source said, `served_value` is what the row carries), and `action: "flagged"` means the value is served as reported and only annotated.
`code` is an open string (`contract_exceeds_obligations`, `assistance_exceeds_obligations` and `contract_without_obligations` today), `affected_fields` names the fields the anomaly touches, and `source` points at the upstream rows behind it.
Every property on an entry is optional.
There is no filter on anomalies, so check the list client-side:

```ts
import type { BudgetAccount } from "@makegov/tango-node/models";

const res = await client.listBudgetAccounts({ fiscal_year: 2025, account_category: "budgetary" });
const capped = (res.results as BudgetAccount[]).filter((row) => row.source_anomalies?.some((a) => a.action === "capped"));
```

**Legacy aliases.** Three pre-1.2 option names are kept and remapped to the params the API actually understands: `fiscal_year_gte` → `fiscal_year__gte`, `fiscal_year_lte` → `fiscal_year__lte`, and `account_title` → `account_title__icontains`.
An explicitly passed dunder param wins over its alias.

### `getBudgetAccount(id, options?)`

```ts
const account = await client.getBudgetAccount("ACCOUNT_ID");
```

### `getBudgetAccountQuarters(id, options?)` / `getBudgetAccountRecipients(id, options?)`

Quarterly lifecycle history and top recipients for one account.

```ts
const quarters = await client.getBudgetAccountQuarters("ACCOUNT_ID", { tas: "075-0512", page: 2 });
const recipients = await client.getBudgetAccountRecipients("ACCOUNT_ID", { funding_organization_id: "ORG_UUID" });
```

Both are page-numbered (`page`, `limit`). `tas` narrows quarters to one Treasury Account Symbol; `funding_organization_id` narrows recipients to one funding office. Each returns a `BudgetAccountPage` whose `federalAccountSymbol` and `fiscalYear` name the account-year, and whose rows are `BudgetAccountQuarter` and `BudgetAccountRecipient`, amounts as decimal strings; a recipient row's `contracts` holds its largest contracts, and when that list was cut `contracts_truncated` is `true` and `piids` names every contract.

---

## DIBBS

DLA DIBBS solicitations and awards: RFQs, RFPs, and award history.

### `listDibbsRfqs(options?)` / `getDibbsRfq(uuid, options?)`

```ts
const rfqs = await client.listDibbsRfqs({
  nsn: "5310-01-234-5678",
  open: true,
  shape: ShapeConfig.DIBBS_RFQS_MINIMAL,
});
```

Typed filters: `nsn`, `part_number`, `fsc`, `solicitation`, `purchase_request`, `organization`, `status_code`, `set_aside`, `approved_source_cage_code`, `approved_part_number`, `reference_cage_code`, `prior_awardee_cage_code`, `open`, `quantity_min` / `quantity_max`, `issue_date_after` / `issue_date_before`, `return_by_date_after` / `return_by_date_before`, `search`, `ordering`.

Data parsed from the RFQ's solicitation document (Small plan and above):

| Expand | Returns | API |
| --- | --- | --- |
| `details(...)` | One object of parsed line fields (buyer, CLIN, delivery days, FOB, inspection and acceptance points, packaging, clause codes, an excerpt, and more), or null | 5.25.0 |
| `approved_sources(...)` | A list of `cage_code`, `company_name`, `part_number` | 5.25.0 |
| `reference_drawings(...)` | A list of `cage_code`, `drawing_number`, `drawing_kind` | 5.25.0 |
| `procurement_history(...)` | The NSN's prior awards: `award_date`, `cage_code`, `contract_number`, `quantity`, `unit_cost`, `surplus` | 5.25.0 |
| `text(...)` | `char_count`, `page_count`, `extraction_status`, `extracted_at`, and on `getDibbsRfq()` only, `extracted_text` | 5.26.0 |

`text(extracted_text)` is retrieve-only: the full text averages ~68K characters, so `listDibbsRfqs()` serves only the counts (`text(*)` there leaves the body out) and naming `extracted_text` in a list shape is a 400.
The four filters above match the same parsed data, take several values joined by `|`, and need the same plan: a Free key gets a 403 `tier_required`.
A Free key that names the expands is not refused; they are dropped and `meta.upgrade_hints.fields` names them.

```ts
const rfq = await client.getDibbsRfq(uuid, {
  shape: "uuid,solicitation,details(*),approved_sources(*),procurement_history(*),text(*)",
});
rfq.text?.extracted_text; // the full solicitation text
```

### `listDibbsRfps(options?)` / `getDibbsRfp(uuid, options?)`

```ts
const rfps = await client.listDibbsRfps({ open: true, limit: 25 });
```

Typed filters: `nsn`, `part_number`, `fsc`, `solicitation`, `organization`, `buyer_code`, `open`, `issued_date_after` / `issued_date_before`, `closes_date_after` / `closes_date_before`, `search`, `ordering`.

### `listDibbsAwards(options?)` / `getDibbsAward(uuid, options?)`

```ts
const awards = await client.listDibbsAwards({ awardee_cage: "1ABC2", limit: 25 });
```

Typed filters: `award_number`, `delivery_order_number`, `solicitation`, `purchase_request`, `nsn`, `part_number`, `fsc`, `awardee_cage`, `entity`, `organization`, `total_contract_price_min` / `total_contract_price_max`, `award_date_after` / `award_date_before`, `posted_date_after` / `posted_date_before`, `search`, `ordering`.

Two API behaviors worth knowing:

- `is_open` is **derived at query time** from `return_by_date` (RFQs) / `closes_date` (RFPs) — filter with the `open` option rather than shaping on `is_open`.
- DIBBS `total_contract_price` is the **order** total repeated on every line item — never sum it across rows; deduplicate on award + delivery-order number first.

---

## State & Local (SLED) — Beta

State, local and education procurement — solicitations that never appear on SAM.gov because they were never federal. Coverage is partial and grows one jurisdiction at a time.

This data does not join to the federal data: no UEI, no PIID, no agency-hierarchy key and no NAICS/PSC crosswalk. `organization(*)` here is three strings, not the federal 7-key office payload.

### `listSledOpportunities(options?)` / `getSledOpportunity(opportunityId, options?)`

```ts
const open = await client.listSledOpportunities({
  state: "TX",
  response_deadline_before: "2026-10-01",
  ordering: "response_deadline",
});
```

Typed filters: `state`, `jurisdiction`, `status`, `active`, `agency`, `solicitation_number`, `solicitation_type`, `has_documents`, `revision_kind`, `naics`, `nigp`, `unspsc`, `category`, `category_code`, `posted_after` / `posted_before`, `response_deadline_after` / `response_deadline_before`, `first_seen_after` / `first_seen_before`, `change_seen_after`, `modified_after` / `modified_before`, `platform`, `native_id`, `external_id`, `search`, `ordering`, and `verbose`. `verbose: true` returns the API's wider verbose default fields. The API reads it only when no shape is sent, so the SDK sends no default shape with it, and `verbose` together with a `shape` throws `TangoValidationError`.

**Two defaults to know before your first call:**

- **Passing neither `status` nor `active` returns open solicitations only.** Only about a fifth of the corpus is open, and a portal drops a closed solicitation rather than restating it, so the API defaults the list to `status=open`. Pass an explicit `status` to page the whole corpus; `status: "open|unknown"` also reaches the standing rosters and dateless RFIs that `unknown` covers. `getSledOpportunity()` returns a solicitation whatever its status.
- **`status` is Tango's answer, not the portal's.** It is derived from the portal's word, the deadline and the clock, and refreshed every fifteen minutes. The portal's own word is served as `source_status`, is frozen at last capture, and is not filterable — most of what it calls open already has a passed deadline.

`?search=` is ranked over title, agency, identifiers, category labels and description, widened by the solicitations whose _attachment text_ matched. A row that matched on its description carries a `snippet` with the matching passage; a title-or-agency match honestly carries none. Attachment matching contributes ids only — a caller learns _that_ a document matched, never what it said.

`category_codes` scheme tagging is mid-migration, so **`naics` matches only the small tagged share**. Use `category_code` to match a code under any scheme, including the untagged pre-migration strings.

```ts
const row = await client.getSledOpportunity(id, {
  shape: "opportunity_id,title,status,meta(*),attachments(*),revisions(*)",
});
```

`meta.attachment_count` can be **lower** than `row.attachments.length`. Some portals auto-generate a cover sheet alongside the real documents; it is listed and flagged `is_generated_summary` but excluded from the count and from `has_documents`. The count answers "does this record hold its solicitation package"; the array answers "what files exist". `size_bytes` and `char_count` only mean something as a pair.

**Reading a document body — `attachments(extracted_text)`:**

```ts
const row = await client.getSledOpportunity(id, {
  shape: "opportunity_id,attachments(name,size_bytes,extracted_text)",
});
```

Requires a **Small plan or above** and Tango API 4.25.1+. Three rules:

- **You have to name it.** `attachments(*)` does not carry the body and neither `ShapeConfig` default names it — the API only resolves it for a caller who asked, so a default would make every detail fetch pay for a document nobody wanted to read.
- **The key is absent, not null**, whenever the text is not being served to you: below Small (withheld and named in `meta.upgrade_hints`), on a contested document, or where it could not be resolved.
- **A contested document never returns text**, at any plan — its stored bytes disagree with what the record advertised.

Searching document text and reading it are separate. `search` matches inside attachment text on **every plan** and returns no fragment of it; the body is a per-record read on Small and above.

`raw(*)` needs a Small plan or above and is explicitly unstable: its shape varies by portal platform.

### `listSledOpportunityRevisions(opportunityId, options?)`

```ts
const revisions = await client.listSledOpportunityRevisions(id, { kind: "deadline_change" });
```

Typed filters: `kind`, `source_declared`, `observed_after` / `observed_before`, plus `page` and `limit`.

The route is not shaped: it takes no `shape`, `flat`, `flatLists`, or `joiner`, and passing one throws `TangoValidationError`. Returns `PaginatedResponse<SledOpportunityRevision>`; each row carries `observed_at` (parsed to a `Date`), `sequence`, `kind`, `changed_fields`, `changes`, and `source_declared`.

`observed_at` is the scrape that saw the change, not the date the agency made it. No state portal emits amendment notices, so `kind` is Tango's inference from the diff on about 95% of revisions, resolution is that state's crawl cadence, and history starts when Tango began reading the jurisdiction rather than when the solicitation was posted.

Unlike the `revisions(*)` expand, this route serves `enrichment` rows — Tango's own detail fetch filling in coverage rather than an agency amendment. Pass `kind: "enrichment"` for only those. `changes` (the per-field before and after) is present only on a Small plan and above; `changed_fields` is available at every plan.

`changes` is a `SledRevisionChanges` keyed by the fields that moved, each a `{ from, to }` pair: text fields as strings, `due_date` and `posted_date` as `Date`s, and `category_codes` as sorted code lists. A `description` over 500 characters comes as a `SledRevisionTruncatedText` (its first 500 characters and the full `length`) instead of a string, and `files` is `{ added, removed, replaced }` lists of document paths.

### `getSledCoverage()`

```ts
const coverage = await client.getSledCoverage();
for (const row of coverage.states ?? []) {
  console.log(row.state, row.total_count, row.by_status?.open, row.last_change_observed_at);
}
```

**Call this before treating a per-state count as market size.** A thin result for a state is at least as likely to be a portal Tango does not read as a quiet market, and that is the ambiguity this endpoint exists to resolve. Every state row carries all five status buckets whether or not they have rows, so a total and two buckets never invite subtraction. Takes no parameters and is neither shaped nor paginated. Returns a `SledCoverage`, with `generated_at` and each state's `last_change_observed_at` as `Date`s.

### `listSledForecasts(options?)` / `getSledForecast(forecastId, options?)`

```ts
const forecasts = await client.listSledForecasts({ state: "MD", advertisement_after: "2026-10-01" });
```

Typed filters: `state`, `agency`, `procurement_category`, `procurement_method`, `contract_number`, `incumbent_name`, `advertisement_after` / `advertisement_before`, `first_seen_after` / `first_seen_before`, `modified_after` / `modified_before`, `search`, `ordering`.

- **Forecasts carry no liveness at all** — no deadline to have passed, so no `status`, no `active`, and no open-only default. Currency is the caller's call from `estimated_advertisement_date`.
- `estimated_advertisement_date` is the **start of the published quarter**, not a posting date. `estimated_advertisement_raw` keeps the portal's own words (`"Q3 (Jan.-March 2027)"`), and a large share of rows publish no quarter at all.
- `estimated_value(min,max,raw)` is parsed from a free-text award band at serve time. **A band naming one number is a floor, so `max` is null** — never read a missing `max` as an unbounded ceiling.
- `incumbent_name` is published text, not a resolved Tango entity.

---

## Exclusions

SAM.gov exclusion records (debarments, suspensions, and other ineligibility actions).

### `listExclusions(options?)` / `getExclusion(exclusionKey, options?)`

```ts
const exclusions = await client.listExclusions({
  active: true,
  classification_type: "Firm",
  shape: ShapeConfig.EXCLUSIONS_MINIMAL,
});
```

Typed filters: `uei`, `entity_uei`, `cage_code`, `npi`, `classification_type`, `exclusion_type`, `exclusion_program`, `excluding_agency_code`, `excluding_agency_name`, `agency`, `active`, `delisted`, `activate_date_after` / `activate_date_before`, `termination_date_after` / `termination_date_before`, `update_date_after` / `update_date_before`, `search`, `ordering`.

`is_currently_excluded` is **derived at query time** — filter with `active: true` for records currently in effect rather than shaping on it.

`agency` scopes by the excluding agency: it takes a Tango agency name, abbreviation, code or organization key and matches the whole organization, so a department includes its sub-agencies (Tango API 5.3.0).
The `organization(...)` expand and `organization_id` are accepted in `shape`.

---

## SBIR / STTR

SBIR/STTR topics and DoD DSIP solicitation cycles.

### `listSbirTopics(options?)` / `getSbirTopic(topicId, options?)`

```ts
const topics = await client.listSbirTopics({
  agency: "DOD",
  year: 2026,
  shape: ShapeConfig.SBIR_TOPICS_MINIMAL,
});
```

Typed filters: `topic_number`, `solicitation_number`, `agency`, `activity`, `year`, `doc_source`, `cycle_name` (exact DSIP solicitation cycle, e.g. `DOD_SBIR_2026_P1_CBZ`; Tango API 5.3.1), `open_date_after` / `open_date_before`, `close_date_after` / `close_date_before`, `release_date_after` / `release_date_before`, `search`, `ordering`.

### `listSbirSolicitations(options?)` / `getSbirSolicitation(solicitationId, options?)`

```ts
const cycles = await client.listSbirSolicitations({ program: "SBIR", year: 2026 });
```

Typed filters: `solicitation_number`, `solicitation_status`, `program`, `activity`, `cycle_name`, `out_of_cycle`, `year`, `start_date_after` / `start_date_before`, `end_date_after` / `end_date_before`, `search`, `ordering`.

---

## LCATs

### `listLcats(options)`

Requires either `{ uei }` (entity LCATs) or `{ idvKey }` (IDV LCATs) — throws `TangoValidationError` if neither is provided.

```ts
const lcats = await client.listLcats({ uei: "ABCDEF123456" });
// or:
const lcats = await client.listLcats({ idvKey: "GS-00F-XXXX" });
```

### `listIdvLcats(key, options?)`

Labor Categories (`/api/idvs/{key}/lcats/`) attached to an IDV.

```ts
const lcats = await client.listIdvLcats("GS-00F-XXXX", { limit: 25 });
```

---

## Metrics

### `listMetrics(options)`

List metrics for a NAICS code, PSC code, or entity. `ownerType`, `ownerId`, `months`, and `periodGrouping` (`year`, `quarter`, or `month`) are all required.

```ts
const metrics = await client.listMetrics({
  ownerType: "naics",
  ownerId: "541511",
  months: 12,
  periodGrouping: "month",
  group_by: ["agency"],
  fiscal_year: true,
});
```

Every metrics method takes the same three query options (`MetricsQueryOptions`), and sends nothing else:

| Name          | Type                 | Description                                                                                            |
| ------------- | -------------------- | ------------------------------------------------------------------------------------------------------ |
| `group_by`    | `string \| string[]` | Fields to group by; an array goes out comma-separated. The API skips rolling averages when this is set. |
| `fiscal_year` | `boolean`            | `true` buckets periods by federal fiscal year rather than calendar year.                               |
| `rolling`     | `boolean`            | `true` adds rolling averages.                                                                          |

### `getNaicsMetrics(code, months, periodGrouping, options?)`

```ts
const m = await client.getNaicsMetrics("541511", 12, "month", { rolling: true });
m.naics_code?.description; // the NAICS code the rows aggregate
m.results?.[0].awards_obligated; // a decimal string
```

Every metrics method returns a `MetricsResponse`: `count`, `description`, the owner under `naics_code`, `psc_code`, or `recipient`, and `results`, one `MetricsRow` per period, latest first. A row carries `year` plus `month` or `quarter`, `awards_obligated` and `awards_count` (and `subawards_obligated` and `subawards_count` for an entity), `agency` or `department` codes with that `group_by`, and `rolling_avg` with `rolling`.

### `getPscMetrics(code, months, periodGrouping, options?)`

```ts
const m = await client.getPscMetrics("D302", 12, "month", { group_by: "agency" });
```

### `getEntityMetrics(uei, months, periodGrouping, options?)`

```ts
const m = await client.getEntityMetrics("ABCDEF123456", 12, "month", { fiscal_year: true });
```

---

## Reference Lookups

Every list and detail method here takes `shape`, `flat`, `flatLists`, and `joiner`; the lists also take `page` and `limit`.

### `listNaics(options?)` / `getNaics(code, options?)`

```ts
const naics = await client.listNaics({ search: "software" });
const code = await client.getNaics("541511");
```

### `listPsc(options?)` / `getPsc(code, options?)`

```ts
const psc = await client.listPsc({ has_awards: true });
const code = await client.getPsc("D302");
```

`has_awards: true` restricts the list to PSC codes that actually appear on awards.

### `listMasSins(options?)` / `getMasSin(sin, options?)`

```ts
const sins = await client.listMasSins();
const sin = await client.getMasSin("54151S");
```

### `listAssistanceListings(options?)` / `getAssistanceListing(number, options?)`

```ts
const listings = await client.listAssistanceListings();
const listing = await client.getAssistanceListing("10.310");
```

### `listBusinessTypes(options?)` / `getBusinessType(code, options?)`

```ts
const types = await client.listBusinessTypes();
const bt = await client.getBusinessType("A6");
```

---

## Resolve / Validate

### `resolve(input)`

Resolve a free-text name to ranked entity or organization candidates.

```ts
const result = await client.resolve({ name: "Lockheed Martin", target_type: "entity" });
// result.candidates[0].display_name, result.count
```

Required fields: `name`, `target_type` (`"entity"` | `"organization"`). Optional: `state`, `city`, `context`. The SDK posts only these five fields, since the API rejects any other body field.

Returns a `ResolveResult`: `candidates`, best first, and their `count`. Each `ResolveCandidate` has `identifier` (the entity's UEI or the organization's key) and `display_name`; `match_tier` (`"high"`, `"medium"`, or `"low"`) comes only on a Pro plan and above. The Free plan gets up to 3 candidates and Pro and above up to 5.

### `validate(input)`

Validate the format of a PIID, solicitation number, or UEI.

```ts
const result = await client.validate({ type: "uei", value: "ABCDEF123456" });
```

Required fields: `type` (`"piid"` | `"solicitation"` | `"uei"`), `value`.

Returns a `ValidateResult`: `result` is `"valid"`, `"not_valid"`, or `"low_confidence"` (plausible but no named pattern matched; solicitations only), `type` and `value` echo the input (`value` trimmed and cut to 100 characters), and `errors`, sent only for a PIID, is a list of strings, one per problem.

---

## Entity Sub-resources

`listEntityContracts()`, `listEntityIdvs()`, `listEntityOtas()`, and `listEntityOtidvs()` use **keyset pagination** (`cursor` + `limit`, never `page`), as do the two agency contract lists below.

### `listEntityContracts(uei, options?)`

```ts
const contracts = await client.listEntityContracts("ABCDEF123456", { limit: 25 });
```

### `listEntityIdvs(uei, options?)` / `listEntityOtas(uei, options?)` / `listEntityOtidvs(uei, options?)`

```ts
const idvs = await client.listEntityIdvs("ABCDEF123456");
```

### `listEntitySubawards(uei, options?)` / `listEntityLcats(uei, options?)`

```ts
const subawards = await client.listEntitySubawards("ABCDEF123456", { fiscal_year: 2025, prime_uei: "PRIMEUEI1234" });
```

`listEntitySubawards()` takes the subaward filters `award_key`, `awarding_agency`, `funding_agency`, `fiscal_year` (and `_gte` / `_lte`), `prime_uei`, `sub_uei`, `recipient`, and `ordering`, plus the shaping options.

### `getEntityBudgetFlows(uei, options?)`

```ts
const flows = await client.getEntityBudgetFlows("ABCDEF123456", { fiscal_year: 2025, page: 1, limit: 25 });
```

The federal accounts that paid this entity, with budget context, largest `contract_obligated` first. Returns an `EntityBudgetFlowsPage` of `EntityBudgetFlow` rows, whose `uei` and `fiscalYear` echo the request (`fiscalYear` is `null` without a `fiscal_year` filter), like the pages of `getBudgetAccountQuarters()` and `getBudgetAccountRecipients()`. Options: `fiscal_year`, `page`, and `limit` (default 25).

---

## Agency Sub-resources

### `listAgencyAwardingContracts(code, options?)`

```ts
const contracts = await client.listAgencyAwardingContracts("4700", { limit: 25 });
```

### `listAgencyFundingContracts(code, options?)`

```ts
const contracts = await client.listAgencyFundingContracts("4700", { limit: 25 });
```

---

## Async Iteration

Every paginated list method can be walked to the end, serially, through the generic `iterate()` helper or a named `iterate*` wrapper. Each starts at the `page` or `cursor` you pass, if any, then follows the response's `next` URL, reading `page` on page-numbered routes and `cursor` on keyset routes, keeps every other option you passed (`limit` included) on each page, and stops when `next` is null.

### `iterate(method, options?)` / `iterate(method, parentId, options?)`

```ts
for await (const contract of client.iterate("listContracts", { awarding_agency: "9700" })) {
  console.log(contract.piid);
}

// A sub-resource list takes its parent id first, as the list method does.
for await (const contract of client.iterate("listEntityContracts", "ABCDEF123456", { limit: 100 })) {
  console.log(contract.piid);
}
```

`method` is any name in `IterableListMethod` (lists called with options alone) or `IterableSubresourceMethod` (lists called with a parent id first). The options and parent id are typed as that method's own, and each yielded row is the method's model (`IteratedRow<"listContracts">` is `Contract`), so a wrong option fails to compile.

Named wrappers, called like their list methods:

- Awards: `iterateContracts`, `iterateIdvs`, `iterateIdvAwards`, `iterateIdvChildIdvs`, `iterateIdvTransactions`, `iterateIdvLcats`, `iterateContractSubawards`, `iterateContractTransactions`, `iterateOtas`, `iterateOtidvs`, `iterateOtidvAwards`, `iterateSubawards`, `iterateVehicles`, `iterateVehicleAwardees`, `iterateVehicleOrders`, `iterateGsaElibraryContracts`.
- Financial assistance: `iterateAssistanceGrants`, `iterateAssistanceLoans`, `iterateAssistanceDirectPayments`, `iterateAssistanceOther`, and for each group its `…Transactions` and `…Listings` (e.g. `iterateAssistanceGrantTransactions`, `iterateAssistanceGrantListings`).
- Entities and agencies: `iterateEntities`, `iterateEntityContracts`, `iterateEntityIdvs`, `iterateEntityOtas`, `iterateEntityOtidvs`, `iterateEntitySubawards`, `iterateEntityLcats`, `iterateEntityBudgetFlows`, `iterateAgencies`, `iterateAgencyAwardingContracts`, `iterateAgencyFundingContracts`, `iterateOrganizations`, `iterateOffices`, `iterateDepartments` (deprecated).
- Opportunities and other sources: `iterateOpportunities`, `iterateNotices`, `iterateGrants`, `iterateForecasts`, `iterateProtests`, `iterateContractAppeals`, `iterateFederalRegisterDocuments`, `iterateAwardAnnouncements`, `iterateEbuyRequests`, `iterateItDashboard`, `iterateDibbsRfqs`, `iterateDibbsRfps`, `iterateDibbsAwards`, `iterateExclusions`, `iterateSbirTopics`, `iterateSbirSolicitations`, `iterateSledOpportunities`, `iterateSledOpportunityRevisions`, `iterateSledForecasts`.
- Budget: `iterateBudgetAccounts`, `iterateBudgetAccountQuarters`, `iterateBudgetAccountRecipients`.
- Reference data: `iterateNaics`, `iteratePsc`, `iterateMasSins`, `iterateAssistanceListings`, `iterateBusinessTypes`.
- Subgrants: `iterateSubgrants`, `iterateAssistanceGrantSubgrants`, `iterateAssistanceLoanSubgrants`, `iterateAssistanceDirectPaymentSubgrants`, `iterateAssistanceOtherSubgrants`, `iterateEntitySubgrants`.
- Webhooks: `iterateWebhookEndpoints`, `iterateWebhookAlerts`.

---

## Utility

### `getVersion()`

```ts
const v = await client.getVersion();
// v.version, such as "5.20.0"; v.date, the build's HTTP date
```

### `listApiKeys()`

```ts
const keys = await client.listApiKeys();
// keys[0].name, keys[0].is_active, keys[0].created (a Date)
```

Returns an array of `ApiKeyRecord` (`name`, `key`, `created`, `is_active`): the API answers with a bare array, not a paginated page.

---

## Webhooks (v2)

Webhook APIs let **Large / Enterprise** users manage subscription filters for outbound Tango webhooks.

### `listWebhookEventTypes()`

Discover supported `event_type` values.

```ts
const info = await client.listWebhookEventTypes();
```

### Webhook endpoints

In production, MakeGov provisions the initial endpoint for you. These methods are most useful for dev/self-service.

```ts
const endpoints = await client.listWebhookEndpoints({ page: 1, limit: 25 });
const endpoint = await client.getWebhookEndpoint("ENDPOINT_UUID");
```

`createWebhookEndpoint` accepts the canonical snake_case shape (`callback_url`, `is_active`, `name`) or the legacy camelCase aliases (`callbackUrl`, `isActive`). If `name` is not provided, the SDK falls back to the URL host.

```ts
// Create (canonical snake_case)
const created = await client.createWebhookEndpoint({
  name: "Prod receiver",
  callback_url: "https://example.com/tango/webhooks",
  // is_active defaults to true on create
});

// Legacy camelCase still works:
const created2 = await client.createWebhookEndpoint({
  callbackUrl: "https://example.com/tango/webhooks",
  isActive: true,
});

// Update
await client.updateWebhookEndpoint(created.id, { is_active: false });

// Rotate the signing secret; the old one keeps signing for overlapHours (default 24, 0–168, 0 retires it at once)
const rotated = await client.rotateWebhookEndpointSecret(created.id, { overlapHours: 24 });

// Delete
await client.deleteWebhookEndpoint(created.id);
```

The endpoint's signing `secret` is returned only by `createWebhookEndpoint` and `rotateWebhookEndpointSecret` (both typed `WebhookEndpointWithSecret`); list, get, and update responses omit it and carry `previous_secret_expires_at`, when a rotated-out secret stops signing (`null` when only the current one signs). Store the secret when you get it. Both calls can fail with a 503 (`signing_secret_unavailable`) when the server can't encrypt secrets.

### `testWebhookEndpoint(endpointId)`

Send an immediate test webhook to a specific endpoint. `endpointId` is required. The SDK sends `{ endpoint: <id> }` in the request body (the canonical key; the API also accepts `endpoint_id` as a deprecated alias).

```ts
const result = await client.testWebhookEndpoint("ENDPOINT_UUID");
console.log(result.success, result.status_code);
```

### `testWebhookDelivery(options?)` _(legacy alias)_

Legacy wrapper around `testWebhookEndpoint`. `endpointId` may be omitted, in which case the API auto-resolves the user's only endpoint (404 if 0, 400 if >1). Prefer `testWebhookEndpoint` for new code.

```ts
const result = await client.testWebhookDelivery({ endpointId: "ENDPOINT_UUID" });
```

### `getWebhookSamplePayload(options?)`

Fetch Tango-shaped sample deliveries.

```ts
const sample = await client.getWebhookSamplePayload({ eventType: "alerts.contract.match" });
```

### Webhook Alerts

The Alerts API is a filter-subscription convenience layer on top of subscriptions. The SDK uses cleaner field names than the underlying API: `name` (vs `subscription_name`), `filters` (vs `filter_definition`), and singular `query_type` values.

```ts
// Create
const alert = await client.createWebhookAlert({
  name: "New IT cloud contracts", // vs subscription_name on the wire
  query_type: "contract", // SINGULAR — not "contracts"
  filters: { naics: "541511" }, // vs filter_definition on the wire
  frequency: "realtime", // realtime | daily | weekly | custom
  cron_expression: undefined, // required if frequency === "custom"
});

// List
const alerts = await client.listWebhookAlerts({ page: 1, pageSize: 25 });

// Get / Update / Delete
const got = await client.getWebhookAlert("ALERT_UUID");
await client.updateWebhookAlert("ALERT_UUID", { name: "Updated name" });
await client.deleteWebhookAlert("ALERT_UUID");
```

Notes:

- `name` and `query_type` are required on create. `query_type` is **singular** (e.g. `"contract"`, not `"contracts"`).
- Only `name`, `frequency`, `cronExpression`, and `isActive` are writable via `updateWebhookAlert` — `query_type` and `filters` are read-only after creation.

### Deliveries / redelivery

The API does not currently expose a public `/api/webhooks/deliveries/` or redelivery endpoint. Use:

- `testWebhookEndpoint(endpointId)` for connectivity checks
- `getWebhookSamplePayload()` for building handlers + alert payloads

### Receiving webhooks (signature verification)

Every delivery carries two HMAC-SHA256 signature headers:

- `X-Tango-Webhook-Signature: t=<unix seconds>,v1=<hex>[,v1=<hex>]` — verify this one. Each `v1` signs `"<t>." + raw body`; during a secret rotation there is one per active secret.
- `X-Tango-Signature: sha256=<hex>` — deprecated, signs the raw body alone, sent until Tango API v6.1.0 (January 2027).

Use the SDK's `verifyWebhookSignature` helper — **do not hand-roll HMAC**. Verify against the **raw request body bytes** (not a re-serialized parsed body). Arg order is `(body, header, secrets, options?)`.

```ts
import { verifyWebhookSignature } from "@makegov/tango-node";

app.post("/tango/webhooks", express.raw({ type: "application/json" }), (req, res) => {
  const rawBody = req.body; // Buffer
  const signatureHeader = req.headers["x-tango-webhook-signature"] as string | undefined;

  if (!verifyWebhookSignature(rawBody, signatureHeader, process.env.TANGO_WEBHOOK_SECRET!)) {
    return res.status(401).json({ error: "invalid_signature" });
  }

  const payload = JSON.parse(rawBody.toString("utf8"));
  res.json({ ok: true });
});
```

`verifyWebhookSignature` signature:

```ts
function verifyWebhookSignature(
  body: string | Buffer,
  header: string | null | undefined,
  secrets: string | readonly string[],
  options?: { toleranceSeconds?: number; now?: Date | number },
): boolean;
```

Returns `false` for a missing or malformed header, a `t` more than `toleranceSeconds` (default 300) from now, or no matching `v1`; it succeeds if any secret matches any `v1`. Constant-time comparison. `verifyWebhookSignatureOrThrow` throws a `WebhookSignatureVerificationError` with a `reason` instead. `verifySignature(body, header, secret)` still verifies the legacy header and is deprecated. See [`WEBHOOKS.md` § Signature verification](WEBHOOKS.md#signature-verification-in-your-handler) for Fastify examples and [§ Migrating from `X-Tango-Signature`](WEBHOOKS.md#migrating-from-x-tango-signature).

---

## Error Types

All thrown by async methods:

- `TangoAPIError`
- `TangoAuthError`
- `TangoNotFoundError`
- `TangoRateLimitError`
- `TangoTimeoutError`
- `TangoValidationError`
- `TangoEbuyAttachmentLinkError` (a `TangoValidationError` with a `url`)
- `ShapeError`
- `ShapeParseError`
- `ShapeValidationError`
- `TypeGenerationError`
- `ModelInstantiationError`

Every `TangoAPIError`, whatever its status, carries `detail`, `code`, and `issues`, next to `statusCode` and the raw `responseData`:

- `detail` is the API's explanation: the body's `detail`, or its `error` when it has no `detail`. Today's API sends `error` on a 400, a tier gate's 403, and a 404, and `detail` on a 429.
- `code` is the API's error code. Today only a tier gate's 403 sends one (`tier_required`); otherwise it is `null`.
- `issues` lists one `TangoErrorIssue` per rejected input. Today only a shape error sends them, as `{ path, reason }`; otherwise it is empty.

Every error body gains `code` and a full `issues` list (adding `location`, `expected`, `received`, and `suggestion`) in a future API release, so check `issues.length` before reading an entry.
`TangoRateLimitError` adds `limitType` (`"daily"`, `"burst"`, `"premium_daily"`, or `null`) and `waitInSeconds` (the full wait the API asked for, never capped). Only a `GET` is retried, and a `429` asking for more than 10 seconds is raised at once rather than slept on; see `docs/CLIENT.md`.

### Structured validation details on `TangoValidationError`

When the API rejects a request with a structured 400 payload (shape errors especially), `TangoValidationError` exposes it without any hand-parsing of `responseData`:

- `err.issues` — the API's issue entries, e.g. `[{ path: "tradeoff_process", reason: "unknown_field" }]`; an empty array when the response carried none.
- `err.availableFields` — the endpoint's valid field set when the API includes one, else `null`.

```ts
try {
  await client.listContracts({ shape: "key,tradeoff_process" });
} catch (err) {
  if (err instanceof TangoValidationError) {
    for (const issue of err.issues) console.error(issue.path, issue.reason);
    console.error("valid fields:", err.availableFields);
  }
}
```

---

## Pagination

All list endpoints return:

```ts
interface PaginatedResponse<T> {
  count: number;
  countType: "exact" | "approximate" | null;
  next: string | null;
  previous: string | null;
  pageMetadata: Record<string, unknown> | null;
  meta: Record<string, unknown> | null;
  agencyWarnings: string[];
  unresolvedAgencyTokens: Record<string, string[]>;
  resolvedAgencies: Record<string, Array<Record<string, unknown>>>;
  upstreamWarnings: string[] | null;
  cursor: string | null;
  results: T[];
}
```

You can follow `next` / `previous` manually, pass `cursor` back on keyset-paginated endpoints, or use the `iterate*` helpers.

On the lists that may report an estimated `count` (contracts, IDVs, opportunities, notices, and the four assistance award lists), `exact: true` asks for an exact count, at the cost of a slower query.

The SDK sends `limit` as you pass it, with no client-side cap: the API clamps it to the route's maximum (100 on most lists, 500 on transactions, 10,000 on the reference lists, and up to 1,000 on keyset lists for enterprise plans).

`countType` says whether `count` is `"exact"` or `"approximate"`, read from the API's `X-Results-CountType` header on every list method; it is `null` when the API does not send it.
Past 1,000 matches the contract, IDV, opportunity and notice lists may return a query-planner estimate as `count`, which can be well off; this is how to tell the two apart.
It is taken from each response itself, so concurrent calls on one client cannot see each other's value the way `client.lastResponseHeaders` can.

`upstreamWarnings` lists the parts of a combined listing the API couldn't include in this page, such as `ebuy: unavailable` or `ebuy: user token required`, read from the response's top-level `upstream_warnings`; it is `null` when the page has none.
A non-empty list means `results` is missing that source's rows, so a short page is not evidence that it has none.

### Response `meta` and agency-filter diagnostics

`meta` carries any response-level metadata the API attached to the page — currently agency-filter resolution diagnostics.
Three parsed views are always present (empty rather than throwing when `meta` is absent or malformed):

- `agencyWarnings` — human-readable notes about agency tokens that were dropped or matched loosely; a non-empty list means part of your filter did not apply, so a small or empty `results` is not evidence that no such records exist.
- `unresolvedAgencyTokens` — tokens that matched no organization, keyed by filter name; check this to fail loudly in a pipeline instead of trusting a silently-narrowed result set.
- `resolvedAgencies` — the organizations each token actually resolved to, keyed by filter name; agency resolution is fuzzy, so checking the resolved `name` is the only way to catch a token matching an agency you did not intend.

```ts
const resp = await client.listContracts({ awarding_agency: "Navvy" });
if (resp.agencyWarnings.length > 0) {
  console.warn(resp.agencyWarnings);
  console.warn("unresolved:", resp.unresolvedAgencyTokens);
  console.warn("resolved to:", resp.resolvedAgencies);
}
```

Each entry of `meta.resolved_filters[<filter name>]` that resolved also says how its token matched, in `matched_by` (Tango API 5.9.0+):

- `key` — an organization UUID.
- `code` — a 3-digit CGAC or 4-digit FPDS code.
- `name` — the organization's name, including a department's everyday name, a spelling variant or a rename.
- `alias` — an abbreviation or the organization's own alias.
- `fuzzy` — a looser text match, worth checking against the resolved `name`.

An entry that did not resolve has no `matched_by`.
`meta` is typed `Record<string, unknown>`, so narrow it before reading:

```ts
type ResolvedEntry = { token: string; matched_by?: string; resolved: { name: string } | null };
const filters = (resp.meta?.resolved_filters ?? {}) as Record<string, ResolvedEntry[]>;
for (const entry of filters.awarding_agency ?? []) {
  if (entry.matched_by === "fuzzy") {
    console.warn(`${entry.token} loosely matched ${entry.resolved?.name}`);
  }
}
```

## Typed models

Each shaped resource has a model in `@makegov/tango-node/models`, and its list, get, and iterate methods return it. A model's fields are the API's shape tree for that resource, nested expands included.

- **Every field is optional.** The shape decides which fields the API returns, so read each one as possibly absent or `null`.
- **Every method parses.** Dates come back as `Date` and decimals as strings from every method that returns a model, whether the request sent a `ShapeConfig` preset, your own `shape`, or no shape at all (`defaultShapeMode: "api_default"` or `shape: ""`); a response without a shape is parsed against the resource's whole schema. A `flat` response is rebuilt into nested objects with your `joiner` first.
- **One type per field, whatever form the API sends it in.** The API sends some fields as more than one JSON type, and the client reads each form as the field's one type: a code or identifier (NAICS and PSC codes, agency and department codes, `dod_transaction_number`) is a `string` though some arrive as integers, a count or year is a `number` though some arrive as digit strings, money and ratios are decimal strings whether sent as numbers or strings, a flag the API sends as `Y` or `N` (such as `government_furnished_property` or `consortia`) is a `boolean`, a date may arrive as `YYYY-MM-DD` or `YYYYMMDD`, an FPDS choice code on an award or vehicle model (such as `set_aside`, `idv_type`, or `research`) is a `CodeDescription` even where the API sends only the code, which lands in `code`, and an object sent as JSON text (a vehicle's `agency_details` offices) is parsed. A timestamp the API sends without a UTC offset is read as UTC, which is how the API stores it.
- **Nothing is dropped, and unknown keys are explicit.** A key the model doesn't declare, such as an aliased field (`recipient::vendor(...)`) or a field the API adds later, is kept in the object's `extra: Record<string, unknown>`; every nested object has its own. A typo such as `c.awrd_date` is a type error rather than an `unknown`.

```ts
const page = await client.listContracts({ shape: "key,award_date,obligated,recipient(display_name)" });
const c = page.results[0];
c.award_date; // Date | null | undefined
c.obligated; // string | null | undefined
c.recipient?.display_name; // string | null | undefined
c.extra; // Record<string, unknown>: keys Contract doesn't declare

const held = await client.listEntityContracts("ABCDEF123456");
held.results[0].award_date; // Date | null | undefined, as on every method
```
