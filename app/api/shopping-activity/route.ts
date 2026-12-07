import { NextResponse } from "next/server";
import {
  ShoppingActivityError,
  hasShoppingConsent,
  readShoppingSnapshot,
  requireShoppingOrigin,
  saveShoppingSnapshot,
  shoppingActivityHeaders,
  shoppingVisitorCookie,
  takeShoppingAllowance,
} from "@/lib/shopping-activity";
import { clearShoppingEnquiryCookie } from "@/lib/shopping-enquiry-receipt";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // Consent is checked before parsing, identity verification or creating identifiers.
  if (!hasShoppingConsent(request))
    return NextResponse.json(
      { success: false },
      { status: 403, headers: shoppingActivityHeaders },
    );
  try {
    requireShoppingOrigin(request);
    if (!takeShoppingAllowance(request))
      return NextResponse.json(
        { success: false },
        { status: 429, headers: shoppingActivityHeaders },
      );
    const snapshot = await readShoppingSnapshot(request);
    const cookie = await saveShoppingSnapshot(request, snapshot);
    const headers: Record<string, string> = { ...shoppingActivityHeaders };
    if (cookie) headers["Set-Cookie"] = cookie;
    return NextResponse.json({ success: true }, { headers });
  } catch (error) {
    return NextResponse.json(
      { success: false },
      {
        status: error instanceof ShoppingActivityError ? error.status : 503,
        headers: shoppingActivityHeaders,
      },
    );
  }
}

/** Revocation only clears this browser's identifier, never durable records. */
export async function DELETE(request: Request) {
  try {
    requireShoppingOrigin(request);
    const headers = new Headers(shoppingActivityHeaders);
    headers.append("Set-Cookie", shoppingVisitorCookie("", true));
    headers.append("Set-Cookie", clearShoppingEnquiryCookie());
    return NextResponse.json({ success: true }, { headers });
  } catch (error) {
    return NextResponse.json(
      { success: false },
      {
        status: error instanceof ShoppingActivityError ? error.status : 503,
        headers: shoppingActivityHeaders,
      },
    );
  }
}
