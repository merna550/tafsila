# Plan · #417 Orders API

Table `orders` (migration `20261212120000_orders.sql`, RLS owner-only), port `OrderRepository`, memory and Drizzle adapters, use cases in `services/orders.ts`, routes `/orders` (create, list, get, patch, stage, delete). Decisions: [ADR-417](../decisions/417-orders-model.md). Errors `ORDER_PAID_TOO_HIGH`, `CLIENT_HAS_ORDERS`. Seed: six orders for the pro user, one per stage. Screens follow in #418.

Tests: route tests with the memory app (permissions, validation, stages, payments, client delete). The Drizzle adapter and the migration run in CI `db-reset`.
