import { sql } from "drizzle-orm";
import { bd } from "@/db";

/** Pour Docker et la surveillance : la boutique répond et sa base aussi. */
export function GET() {
  bd().get(sql`select 1`);
  return new Response("ok", { headers: { "Cache-Control": "no-store" } });
}
