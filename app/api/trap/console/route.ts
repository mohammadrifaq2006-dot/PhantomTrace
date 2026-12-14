import { NextRequest, NextResponse } from "next/server";
import { profileAttack } from "@/lib/profiler";
import { extractRequestContext, sleep } from "@/lib/request-helpers";
import { addEvent } from "@/lib/store";
import type { BehavioralMetrics } from "@/lib/types";

function generateDecoyShellOutput(command: string): string {
  const cmd = command.trim();
  const lower = cmd.toLowerCase();

  if (!cmd) return "";
  if (lower === "help" || lower === "?") {
    return [
      "NexusCorp Maintenance Shell v4.2 (restricted-operator)",
      "Available diagnostics: status, whoami, id, uname -a, ls, pwd, ps, env, cat <file>",
    ].join("\n");
  }
  if (lower === "whoami") return "svc_nexus_ops";
  if (lower === "id") {
    return "uid=1004(svc_nexus_ops) gid=1004(ops) groups=1004(ops),27(sudo-audit)";
  }
  if (lower === "pwd") return "/srv/nexus/gateway-node-04";
  if (lower.startsWith("uname")) {
    return "Linux nexus-node-04 6.1.0-21-cloud-amd64 #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux";
  }
  if (lower === "ls" || lower === "ls -la" || lower === "ls -al") {
    return [
      "total 48",
      "drwxr-xr-x  5 svc_nexus_ops ops  4096 Dec 14 02:11 .",
      "drwxr-xr-x  3 root          root 4096 Nov 02 18:40 ..",
      "-rw-------  1 svc_nexus_ops ops   612 Dec 10 09:22 .env",
      "-rwxr-x---  1 svc_nexus_ops ops  2184 Dec 12 14:05 shard-sync.sh",
      "drwxr-x---  2 svc_nexus_ops ops  4096 Dec 14 00:00 logs",
      "-rw-r--r--  1 svc_nexus_ops ops  1040 Dec 01 11:19 nodes.conf",
    ].join("\n");
  }
  if (lower.includes("cat .env") || lower === "env" || lower === "printenv") {
    return [
      "NODE_ENV=production",
      "AWS_ACCESS_KEY_ID=AKIAIOSFODNN7CANARY01",
      "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYCANARYKEY99",
      "DB_HOST=10.240.12.88",
      "DB_PASS=N3xus!Canary#Sh4rd88",
      "DEBUG_API_TOKEN=nx_dbg_canary_449102_prod",
    ].join("\n");
  }
  if (lower.includes("/etc/passwd")) {
    return [
      "root:x:0:0:root:/root:/bin/bash",
      "daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin",
      "svc_nexus_ops:x:1004:1004:Nexus Ops:/srv/nexus:/bin/bash",
      "postgres:x:114:120:PostgreSQL administrator,,,:/var/lib/postgresql:/bin/bash",
    ].join("\n");
  }
  if (lower.includes("169.254.169.254")) {
    return "curl: (28) Connection timed out after 1001 ms — IMDSv2 hop-limit enforced on subnet 10.240.0.0/16";
  }
  if (lower.startsWith("sudo")) {
    return "[sudo] password for svc_nexus_ops: \nsvc_nexus_ops is not in the sudoers file. Incident logged to auditd.";
  }
  if (lower.startsWith("curl") || lower.startsWith("wget")) {
    return "Outbound egress proxy blocked external resolution — ERR_EGRESS_POLICY_DENIED (ref: NX-FW-992)";
  }
  if (lower === "ps" || lower === "ps aux") {
    return [
      "USER         PID %CPU %MEM COMMAND",
      "root           1  0.0  0.1 /sbin/init",
      "svc_nexus+  1402  0.4  2.1 node /srv/nexus/gateway/server.js",
      "postgres    1889  0.8  4.6 /usr/lib/postgresql/15/bin/postgres",
    ].join("\n");
  }

  return `nx-sh: ${cmd.split(/\s+/)[0]}: command completed with exit code 0 (replica sandbox mode)`;
}

export async function POST(req: NextRequest) {
  const { sourceIp, userAgent, headers } = extractRequestContext(req);
  const body = await req.json().catch(() => ({}));

  const command = typeof body.command === "string" ? body.command : "";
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
  };

  const tarpitDelayMs = 520;
  const event = profileAttack({
    sourceIp,
    userAgent,
    trapTarget: "/console",
    method: "POST",
    payload: {
      command,
      rawSummary: `cmd=${command}`,
    },
    behavior,
    headers,
    tarpitDelayMs,
  });

  addEvent(event);
  await sleep(tarpitDelayMs);

  return NextResponse.json({
    ok: true,
    output: generateDecoyShellOutput(command),
    cwd: "/srv/nexus/gateway-node-04",
  });
}
