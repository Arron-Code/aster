import assert from "node:assert/strict";
import test from "node:test";
import { resolveTenantContext, tenantPath } from "../lib/tenant-context.ts";

test("requires a valid tenant and sales unit in the path", () => {
  assert.deepEqual(tenantPath("/t/osteria/berlin/api/menu"), {
    tenantSlug: "osteria",
    salesUnitSlug: "berlin",
  });
  for (const path of [
    "/api/menu",
    "/t/osteria",
    "/t/osteria//api/menu",
    "/t/osteria/%2e%2e/api/menu",
    "/t/OSTERIA/berlin",
    `/t/${"a".repeat(64)}/berlin`,
  ]) {
    assert.equal(tenantPath(path), null);
  }
});

test("resolves only active units belonging to an active tenant", async () => {
  const units = [
    { id: "unit-a", slug: "city", active: true, tenant: { id: "a", slug: "a", active: true } },
    { id: "unit-b", slug: "city", active: true, tenant: { id: "b", slug: "b", active: true } },
    { id: "unit-c", slug: "closed", active: false, tenant: { id: "a", slug: "a", active: true } },
    { id: "unit-d", slug: "city", active: true, tenant: { id: "d", slug: "d", active: false } },
  ];
  const db = {
    salesUnit: {
      async findFirst({ where }) {
        const unit = units.find((item) =>
          item.slug === where.slug &&
          item.active === where.active &&
          item.tenant.slug === where.tenant.slug &&
          item.tenant.active === where.tenant.active
        );
        return unit ? { id: unit.id, tenantId: unit.tenant.id } : null;
      },
    },
  };
  assert.deepEqual(await resolveTenantContext(db, "/t/a/city/api/menu"), {
    tenantId: "a",
    salesUnitId: "unit-a",
  });
  assert.deepEqual(await resolveTenantContext(db, "/t/b/city/api/menu"), {
    tenantId: "b",
    salesUnitId: "unit-b",
  });
  assert.equal(await resolveTenantContext(db, "/t/a/closed/api/menu"), null);
  assert.equal(await resolveTenantContext(db, "/t/d/city/api/menu"), null);
  assert.equal(await resolveTenantContext(db, "/t/a/unknown/api/menu"), null);
});

test("does not suppress database errors", async () => {
  const db = { salesUnit: { findFirst: async () => { throw new Error("database unavailable"); } } };
  await assert.rejects(resolveTenantContext(db, "/t/a/city/api/menu"), /database unavailable/);
});
