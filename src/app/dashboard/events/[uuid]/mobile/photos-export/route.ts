import { NextResponse } from "next/server";

import { API_URL } from "@/lib/api";
import { isValidUuid } from "@/lib/is-valid-uuid";
import { verifySession } from "@/lib/session";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const session = await verifySession();
  if (session == null) {
    return new NextResponse(null, { status: 401 });
  }

  const { uuid } = await params;
  if (!isValidUuid(uuid)) {
    return new NextResponse(null, { status: 400 });
  }

  const response = await fetch(
    `${API_URL}/events/${encodeURIComponent(uuid)}/mobile/photos/export`,
    {
      headers: { Authorization: `Bearer ${session.bearerToken}` },
      cache: "no-store",
    },
  );
  if (!response.ok || response.body === null) {
    return new NextResponse(null, { status: response.status });
  }

  return new NextResponse(response.body, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition":
        response.headers.get("Content-Disposition") ??
        'attachment; filename="mobile-photos.zip"',
    },
  });
}
