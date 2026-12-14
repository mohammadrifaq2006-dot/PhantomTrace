import { NextRequest } from "next/server";
import { profileAttack } from "@/lib/profiler";
import { extractRequestContext } from "@/lib/request-helpers";
import { addEvent } from "@/lib/store";

const CANARY_ENV_BODY = `# NexusCorp Core Infrastructure - Production Environment
# Last synced by deploy-bot@nexuscorp.internal
NODE_ENV=production
APP_PORT=8080
INTERNAL_ADMIN_DOMAIN=intranet.nexuscorp.internal

# Cloud & Object Storage (Canary Trap Credentials)
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7CANARY01
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYCANARYKEY99
S3_BACKUP_BUCKET=nexus-prod-vault-snapshots

# Primary Database & Cache
DB_HOST=10.240.12.88
DB_PORT=5432
DB_NAME=nexus_core_directory
DB_USER=nx_admin_svc
DB_PASS=N3xus!Canary#Sh4rd88

REDIS_URL=redis://:nxCanaryRedis91@10.240.14.11:6379/0
JWT_SECRET=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9_CANARY_TRAP_SECRET
DEBUG_API_TOKEN=nx_dbg_canary_449102_prod
`;

export async function GET(req: NextRequest) {
  const { sourceIp, userAgent, headers } = extractRequestContext(req);
  const queryString = req.nextUrl.searchParams.toString();

  const event = profileAttack({
    sourceIp,
    userAgent,
    trapTarget: "/api/trap/env",
    method: "GET",
    payload: {
      query: queryString ? `GET /api/trap/env?${queryString}` : "GET /api/trap/env",
      rawSummary:
        "Canary .env secret exposure endpoint accessed (T1552 Unsecured Credentials)",
    },
    behavior: {
      wpm: 0,
      avgKeystrokeDelayMs: 0,
      keystrokeCount: 0,
      pasteDetected: false,
      webdriverDetected: false,
      dwellTimeMs: 28,
    },
    headers,
    tarpitDelayMs: 110,
  });

  addEvent(event);

  return new Response(CANARY_ENV_BODY, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Served-By": "nginx/1.24.0 (Nexus-Edge)",
    },
  });
}
