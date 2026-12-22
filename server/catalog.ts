import { exercises, type Exercise } from "../shared/domain";
import type { Document, Store } from "./store";

export type Catalog = Document & { type: "catalog"; items: Exercise[] };
export async function getCatalog(store: Store): Promise<Catalog> {
  return (
    (await store.get<Catalog>("catalog")) ?? {
      _id: "catalog",
      version: 0,
      type: "catalog",
      items: structuredClone(exercises),
    }
  );
}
export async function saveCatalog(
  store: Store,
  catalog: Catalog,
  expectedVersion: number,
) {
  if (catalog.version !== expectedVersion) return false;
  const next = { ...catalog, version: expectedVersion + 1 };
  if (expectedVersion === 0 && !(await store.get("catalog")))
    return store.create(next);
  return store.replace(next, expectedVersion);
}
