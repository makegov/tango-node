# Tango Node SDK – Shaping Guide

A complete translation of the Python SHAPES.md document for Node.

---

## Why Shapes?

Tango resources can have hundreds of fields. Shapes let you request:

- Only what you need
- In nested form
- With aliases
- With wildcards
- With flattening options

---

## Shape Grammar

```
shape       := field_list
field_list  := field ("," field)*
field       := field_name [alias] [nested]
field_name  := identifier | "*"
alias       := "::" identifier
nested      := "(" field_list ")"
identifier  := [a-zA-Z_][a-zA-Z0-9_]*
```

---

## Examples

### Simple

```ts
shape: "key,piid,award_date";
```

### Nested

```ts
shape: "recipient(display_name,uei)";
```

### Aliases

```ts
shape: "recipient::vendor(display_name)";
```

### Wildcard

```ts
shape: "*";
```

### Wildcard nested

```ts
shape: "recipient(*)";
```

---

## ShapeConfig Presets

The SDK ships with a `ShapeConfig` object of ready-made shape strings for common patterns. Import from the main entry point:

```ts
import { TangoClient, ShapeConfig } from "@makegov/tango-node";
```

| Constant                                            | Default for                                                                                                                                                          |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ShapeConfig.CONTRACTS_MINIMAL`                     | `listContracts()`, `getContract()`, `listIdvAwards()`, `listEntityContracts()`, `listAgencyAwardingContracts()`, `listAgencyFundingContracts()`, `listOtidvAwards()` |
| `ShapeConfig.ENTITIES_MINIMAL`                      | `listEntities()`                                                                                                                                                     |
| `ShapeConfig.ENTITIES_COMPREHENSIVE`                | `getEntity()`                                                                                                                                                        |
| `ShapeConfig.FORECASTS_MINIMAL`                     | `listForecasts()`, `getForecast()`                                                                                                                                   |
| `ShapeConfig.OPPORTUNITIES_MINIMAL`                 | `listOpportunities()`, `getOpportunity()`                                                                                                                            |
| `ShapeConfig.NOTICES_MINIMAL`                       | `listNotices()`, `getNotice()`                                                                                                                                       |
| `ShapeConfig.PROTESTS_MINIMAL`                      | `listProtests()`, `getProtest()`                                                                                                                                     |
| `ShapeConfig.GRANTS_MINIMAL`                        | `listGrants()`, `getGrant()`                                                                                                                                         |
| `ShapeConfig.IDVS_MINIMAL`                          | `listIdvs()`, `listIdvChildIdvs()`, `listEntityIdvs()`                                                                                                               |
| `ShapeConfig.IDVS_COMPREHENSIVE`                    | `getIdv()`                                                                                                                                                           |
| `ShapeConfig.VEHICLES_MINIMAL`                      | `listVehicles()`                                                                                                                                                     |
| `ShapeConfig.VEHICLES_COMPREHENSIVE`                | `getVehicle()`                                                                                                                                                       |
| `ShapeConfig.VEHICLE_AWARDEES_MINIMAL`              | `listVehicleAwardees()`                                                                                                                                              |
| `ShapeConfig.VEHICLE_ORDERS_MINIMAL`                | `listVehicleOrders()`                                                                                                                                                |
| `ShapeConfig.ORGANIZATIONS_MINIMAL`                 | `listOrganizations()`, `getOrganization()`                                                                                                                           |
| `ShapeConfig.OTAS_MINIMAL`                          | `listOtas()`, `getOta()`, `listEntityOtas()`                                                                                                                         |
| `ShapeConfig.OTIDVS_MINIMAL`                        | `listOtidvs()`, `getOtidv()`, `listEntityOtidvs()`                                                                                                                   |
| `ShapeConfig.SUBAWARDS_MINIMAL`                     | `listSubawards()`, `getSubaward()`, `getContractSubawards()`, `listEntitySubawards()`                                                                                |
| `ShapeConfig.SUBGRANTS_MINIMAL`                     | `listSubgrants()`, `getSubgrant()`, and the per-award and per-entity subgrant lists                                                                                  |
| `ShapeConfig.GSA_ELIBRARY_CONTRACTS_MINIMAL`        | `listGsaElibraryContracts()`, `getGsaElibraryContract()`                                                                                                             |
| `ShapeConfig.ITDASHBOARD_INVESTMENTS_MINIMAL`       | `listItDashboard()`                                                                                                                                                  |
| `ShapeConfig.ITDASHBOARD_INVESTMENTS_COMPREHENSIVE` | `getItDashboard()`                                                                                                                                                   |
| `ShapeConfig.BUDGET_ACCOUNTS_MINIMAL`               | `listBudgetAccounts()`, `getBudgetAccount()`                                                                                                                         |
| `ShapeConfig.CONTRACT_APPEALS_MINIMAL`              | `listContractAppeals()`                                                                                                                                              |
| `ShapeConfig.CONTRACT_APPEALS_COMPREHENSIVE`        | `getContractAppeal()`                                                                                                                                                |
| `ShapeConfig.EBUY_REQUESTS_MINIMAL`                 | `listEbuyRequests()`                                                                                                                                                 |
| `ShapeConfig.EBUY_REQUESTS_COMPREHENSIVE`           | `getEbuyRequest()`                                                                                                                                                   |
| `ShapeConfig.DIBBS_RFQS_MINIMAL`                    | `listDibbsRfqs()`, `getDibbsRfq()`                                                                                                                                   |
| `ShapeConfig.DIBBS_RFPS_MINIMAL`                    | `listDibbsRfps()`, `getDibbsRfp()`                                                                                                                                   |
| `ShapeConfig.DIBBS_AWARDS_MINIMAL`                  | `listDibbsAwards()`, `getDibbsAward()`                                                                                                                               |
| `ShapeConfig.EXCLUSIONS_MINIMAL`                    | `listExclusions()`, `getExclusion()`                                                                                                                                 |
| `ShapeConfig.SBIR_TOPICS_MINIMAL`                   | `listSbirTopics()`, `getSbirTopic()`                                                                                                                                 |
| `ShapeConfig.SBIR_SOLICITATIONS_MINIMAL`            | `listSbirSolicitations()`, `getSbirSolicitation()`                                                                                                                   |
| `ShapeConfig.SLED_OPPORTUNITIES_MINIMAL`            | `listSledOpportunities()`                                                                                                                                            |
| `ShapeConfig.SLED_OPPORTUNITIES_COMPREHENSIVE`      | `getSledOpportunity()`                                                                                                                                               |
| `ShapeConfig.SLED_FORECASTS_MINIMAL`                | `listSledForecasts()`                                                                                                                                                |
| `ShapeConfig.SLED_FORECASTS_COMPREHENSIVE`          | `getSledForecast()`                                                                                                                                                  |
| `ShapeConfig.FEDERAL_REGISTER_MINIMAL`              | `listFederalRegisterDocuments()`                                                                                                                                     |
| `ShapeConfig.FEDERAL_REGISTER_COMPREHENSIVE`        | `getFederalRegisterDocument()`                                                                                                                                       |
| `ShapeConfig.ASSISTANCE_AWARDS_MINIMAL`             | `listAssistanceGrants()` / `getAssistanceGrant()` and the loans, direct-payments and other-assistance equivalents                                                    |
| `ShapeConfig.AWARD_ANNOUNCEMENTS_MINIMAL`           | `listAwardAnnouncements()`                                                                                                                                           |
| `ShapeConfig.AWARD_ANNOUNCEMENTS_COMPREHENSIVE`     | `getAwardAnnouncement()`                                                                                                                                             |

Routes missing from the table (the lookups, LCATs, and transactions) send no shape by default. `SLED_REVISIONS_MINIMAL` is deprecated: the revisions route is unshaped.

These are plain strings — you can use them directly or as a starting point:

```ts
const contracts = await client.listContracts({
  shape: ShapeConfig.CONTRACTS_MINIMAL,
  limit: 10,
});
```

---

## Default shapes

When a call passes no `shape`, the client's `defaultShapeMode` decides what goes out:

| Mode                  | Sends                                                                                              |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `"minimal"` (default) | The method's constant from [ShapeConfig Presets](#shapeconfig-presets)                             |
| `"api_default"`       | No shape, so the API applies its own default fields and the response comes back as the API sent it |

`"minimal"` is the default: each method's preset is the SDK's own short field list, so a call without a `shape` stays small. To get the API's defaults instead, set the mode when you build the client:

```ts
import { TangoClient, type DefaultShapeMode } from "@makegov/tango-node";

const mode: DefaultShapeMode = "api_default";
const client = new TangoClient({ defaultShapeMode: mode });
```

A call can override the mode either way:

- `shape: "key,piid"` is sent as given, in either mode.
- `shape: ""` sends no shape, in either mode, so the API applies its own default.

---

## Flat Responses

```ts
shape: ShapeConfig.CONTRACTS_MINIMAL,
flat: true
```

When `flat: true` is passed, the Tango API returns dotted key names instead of nested objects. On methods that materialize rows against the shape (contracts, IDVs, entities, opportunities, notices, grants, forecasts, vehicles, and the other schema-backed resources), the SDK unflattens them back into nested objects on the client side:

```ts
// API returns:       { "recipient.display_name": "Acme" }
// SDK unflattens to: { recipient: { display_name: "Acme" } }
```

You can override the separator character (default `"."`) with the `joiner` option. `joiner` is sent only alongside `flat`, and the SDK rebuilds nested objects with the same separator. Methods that return rows raw (OTAs, OT IDVs, subawards, organizations, budget accounts, and the lookups) leave flat keys as the API sent them.

---

## Validation

ShapeParser enforces syntax.

TypeGenerator enforces semantic model rules (existence of fields, nested models).

---

## Performance Tips

- Use minimal shapes in production.
- Avoid full-wildcard unless you need all fields.
- Prefer shallow nested shapes for large nested structures.
