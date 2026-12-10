export type TenantContext = {
  tenantId: string;
  salesUnitId: string;
};

type TenantLookup = {
  salesUnit: {
    findFirst(args: {
      where: {
        slug: string;
        active: true;
        tenant: { slug: string; active: true };
      };
      select: { id: true; tenantId: true };
    }): PromiseLike<{ id: string; tenantId: string } | null>;
  };
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function tenantPath(pathname: string): { tenantSlug: string; salesUnitSlug: string } | null {
  const segments = pathname.split("/");
  if (segments[0] !== "" || segments[1] !== "t") return null;
  const tenantSlug = segments[2];
  const salesUnitSlug = segments[3];
  if (!tenantSlug || !salesUnitSlug ||
      tenantSlug.length > 63 || salesUnitSlug.length > 63 ||
      !SLUG.test(tenantSlug) || !SLUG.test(salesUnitSlug)) return null;
  return { tenantSlug, salesUnitSlug };
}

export async function resolveTenantContext(
  db: TenantLookup,
  pathname: string,
): Promise<TenantContext | null> {
  const path = tenantPath(pathname);
  if (!path) return null;

  const unit = await db.salesUnit.findFirst({
    where: {
      slug: path.salesUnitSlug,
      active: true,
      tenant: { slug: path.tenantSlug, active: true },
    },
    select: { id: true, tenantId: true },
  });

  return unit ? { tenantId: unit.tenantId, salesUnitId: unit.id } : null;
}
