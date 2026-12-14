import { NextRequest, NextResponse } from "next/server";
import {
  computeMetrics,
  getEvents,
  resetTelemetryStore,
  subscribeTelemetry,
} from "@/lib/store";

export async function GET(req: NextRequest) {
  const wantsStream =
    req.nextUrl.searchParams.get("stream") === "1" ||
    req.headers.get("accept")?.includes("text/event-stream");

  if (!wantsStream) {
    const events = getEvents(100);
    const metrics = computeMetrics(events);
    return NextResponse.json(
      {
        events,
        metrics,
        aiAvailable: Boolean(
          process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
        ),
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  }

  const encoder = new TextEncoder();
  let unsubscribe: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream({
    start(controller) {
      const send = (eventName: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // Stream closed
        }
      };

      const initialEvents = getEvents(100);
      send("init", {
        events: initialEvents,
        metrics: computeMetrics(initialEvents),
        aiAvailable: Boolean(
          process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY
        ),
      });

      unsubscribe = subscribeTelemetry((event) => {
        const current = getEvents(100);
        send("attack", {
          event,
          metrics: computeMetrics(current),
        });
      });

      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
        } catch {
          // Stream closed
        }
      }, 15000);
    },
    cancel() {
      if (unsubscribe) unsubscribe();
      if (heartbeat) clearInterval(heartbeat);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (body?.action === "reset") {
    const events = resetTelemetryStore();
    return NextResponse.json({
      events,
      metrics: computeMetrics(events),
    });
  }
  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
