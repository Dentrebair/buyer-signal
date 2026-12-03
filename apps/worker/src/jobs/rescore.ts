// ── rescore-company: after the operator deletes an expired job post (migration 0031) ──
// The score rules live in TypeScript (§7), so the web page queues this instead of scoring itself.
import { type RescoreCompany } from "@bs/core";
import { recomputeCompanyScore, withTransaction } from "@bs/db";
import { type Deps } from "./deps.ts";

export async function rescoreCompany(d: Pick<Deps, "pool">, job: RescoreCompany): Promise<string> {
  const score = await withTransaction(d.pool, (c) => recomputeCompanyScore(c, job.companyId));
  return `rescored ${job.companyId}: ${score}`;
}
