// Deleting an expired job post (migration 0031) and the rescore after it, against the real database.
// Skipped without DATABASE_URL. Every row it writes is removed.
import { afterAll, describe, expect, it } from "vitest";
import { createPool, withTransaction } from "@bs/db";
import { rescoreCompany } from "../src/jobs.ts";

const DOMAIN = "delete-job-test.example";
const url = process.env.DATABASE_URL;
const pool = url ? createPool(2) : null;
const clean = () => pool?.query("delete from companies where domain = $1", [DOMAIN]);
afterAll(async () => {
  await clean();
  await pool?.end();
});

describe.skipIf(!url)("delete an expired job post", () => {
  it("operator deletes job posts only; the rescore drops the deleted post's score", async () => {
    await clean();
    const companyId = (await pool!.query<{ id: string }>("insert into companies (domain) values ($1) returning id", [DOMAIN])).rows[0]!.id;
    const add = async (sourceType: string, score: number) =>
      (
        await pool!.query<{ id: string }>(
          `insert into challenges (company_id, source_type, natural_id, evidence_confidence, buying_intent, signal_score, posted_at, evidence_snippet)
           values ($1, $2, $3, 90, 75, $4, now(), 'test') returning id`,
          [companyId, sourceType, `test:${DOMAIN}:${sourceType}`, score],
        )
      ).rows[0]!.id;
    const job = await add("job_post", 80);
    const site = await add("dom_sniff", 30);
    await rescoreCompany({ pool: pool! }, { companyId });
    const score = async () => (await pool!.query<{ priority_score: number }>("select priority_score from companies where id = $1", [companyId])).rows[0]!.priority_score;
    const before = await score();

    const asOperator = (id: string) =>
      withTransaction(pool!, async (c) => {
        await c.query("set local role authenticated");
        return (await c.query<{ company_id: string; remaining: number }>("select * from delete_job_post($1)", [id])).rows;
      });
    expect(await asOperator(site)).toEqual([]); // a website signal is not a job post: refused
    expect(await asOperator(job)).toEqual([{ company_id: companyId, remaining: 1 }]);
    expect(await asOperator(job)).toEqual([]); // already gone

    expect(await rescoreCompany({ pool: pool! }, { companyId })).toMatch(/^rescored /);
    expect(await score()).toBeLessThan(before);
  }, 60_000);
});
