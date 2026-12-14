import { NextRequest, NextResponse } from "next/server";
import { profileAttack } from "./profiler";
import { extractRequestContext } from "./request-helpers";
import { addEvent } from "./store";
import type { TrapTarget } from "./types";

export function handleDebugTrap(req: NextRequest, target: TrapTarget) {
  const { sourceIp, userAgent, headers } = extractRequestContext(req);
  const queryString = req.nextUrl.searchParams.toString();
  const fullQuery = queryString ? `GET ${target}?${queryString}` : `GET ${target}`;

  const event = profileAttack({
    sourceIp,
    userAgent,
    trapTarget: target,
    method: "GET",
    payload: {
      query: fullQuery,
      rawSummary: queryString
        ? `Debug endpoint probe with params: ?${queryString}`
        : `Reconnaissance probe against internal ${target} diagnostics`,
    },
    behavior: {
      wpm: 0,
      avgKeystrokeDelayMs: 0,
      keystrokeCount: 0,
      pasteDetected: false,
      webdriverDetected: false,
      dwellTimeMs: 35,
    },
    headers,
    tarpitDelayMs: 140,
  });

  addEvent(event);

  return NextResponse.json(
    {
      service: "nexus-core-auth-gateway",
      version: "4.2.1-internal",
      node: "prod-us-east-shard-04",
      status: "DEGRADED_REPLICA_SYNC",
      uptimeSeconds: 1849203,
      debug: {
        jwtIssuer: "https://sso.nexuscorp.internal",
        jwtSigningKeyHint: "nx_hmac_canary_512_9f82a0",
        databasePrimary: "postgres://nx_svc_ro:CanaryPass#2026@10.240.12.88:5432/nexus_prod",
        redisCluster: ["10.240.14.11:6379", "10.240.14.12:6379"],
        featureFlags: {
          legacyXmlRpc: true,
          allowDebugTokenHeader: true,
          imdsFallback: "http://169.254.169.254/latest/meta-data/",
        },
      },
    },
    {
      status: 200,
      headers: {
        "X-Nexus-Shard": "us-east-04",
        "Cache-Control": "no-store",
      },
    }
  );
}
