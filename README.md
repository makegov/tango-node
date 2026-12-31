# Tango Node.js SDK

[![npm](https://img.shields.io/npm/v/@makegov/tango-node.svg)](https://www.npmjs.com/package/@makegov/tango-node)
[![Node.js Version](https://img.shields.io/node/v/@makegov/tango-node.svg)](https://www.npmjs.com/package/@makegov/tango-node)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A modern Node.js SDK for the [Tango API](https://tango.makegov.com), featuring dynamic response shaping, strong TypeScript types, and full coverage of the core Tango endpoints.

> This is the Node.js/TypeScript port of the official Tango Python SDK.

## Features

- **Dynamic Response Shaping** – Ask Tango for exactly the fields you want using a simple shape syntax.
- **Type-Safe by Design** – Shape strings are validated against Tango schemas, and every list and get method returns a typed model of its resource.
- **Full Tango API surface** – Awards (contracts, IDVs, OTAs, OTIDVs, subawards, vehicles, GSA eLibrary), opportunities + notices, forecasts, grants, protests, IT Dashboard, budget accounts, exclusions, SBIR/STTR, DIBBS, entities (with sub-resources), agencies/organizations/offices/departments, lookups (NAICS, PSC, MAS SINs, assistance listings, business types), metrics, resolve/validate, webhooks. See `## API Methods` below for the full list.
- **Flexible Data Access** – Plain JavaScript objects backed by runtime validation and parsing, materialized via the dynamic model pipeline.
- **Modern Node.js** – Built for Node.js 20+ with native `fetch` and ESM-first design.
- **Tested Against the Real API** – Integration tests (mirroring the Python SDK) keep behavior aligned.

## Installation

**Requirements:** Node.js 20 or higher.

```bash
npm install @makegov/tango-node
# or
yarn add @makegov/tango-node
# or
pnpm add @makegov/tango-node
```

## Quick Start

### Initialize the client

```ts
import { TangoClient } from "@makegov/tango-node";

const client = new TangoClient({
  apiKey: process.env.TANGO_API_KEY,
  // baseUrl: "https://tango.makegov.com", // default
});
```

### List agencies

```ts
const agencies = await client.listAgencies();

for (const agency of agencies.results) {
  console.log(agency.code, agency.name);
}
```

### Get a specific agency

```ts
const treasury = await client.getAgency("2000"); // Treasury
console.log(treasury.name, treasury.department?.name);
```

### Search contracts with a minimal shape

```ts
import { TangoClient, ShapeConfig } from "@makegov/tango-node";

const client = new TangoClient({ apiKey: process.env.TANGO_API_KEY });

const contracts = await client.listContracts({
  shape: ShapeConfig.CONTRACTS_MINIMAL,
  keyword: "cloud services",
  awarding_agency: "4700",
  fiscal_year: 2024,
  limit: 10,
});

// Each contract is shaped according to CONTRACTS_MINIMAL
for (const c of contracts.results) {
  console.log(c.piid, c.award_date, c.recipient.display_name);
}
```

### Get a fully-shaped entity

```ts
import { TangoClient, ShapeConfig } from "@makegov/tango-node";

const client = new TangoClient({ apiKey: process.env.TANGO_API_KEY });

const entity = await client.getEntity("ABC123DEF456", {
  shape: ShapeConfig.ENTITIES_COMPREHENSIVE,
});

console.log(entity.uei, entity.legal_business_name, entity.primary_naics);
```

## Authentication

The Node.js SDK uses the same model as the Python one: you can either pass the API key directly or read it from `TANGO_API_KEY`.

### With API key

```ts
import { TangoClient } from "@makegov/tango-node";

const client = new TangoClient({
  apiKey: "your-api-key-here",
});
```

### From environment variable (`TANGO_API_KEY`)

```ts
import { TangoClient } from "@makegov/tango-node";

const client = new TangoClient();
// If apiKey is omitted, the client will look for process.env.TANGO_API_KEY
```

## Core Concepts

### Dynamic Response Shaping

Response shaping is the core feature of Tango. Instead of always receiving huge objects with every field, you describe the fields you want with a compact shape string:

```ts
const contracts = await client.listContracts({
  shape: "key,piid,award_date,recipient(display_name),total_contract_value",
  keyword: "software",
  limit: 5,
});
```

**Shapes:**

- Reduce payload size (often massively).
- Keep responses focused on what your app actually uses.
- Drive type safety – the SDK maps the shape to a TypeScript type.

**The Node.js SDK includes:**

- A **shape parser** that validates shape strings.
- A **schema registry** that knows what fields exist on each resource.
- A **type generator** and **model factory** that convert raw API JSON into strongly-typed objects.

### Default shapes

When a call passes no `shape`, the client's `defaultShapeMode` picks what it sends:

- `"minimal"` (the default) sends the method's `ShapeConfig` preset, a short field list such as `ShapeConfig.CONTRACTS_MINIMAL` for `listContracts()`. [`docs/SHAPES.md`](docs/SHAPES.md#shapeconfig-presets) lists each method's preset.
- `"api_default"` sends no shape, so the API applies its own default fields; the client still parses the response, so dates are `Date`s and decimals strings either way.

```ts
const client = new TangoClient({ defaultShapeMode: "api_default" });
```

A call's own `shape` is always sent, whatever the mode, and `shape: ""` sends none in either mode.

### Flat vs nested responses

By default, nested fields are returned as nested objects:

```ts
// shape:
"key,piid,recipient(display_name,uei)";

//
contract.recipient.display_name;
contract.recipient.uei;
```

You can request a "flat" representation that uses dotted keys and then unflattens into nested objects on the client:

```ts
const contracts = await client.listContracts({
  shape: ShapeConfig.CONTRACTS_MINIMAL,
  flat: true,
});
```

The Node.js SDK mirrors the Python client's behavior for `shape`, `flat`, and `flat_lists`.

## API Methods

The Node.js client mirrors the Python SDK's high-level API. Selected highlights:

**Agencies / Offices / Organizations / Departments**

- `listAgencies(options)` / `getAgency(code, options)`
- `listOffices(options)` / `getOffice(code, options)`
- `listOrganizations(options)` / `getOrganization(identifier, options)`
- `listDepartments(options)` / `getDepartment(code, options)`

**Contracts / IDVs / OTAs / OTIDVs / Subawards**

- `listContracts(options)` / `getContract(key, options)` / `getContractSubawards(key, options)` / `getContractTransactions(key, options)`
- `listIdvs(options)` / `getIdv(key, options)`
- `listIdvAwards(key, options)` / `listIdvChildIdvs({key, ...options})` / `listIdvTransactions(key, options)`
- `listOtas(options)` / `getOta(key, options)` / `listOtidvs(options)` / `getOtidv(key, options)` / `listOtidvAwards(key, options)`
- `listSubawards(options)` / `getSubaward(key, options)`

**Subgrants** (subawards under grants and cooperative agreements)

- `listSubgrants(options)` / `getSubgrant(key, options)`
- `listAssistanceGrantSubgrants(key, options)` / `listAssistanceLoanSubgrants(key, options)` / `listAssistanceDirectPaymentSubgrants(key, options)` / `listAssistanceOtherSubgrants(key, options)`
- `listEntitySubgrants(uei, options)`

**Financial-Assistance Awards** (grants, loans, direct payments, other)

- `listAssistanceGrants(options)` / `getAssistanceGrant(key, options)` / `listAssistanceGrantTransactions(key, options)` / `listAssistanceGrantListings(key, options)`
- `listAssistanceLoans(options)` / `getAssistanceLoan(key, options)` / `listAssistanceLoanTransactions(key, options)` / `listAssistanceLoanListings(key, options)`
- `listAssistanceDirectPayments(options)` / `getAssistanceDirectPayment(key, options)` / `listAssistanceDirectPaymentTransactions(key, options)` / `listAssistanceDirectPaymentListings(key, options)`
- `listAssistanceOther(options)` / `getAssistanceOther(key, options)` / `listAssistanceOtherTransactions(key, options)` / `listAssistanceOtherListings(key, options)`

**Vehicles**

- `listVehicles(options)` / `getVehicle(uuid, options)` / `listVehicleAwardees(uuid, options)` / `listVehicleOrders(uuid, options)`

**Entities**

- `listEntities(options)` / `getEntity(ueiOrCage, options)`
- `listEntityContracts(uei, options)` / `listEntityIdvs(uei, options)` / `listEntityOtas(uei, options)`
- `listEntityOtidvs(uei, options)` / `listEntitySubawards(uei, options)` / `listEntityLcats(uei, options)`
- `getEntityMetrics(uei, months, periodGrouping, options)` / `getEntityBudgetFlows(uei, options)`

**Forecasts / Opportunities / Notices / Grants**

- `listForecasts(options)` / `listOpportunities(options)` / `listNotices(options)` / `listGrants(options)`
- `getForecast(id, options)` / `getOpportunity(opportunityId, options)` / `getNotice(noticeId, options)` / `getGrant(grantId, options)`
- `isEbuyOpportunity(row)` — narrows a `listOpportunities()` row from the eBuy listing to `EbuyOpportunityRecord`; the API doesn't apply `shape` to eBuy or combined-listing rows, so they come back as it sent them

**GSA eLibrary / GSA eBuy / Protests / Contract Appeals / Federal Register / Award Announcements / IT Dashboard / LCATs**

- `listGsaElibraryContracts(options)` / `getGsaElibraryContract(uuid, options)`
- `listEbuyRequests(options)` / `getEbuyRequest(rfqId, options)` / `getEbuyAttachmentUrl(rfqId, docSeqNum)` / `getEbuyAccess()`
- `listProtests(options)` / `getProtest(caseId, options)`
- `listContractAppeals(options)` / `getContractAppeal(uuid, options)`
- `listFederalRegisterDocuments(options)` / `getFederalRegisterDocument(uuid, options)`
- `listAwardAnnouncements(options)` / `getAwardAnnouncement(uuid, options)` (`makegov_generated` rows are written by MakeGov from FPDS data with a language model and are not government text)
- `listItDashboard(options)` / `getItDashboard(uii, options)`
- `listLcats(options)` / `listIdvLcats(key, options)`

**Budget Accounts**

- `listBudgetAccounts(options)` / `getBudgetAccount(id, options)`
- `getBudgetAccountQuarters(id, options)` / `getBudgetAccountRecipients(id, options)`

**Exclusions / SBIR / DIBBS**

- `listExclusions(options)` / `getExclusion(exclusionKey, options)`
- `listSbirTopics(options)` / `getSbirTopic(topicId, options)`
- `listSbirSolicitations(options)` / `getSbirSolicitation(solicitationId, options)`
- `listDibbsRfqs(options)` / `getDibbsRfq(uuid, options)`
- `listDibbsRfps(options)` / `getDibbsRfp(uuid, options)`
- `listDibbsAwards(options)` / `getDibbsAward(uuid, options)`

**Reference / Lookups**

- `listBusinessTypes(options)` / `getBusinessType(code, options)`
- `listNaics(options)` / `getNaics(code, options)` / `getNaicsMetrics(code, months, periodGrouping, options)`
- `listPsc(options)` / `getPsc(code, options)` / `getPscMetrics(code, months, periodGrouping, options)`
- `listMasSins(options)` / `getMasSin(sin, options)`
- `listAssistanceListings(options)` / `getAssistanceListing(number, options)`
- `listMetrics(options)` / `listAgencyAwardingContracts(code, options)` / `listAgencyFundingContracts(code, options)`

**Resolve / Validate**

- `resolve(input)` — resolve a free-text name to ranked entity/org candidates
- `validate(input)` — validate a PIID, solicitation number, or UEI

**Webhooks**

- `listWebhookEventTypes()`
- `listWebhookEndpoints(options)` / `getWebhookEndpoint(id)`
- `createWebhookEndpoint(...)` / `updateWebhookEndpoint(id, patch)` / `deleteWebhookEndpoint(id)`
- `rotateWebhookEndpointSecret(id, { overlapHours? })`
- Verify deliveries with `verifyWebhookSignature(rawBody, header, secret)` (`X-Tango-Webhook-Signature`); see `docs/WEBHOOKS.md`
- `testWebhookEndpoint(endpointId)` (preferred) / `testWebhookDelivery(options?)` (legacy alias)
- `getWebhookSamplePayload(options?)`
- `listWebhookAlerts(options)` / `getWebhookAlert(id)` / `createWebhookAlert(input)`
- `updateWebhookAlert(id, patch)` / `deleteWebhookAlert(id)`

**Async iteration helpers**

- `iterate(method, options)` / `iterate(method, parentId, options)` — generic async iterator over any paginated list method; a sub-resource list takes its parent id first
- An `iterate*` wrapper beside every paginated list, called like the list: `iterateContracts(options)`, `iterateEntityContracts(uei, options)`, `iterateAssistanceGrantTransactions(key, options)`, `iterateWebhookAlerts(options)`, and so on (the full list is in `docs/API_REFERENCE.md`)

**Utility**

- `getVersion()` / `listApiKeys()`

See [docs/API_REFERENCE.md](docs/API_REFERENCE.md) for full signatures and parameters.

All list methods return a paginated response:

```ts
interface PaginatedResponse<T> {
  count: number;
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

`meta` surfaces response-level metadata from the API, and the three `agency*` fields are parsed views of its agency-filter diagnostics — see [API Reference § Pagination](docs/API_REFERENCE.md#pagination) for how to use them to catch silently-narrowed agency filters.
`upstreamWarnings` lists the parts of a combined listing the API couldn't include in the page, such as `ebuy: unavailable`, and is `null` when there are none.
`cursor` is extracted from `next` on keyset-paginated endpoints so you can pass it straight back as the next request's `cursor` option.

## Error Handling

Errors are surfaced as typed exceptions, aligned with the Python SDK:

- `TangoAPIError` – Base error for unexpected issues. Every Tango error carries the API's `detail`, `code`, and structured `issues`, whatever the status.
- `TangoAuthError` – Authentication problems (e.g., invalid API key, 401).
- `TangoNotFoundError` – Resource not found (404).
- `TangoValidationError` – Invalid request parameters (400). Exposes the API's structured 400 payload via `issues` and `availableFields` (see the [API Reference](docs/API_REFERENCE.md#error-types)).
- `TangoEbuyAttachmentLinkError` – A `TangoValidationError` subclass thrown by `getEbuyAttachmentUrl()` when the attachment is an external link; its `url` is the link target.
- `TangoRateLimitError` – Rate limit exceeded (429). `limitType` names the limit and `waitInSeconds` the full wait; only a `GET` is retried, and only when the wait is 10 seconds or less.
- `TangoTimeoutError` – Request exceeded the configured `timeoutMs`.

Shape-related errors:

- `ShapeError`
- `ShapeValidationError`
- `ShapeParseError`
- `TypeGenerationError`
- `ModelInstantiationError`

Use them in your code:

```ts
import { TangoClient, TangoAPIError, TangoValidationError } from "@makegov/tango-node";

try {
  const resp = await client.listContracts({ keyword: "cloud", limit: 5 });
} catch (err) {
  if (err instanceof TangoValidationError) {
    console.error("Bad request:", err.message);
  } else if (err instanceof TangoAPIError) {
    console.error("Tango API error:", err.message);
  } else {
    console.error("Unexpected error:", err);
  }
}
```

## Project Structure

```text
tango-node/
├── src/                         # Source TypeScript
│   ├── client.ts                # TangoClient implementation
│   ├── config.ts                # Default base URL + shape presets
│   ├── errors.ts                # Error classes (API, auth, validation, etc.)
│   ├── index.ts                 # Public API exports
│   ├── types.ts                 # Shared types (options, PaginatedResponse)
│   ├── models/                  # Lightweight model interfaces (Contract, Entity, etc.)
│   ├── shapes/                  # Shape system (parser, generator, factory)
│   │   ├── explicitSchemas.ts   # Predefined schemas for resources
│   │   ├── generatedOverlay.ts  # Machine-generated schema overlay (see scripts/)
│   │   ├── factory.ts           # Instantiate typed models from data
│   │   ├── generator.ts         # Type generation from shape specs
│   │   ├── index.ts             # Shapes exports
│   │   ├── parser.ts            # Shape string parser
│   │   ├── schema.ts            # Schema registry + validation
│   │   ├── schemaTypes.ts       # Schema data structures
│   │   └── types.ts             # Shape spec types
│   ├── utils/                   # Helpers
│   │   ├── dates.ts             # Date/time parsing utilities
│   │   ├── http.ts              # HTTP client wrapper
│   │   ├── number.ts            # Numeric parsing/formatting
│   │   └── unflatten.ts         # Unflatten dotted-key responses
│   └── webhooks/                # Signing, receiver, simulator, CLI
├── contracts/                   # Vendored API contract + conformance baselines
├── scripts/                     # Conformance gates, overlay generator, live smoke scripts
├── docs/                        # Documentation
│   ├── API_REFERENCE.md
│   ├── CLIENT.md
│   ├── DEVELOPERS.md
│   ├── DYNAMIC_MODELS.md
│   ├── SHAPES.md
│   └── WEBHOOKS.md
├── tests/                       # Test suite (Vitest)
│   ├── unit/                    # Offline unit tests (fetchImpl mocks)
│   ├── integration/             # Cassette-replayed integration tests
│   ├── cassettes/               # Recorded API interactions (JSON)
│   ├── production/              # Env-gated live smoke suite (TANGO_LIVE_TESTS)
│   ├── scripts/                 # Tests for the conformance gates
│   └── webhooks/                # Receiver / simulator / CLI tests
├── dist/                        # Build output (compiled JS + d.ts) from `npm run build`
├── eslint.config.js             # ESLint flat config
├── .prettierrc                  # Prettier config
├── package.json                 # Package metadata/scripts
├── tsconfig.json                # TypeScript config
├── README.md                    # Usage docs
├── CHANGELOG.md                 # Version history
└── LICENSE                      # MIT license
```

## Development

After cloning the repo:

```bash
npm install
npm run build
npm test
```

Useful scripts:

- `npm run build` – Compile TypeScript to `dist/`.
- `npm test` – Run unit and integration tests (integration replays committed cassettes offline).
- `npm run coverage` – Get test coverage report.
- `npm run lint` – Run ESLint.
- `npm run format` – Run Prettier.
- `npm run typecheck` – TS type checking without emit.
- `npm run check-conformance` – SDK filters/shapes vs the vendored API contract.
- `npm run check-shape-coverage` – Reverse gate: every contract shape field is captured by the SDK.
- `npm run generate-shape-overlay` – Regenerate `src/shapes/generatedOverlay.ts` from the vendored contract.
- `npm run vendor-contract -- PATH` – Re-vendor `contracts/filter_shape_contract.json` from an upstream copy, keeping only what the SDK consumes.

See [docs/DEVELOPERS.md](docs/DEVELOPERS.md) for the conformance architecture and the cassette record/replay workflow.

## Requirements

- Node.js 20 or higher.
- A valid [Tango API key](https://tango.makegov.com/).

## Documentation

- [API Reference](docs/API_REFERENCE.md) - Detailed API documentation
- [Shape System Guide](docs/SHAPES.md) - Comprehensive guide to response shaping
- [Dynamic Models Guide](docs/DYNAMIC_MODELS.md) - How the dynamic shaping system works.

## License

MIT License - see [LICENSE](LICENSE) for details.

## Support

For questions, issues, or feature requests:

- **Email**: [support@makegov.com](mailto:support@makegov.com)
- **Issues**: [GitHub Issues](https://github.com/makegov/tango-node/issues)
- **Documentation**: [https://docs.makegov.com/sdks/node/](https://docs.makegov.com/sdks/node/)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Run tests (`npm run test`)
4. Add a changelog fragment, `changelog.d/<branch>.md` (see [`changelog.d/README.md`](changelog.d/README.md))
5. Commit your changes (`git commit -m 'Add amazing feature'`)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request
