# Tango Node SDK – Dynamic Models Guide

This document explains how the **Node.js dynamic shaping system** works.
It is a full translation of the Python `DEVELOPERS.md` shaping guide.

---

## Overview

Tango’s dynamic modeling allows you to:

- Request _exactly the fields you want_
- Validate the shape string against Tango’s schemas
- Generate a typed model descriptor at runtime
- Materialize shaped objects using correct:
  - date parsing
  - datetime parsing
  - decimal handling
  - list vs scalar logic
  - nested structure

---

## Components

### ShapeParser

Parses shape strings into a `ShapeSpec`.

```ts
import { ShapeParser } from "@makegov/tango-node/shapes";

const parser = new ShapeParser();
const spec = parser.parse("key,piid,recipient(display_name)");
```

### SchemaRegistry

Holds the field schemas for all models.

```ts
import { SchemaRegistry } from "@makegov/tango-node/shapes";

const registry = new SchemaRegistry();
registry.getField("Contract", "award_date");
```

### TypeGenerator

Builds a `GeneratedModel` descriptor from `(baseModel, shapeSpec)`.

```ts
import { TypeGenerator } from "@makegov/tango-node/shapes";

const gen = new TypeGenerator();
const model = gen.generateModelDescriptor("Contract", spec);
```

### ModelFactory

Takes a shape and raw API JSON and produces parsed objects; with no shape (`null`), it parses the object against the model's whole schema. The client runs every model-returning response through it, after rebuilding a `flat` response with the caller's `joiner`.

```ts
import { TangoClient } from "@makegov/tango-node";

const client = new TangoClient({ apiKey: process.env.TANGO_API_KEY });
const contracts = await client.listContracts({
  shape: "key,award_date,recipient(display_name)",
});

// contracts.results are materialized via ModelFactory:
// - date/datetime parsed to Date
// - decimals normalized to string
// - nested structures enforced
```

---

## Example: Full Shaping Pipeline (manual)

```ts
const parser = new ShapeParser();
const spec = parser.parse("key,award_date,recipient(display_name)");

const gen = new TypeGenerator();
const descriptor = gen.generateModelDescriptor("Contract", spec);

const factory = new ModelFactory();
const shaped = factory.createOne("Contract", spec, {
  key: "C-1",
  award_date: "2024-01-15",
  recipient: { display_name: "Acme" },
});
```

`shaped` becomes:

```ts
{
  key: "C-1",
  award_date: Date("2024-01-15"),
  recipient: { display_name: "Acme" }
}
```

---

## Type Safety

The client validates a shape against the schema registry before sending it, and parses every response that returns a model through ModelFactory, so dates and decimals arrive the way the model types them whether or not a shape was sent. TypeScript interfaces are not generated per shape; each list and get method returns its resource's model from `@makegov/tango-node/models`, with every field optional, and a key the shape didn't name is kept rather than dropped.

---

## Caching

TypeGenerator caches descriptors with FIFO eviction.

ShapeParser also caches parse results.

---

## Nested Models

If a field is nested in the schema (e.g. `"recipient"` → `RecipientProfile`),
the generator recursively builds the nested descriptor.

---
