import { NextRequest, NextResponse } from "next/server";
import { enrichEventWithAI } from "@/lib/ai-enrichment";
import { getEventById, updateEvent } from "@/lib/store";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const existing = getEventById(id);

  if (!existing) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const result = await enrichEventWithAI(existing);
  const updated = updateEvent(id, {
    aiSummary: result.summary,
    aiEnriched: result.enriched,
  });

  return NextResponse.json({
    ok: true,
    enriched: result.enriched,
    provider: result.provider || "deterministic-fast-identify",
    event: updated ?? existing,
  });
}
