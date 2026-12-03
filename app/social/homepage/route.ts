import { readFile } from "node:fs/promises";
import path from "node:path";
import { createElement as h } from "react";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const dynamic = "force-static";

// This compact, unaltered public product photo is checked into the repository.
// Static generation needs neither a catalogue query nor a remote image request.
const photoPath = path.join(process.cwd(), "public", "social", "ac-623-preview.jpg");

export async function GET() {
  const photo = await readFile(photoPath);
  const photoUrl = `data:image/jpeg;base64,${photo.toString("base64")}`;

  return new ImageResponse(
    h(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "48px",
          backgroundColor: "#FBF7F1",
          color: "#7B1C2E",
          fontFamily: "sans-serif",
          borderLeft: "12px solid #7B1C2E",
        },
      },
      h(
        "div",
        {
          style: {
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: "602px",
            height: "514px",
          },
        },
        h(
          "div",
          { style: { display: "flex", flexDirection: "column" } },
          h("div", {
            style: {
              width: "64px",
              height: "3px",
              backgroundColor: "#C9A84C",
              marginBottom: "24px",
            },
          }),
          h(
            "div",
            {
              style: {
                display: "flex",
                flexDirection: "column",
                fontSize: "76px",
                fontWeight: 700,
                lineHeight: 1.04,
                letterSpacing: "-2px",
              },
            },
            h("span", null, "Beyond"),
            h("span", null, "Invitation"),
          ),
          h(
            "div",
            {
              style: {
                display: "flex",
                flexDirection: "column",
                marginTop: "28px",
                fontSize: "34px",
                lineHeight: 1.25,
                color: "#6B4C3B",
              },
            },
            h("span", null, "Wedding card manufacturer"),
            h("span", null, "in Kolkata"),
          ),
        ),
        h(
          "div",
          {
            style: {
              display: "flex",
              flexDirection: "column",
              borderTop: "1px solid #D8C5AD",
              paddingTop: "20px",
              fontSize: "23px",
              lineHeight: 1.45,
            },
          },
          h("span", null, "Wholesale & retail"),
          h("span", null, "Delivery across India"),
        ),
      ),
      h("img", {
        src: photoUrl,
        alt: "Cream Square Indian Wedding Invitation Card with Royal Couple and Palace Illustration (AC-623)",
        width: 400,
        height: 533,
        style: {
          objectFit: "contain",
          border: "1px solid #D8C5AD",
        },
      }),
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400",
      },
    },
  );
}
