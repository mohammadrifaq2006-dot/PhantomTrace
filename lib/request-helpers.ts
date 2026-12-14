import type { NextRequest } from "next/server";

export function extractRequestContext(req: NextRequest) {
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const cfIp = req.headers.get("cf-connecting-ip");

  const rawIp =
    forwarded?.split(",")[0]?.trim() ||
    realIp?.trim() ||
    cfIp?.trim() ||
    "127.0.0.1";

  const userAgent = req.headers.get("user-agent") || "Unknown-Agent";

  const headers: Record<string, string> = {};
  const interesting = [
    "user-agent",
    "accept",
    "accept-language",
    "x-forwarded-for",
    "x-real-ip",
    "referer",
    "origin",
    "sec-ch-ua",
    "sec-ch-ua-platform",
    "x-vercel-ip-country",
    "cf-ipcountry",
  ];

  for (const key of interesting) {
    const val = req.headers.get(key);
    if (val) headers[key] = val;
  }

  return {
    sourceIp: rawIp,
    userAgent,
    headers,
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
