import { NextRequest } from "next/server";
import { handleDebugTrap } from "@/lib/trap-handlers";

export async function GET(req: NextRequest) {
  return handleDebugTrap(req, "/api/trap/debug");
}
