import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const checkedAt = new Date().toISOString();

  try {
    await db.execute(sql`SELECT 1`);
    return NextResponse.json({ status: "healthy", database: "connected", checkedAt });
  } catch (err) {
    console.error("[health] database check failed", err);
    return NextResponse.json(
      { status: "unhealthy", database: "unreachable", checkedAt },
      { status: 503 }
    );
  }
}
