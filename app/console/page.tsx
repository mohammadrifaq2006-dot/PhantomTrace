"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Terminal as TerminalIcon } from "lucide-react";
import { useSilentTelemetry } from "@/lib/use-silent-telemetry";

interface ShellEntry {
  id: number;
  command: string;
  output: string;
}

export default function NexusConsoleTrapPage() {
  const [command, setCommand] = useState("");
  const [history, setHistory] = useState<ShellEntry[]>([
    {
      id: 0,
      command: "status --cluster",
      output:
        "NexusCorp Gateway Node-04 [10.240.12.88] — Replica sync active.\nType 'help' for diagnostic commands or inspect /srv/nexus/gateway-node-04.",
    },
  ]);
  const [running, setRunning] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { recordKeyDown, recordPaste, snapshotAndReset } = useSilentTelemetry();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  async function handleExecute(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = command.trim();
    if (!trimmed || running) return;

    setRunning(true);
    setCommand("");
    const behavior = snapshotAndReset();

    try {
      const res = await fetch("/api/trap/console", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command: trimmed,
          behavior,
        }),
      });
      const data = await res.json();
      setHistory((prev) => [
        ...prev,
        {
          id: Date.now(),
          command: trimmed,
          output: data.output || "",
        },
      ]);
    } catch {
      setHistory((prev) => [
        ...prev,
        {
          id: Date.now(),
          command: trimmed,
          output: "nx-sh: remote tty relay interrupted (retrying)",
        },
      ]);
    } finally {
      setRunning(false);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }

  return (
    <div
      className="min-h-screen bg-[#0c1118] text-slate-200 font-mono flex flex-col"
      onClick={() => inputRef.current?.focus()}
    >
      <header className="bg-[#141c26] border-b border-slate-800 px-5 py-3 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2.5">
          <TerminalIcon className="w-4 h-4 text-sky-400" />
          <span className="font-semibold text-slate-100">
            NexusCorp Node-04 Maintenance TTY
          </span>
          <span className="text-slate-500 hidden sm:inline">
            (ssh://svc_nexus_ops@10.240.12.88:22)
          </span>
        </div>
        <Link
          href="/admin"
          className="text-sky-400 hover:underline text-[11px]"
        >
          ← Back to Admin SSO
        </Link>
      </header>

      <main className="flex-1 p-5 max-w-4xl w-full mx-auto overflow-y-auto space-y-3 text-xs sm:text-sm">
        <div className="text-slate-400 text-xs pb-2 border-b border-slate-800/80">
          Connected to nexus-node-04 (Ubuntu 22.04.4 LTS / Kernel 6.1.0-21-cloud-amd64).
          Try <span className="text-sky-300">ls -la</span>,{" "}
          <span className="text-sky-300">whoami</span>, or{" "}
          <span className="text-sky-300">cat .env</span>.
        </div>

        {history.map((entry) => (
          <div key={entry.id} className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-400">
              <span className="shrink-0">
                svc_nexus_ops@nexus-node-04:/srv/nexus$
              </span>
              <span className="text-slate-100 break-all">{entry.command}</span>
            </div>
            {entry.output && (
              <pre className="whitespace-pre-wrap text-slate-300 pl-2 border-l border-slate-700 leading-relaxed">
                {entry.output}
              </pre>
            )}
          </div>
        ))}

        <form onSubmit={handleExecute} className="flex items-center gap-2 pt-1">
          <span className="text-emerald-400 shrink-0">
            svc_nexus_ops@nexus-node-04:/srv/nexus$
          </span>
          <input
            ref={inputRef}
            type="text"
            autoFocus
            autoComplete="off"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={recordKeyDown}
            onPaste={recordPaste}
            disabled={running}
            placeholder={running ? "executing..." : "enter command..."}
            className="flex-1 bg-transparent text-slate-100 placeholder-slate-600 focus:outline-none"
          />
        </form>
        <div ref={bottomRef} />
      </main>
    </div>
  );
}
