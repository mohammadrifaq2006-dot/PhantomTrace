import { NextRequest, NextResponse } from "next/server";
import { profileAttack } from "@/lib/profiler";
import { extractRequestContext, sleep } from "@/lib/request-helpers";
import { addEvent } from "@/lib/store";
import type { BehavioralMetrics } from "@/lib/types";

const TARPIT_RESPONSES = [
  {
    code: "ERR_DB_SHARD_04",
    message:
      "ERR_DB_SHARD_04: Authentication timeout — retrying secondary node (us-east-shard-02)...",
  },
  {
    code: "ERR_LDAP_SYNC_504",
    message:
      "ERR_LDAP_SYNC_504: Primary Kerberos relay busy — escalating session validation to replica...",
  },
  {
    code: "ERR_AUTH_REPLICA_LAG",
    message:
      "ERR_AUTH_REPLICA_LAG: Directory lock on uid verification — please re-submit credentials.",
  },
];

export async function POST(req: NextRequest) {
  const { sourceIp, userAgent, headers } = extractRequestContext(req);
  const body = await req.json().catch(() => ({}));

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";
  const apiToken = typeof body.apiToken === "string" ? body.apiToken : "";
  const attemptNumber =
    typeof body.attemptNumber === "number" ? body.attemptNumber : 1;

  const rawBehavior = body.behavior || {};
  const behavior: BehavioralMetrics = {
    wpm: Number(rawBehavior.wpm) || 0,
    avgKeystrokeDelayMs: Number(rawBehavior.avgKeystrokeDelayMs) || 0,
    keystrokeCount: Number(rawBehavior.keystrokeCount) || 0,
    pasteDetected: Boolean(rawBehavior.pasteDetected),
    webdriverDetected: Boolean(rawBehavior.webdriverDetected),
    dwellTimeMs: Number(rawBehavior.dwellTimeMs) || 0,
    screenResolution:
      typeof rawBehavior.screenResolution === "string"
        ? rawBehavior.screenResolution
        : undefined,
    timezone:
      typeof rawBehavior.timezone === "string"
        ? rawBehavior.timezone
        : undefined,
    language:
      typeof rawBehavior.language === "string"
        ? rawBehavior.language
        : undefined,
  };

  const tarpitDelayMs = 1200;

  const rawParts = [`user=${username || "<empty>"}`];
  if (password) rawParts.push(`pass=${password}`);
  if (apiToken) rawParts.push(`token=${apiToken}`);

  const event = profileAttack({
    sourceIp,
    userAgent,
    trapTarget: "/admin",
    method: "POST",
    payload: {
      username,
      password,
      apiToken: apiToken || undefined,
      rawSummary: rawParts.join(" | "),
    },
    behavior,
    headers,
    tarpitDelayMs,
  });

  // Push to real-time store immediately so the SOC dashboard lights up before tarpit finishes
  addEvent(event);

  // Deceptive tarpit delay keeps the attacker engaged
  await sleep(tarpitDelayMs);

  const chosen =
    TARPIT_RESPONSES[(attemptNumber - 1) % TARPIT_RESPONSES.length];

  return NextResponse.json(
    {
      ok: false,
      error: chosen.message,
      code: chosen.code,
      node: "nexus-auth-shard-04.internal",
      retrySuggested: true,
    },
    { status: 401 }
  );
}
