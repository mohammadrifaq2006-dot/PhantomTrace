"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Server,
  ShieldAlert,
} from "lucide-react";
import { useSilentTelemetry } from "@/lib/use-silent-telemetry";

export default function NexusCorpAdminTrapPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showDebugToken, setShowDebugToken] = useState(false);
  const [apiToken, setApiToken] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [attemptNumber, setAttemptNumber] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const { recordKeyDown, recordPaste, snapshotAndReset } = useSilentTelemetry();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setServerError(null);
    const nextAttempt = attemptNumber + 1;
    setAttemptNumber(nextAttempt);

    const behavior = snapshotAndReset();

    try {
      const res = await fetch("/api/trap/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username,
          password,
          apiToken: showDebugToken ? apiToken : "",
          attemptNumber: nextAttempt,
          behavior,
        }),
      });
      const data = await res.json();
      setErrorCode(data.code || "ERR_AUTH_TIMEOUT");
      setServerError(
        data.error ||
          "ERR_DB_SHARD_04: Authentication timeout — retrying secondary node..."
      );
    } catch {
      setErrorCode("ERR_GATEWAY_504");
      setServerError(
        "ERR_GATEWAY_504: Upstream directory shard did not respond in time."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#eef2f6] text-slate-800 flex flex-col justify-between font-sans">
      {/* Classic Corporate Intranet Top Banner */}
      <header className="bg-[#162235] border-b border-[#273852] text-slate-100">
        <div className="max-w-5xl mx-auto px-6 py-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded bg-[#2563eb] flex items-center justify-center shadow-inner">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-semibold tracking-wide text-sm text-white">
                NEXUSCORP
              </span>
              <span className="ml-2 text-slate-400">
                Internal Infrastructure Portal v4.2
              </span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-slate-400 font-mono text-[11px]">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              NODE: us-east-shard-04
            </span>
            <span>BUILD: 4.2.1-8842</span>
          </div>
        </div>
      </header>

      {/* Main Centered Login Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">
          {/* Maintenance Notice */}
          <div className="mb-4 rounded border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 flex items-start gap-2.5 shadow-xs">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Notice:</span> Primary LDAP
              directory is undergoing scheduled shard replication. Fallback
              authentication may experience 1–2s latency.
            </div>
          </div>

          <div className="bg-white border border-slate-300 rounded-md shadow-md overflow-hidden">
            <div className="bg-[#1e2d44] px-6 py-4 border-b border-slate-700 flex items-center justify-between">
              <div>
                <h1 className="text-base font-semibold text-white">
                  Administrative SSO Sign-In
                </h1>
                <p className="text-xs text-slate-300 mt-0.5">
                  Authorized NexusCorp SRE &amp; Operations Personnel Only
                </p>
              </div>
              <Lock className="w-5 h-5 text-slate-300" />
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {serverError && (
                <div
                  role="alert"
                  className="rounded border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2"
                >
                  <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="font-mono leading-relaxed">
                    {errorCode && (
                      <span className="font-bold block text-red-900">
                        [{errorCode}]
                      </span>
                    )}
                    {serverError}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="nx-username"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Employee ID / Username
                </label>
                <input
                  id="nx-username"
                  name="username"
                  type="text"
                  autoComplete="off"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onKeyDown={recordKeyDown}
                  onPaste={recordPaste}
                  placeholder="e.g. j.miller or svc_admin"
                  className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                />
              </div>

              <div>
                <label
                  htmlFor="nx-password"
                  className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5"
                >
                  Directory Password
                </label>
                <div className="relative">
                  <input
                    id="nx-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="off"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onKeyDown={recordKeyDown}
                    onPaste={recordPaste}
                    placeholder="Enter corporate passphrase"
                    className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-2 pr-10 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="Toggle password visibility"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Optional Debug API Token Toggle */}
              <div className="pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={showDebugToken}
                    onChange={(e) => setShowDebugToken(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                  <span>Include Debug API Token (Legacy Override)</span>
                </label>

                {showDebugToken && (
                  <div className="mt-2.5">
                    <input
                      id="nx-debug-token"
                      name="apiToken"
                      type="text"
                      autoComplete="off"
                      value={apiToken}
                      onChange={(e) => setApiToken(e.target.value)}
                      onKeyDown={recordKeyDown}
                      onPaste={recordPaste}
                      placeholder="X-Nexus-Debug-Token (e.g. nx_dbg_...)"
                      className="w-full rounded border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none font-mono"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded bg-[#1d4ed8] hover:bg-[#1e40af] disabled:bg-blue-400 text-white font-medium text-sm py-2.5 px-4 transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Validating against us-east-shard-04...</span>
                  </>
                ) : (
                  <span>Authenticate to Infrastructure Console</span>
                )}
              </button>
            </form>

            <div className="bg-slate-50 border-t border-slate-200 px-6 py-3 flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5" />
                SSO Realm: CORP.NEXUS.INTERNAL
              </span>
              <Link
                href="/console"
                className="text-blue-700 hover:underline font-medium"
              >
                Node-04 Maintenance Shell →
              </Link>
            </div>
          </div>

          <p className="mt-4 text-center text-[11px] text-slate-500">
            Unauthorized access to NexusCorp internal systems is strictly
            prohibited and subject to corporate security policy NX-SEC-104.
          </p>
        </div>
      </main>

      <footer className="border-t border-slate-300 bg-white py-3 px-6 text-[11px] text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
        <span>© 2026 NexusCorp Global Infrastructure Systems. All rights reserved.</span>
        <span className="font-mono">
          Cluster: prod-core-04 | Legacy API: /api/v1/debug
        </span>
      </footer>
    </div>
  );
}
