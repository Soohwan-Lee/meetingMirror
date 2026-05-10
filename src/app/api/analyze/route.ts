import { NextResponse } from "next/server";
import { createMockAnalysis } from "@/lib/meetingmirror";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as {
    transcript?: string;
  } | null;

  const transcript = body?.transcript ?? "";

  return NextResponse.json(createMockAnalysis(transcript));
}
