import { NextRequest, NextResponse } from "next/server";
import { PRODUCTS, ProductId } from "@/lib/products";

const DEFAULT_SHEETS_WEBHOOK_URL =
  "https://script.google.com/macros/s/AKfycbznN6ZnbQdq_9iISnheCZc4N1zTUbPm65CfXq1viPimXScc3UoDY9HOBysvx8iUnNE9Bw/exec";

interface OrderRequestBody {
  quantities?: Partial<Record<ProductId, number>>;
  webhookUrl?: string;
}

function clampQty(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.floor(num));
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as OrderRequestBody;
    const rawQuantities = body.quantities ?? {};

    const itemTotals: Record<string, number> = {};
    const itemQtys: Record<ProductId, number> = {
      normalCookie: 0,
      kinderCookie: 0,
      brownie: 0,
      hotChocolate: 0,
      tiramisu: 0,
      cookieHotChocBundle: 0,
    };
    const itemParts: string[] = [];
    let totalPrice = 0;
    let totalItems = 0;

    for (const product of PRODUCTS) {
      const qty = clampQty(rawQuantities[product.id]);
      const subtotal = qty * product.price;
      itemQtys[product.id] = qty;
      itemTotals[product.id] = subtotal;
      totalPrice += subtotal;
      totalItems += qty;
      if (qty > 0) {
        itemParts.push(`${product.name} x${qty}`);
      }
    }

    if (totalItems === 0) {
      return NextResponse.json(
        { error: "Please select at least one item." },
        { status: 400 }
      );
    }

    const targetWebhookUrl =
      body.webhookUrl?.trim() ||
      process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim() ||
      DEFAULT_SHEETS_WEBHOOK_URL;

    if (!targetWebhookUrl) {
      return NextResponse.json(
        {
          error:
            "Google Sheets webhook URL is not configured. Open Settings to add your Google Apps Script URL.",
          code: "NO_WEBHOOK",
        },
        { status: 400 }
      );
    }

    const orderPayload = {
      timestamp: new Date().toISOString(),
      items: itemParts.join(", "),
      normalCookieQty: itemQtys.normalCookie,
      kinderCookieQty: itemQtys.kinderCookie,
      brownieQty: itemQtys.brownie,
      hotChocolateQty: itemQtys.hotChocolate,
      tiramisuQty: itemQtys.tiramisu,
      cookieHotChocBundleQty: itemQtys.cookieHotChocBundle,
      normalCookieTotal: itemTotals.normalCookie,
      kinderCookieTotal: itemTotals.kinderCookie,
      brownieTotal: itemTotals.brownie,
      hotChocolateTotal: itemTotals.hotChocolate,
      tiramisuTotal: itemTotals.tiramisu,
      cookieHotChocBundleTotal: itemTotals.cookieHotChocBundle,
      // Backwards-compatible fields for existing Sheets deployments
      cookiesQty: itemQtys.normalCookie + itemQtys.kinderCookie,
      browniesQty: itemQtys.brownie,
      cookiesTotal: itemTotals.normalCookie + itemTotals.kinderCookie,
      browniesTotal: itemTotals.brownie,
      totalPrice,
    };

    const sheetsResponse = await fetch(targetWebhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(orderPayload),
      redirect: "follow",
    });

    if (!sheetsResponse.ok) {
      const errorText = await sheetsResponse.text().catch(() => "");
      return NextResponse.json(
        {
          error: `Google Sheets returned status ${sheetsResponse.status}${
            errorText ? `: ${errorText.slice(0, 200)}` : ""
          }`,
        },
        { status: 502 }
      );
    }

    const responseText = await sheetsResponse.text();
    let parsed: { status?: string; error?: string } | null = null;
    try {
      parsed = JSON.parse(responseText);
    } catch {
      parsed = null;
    }

    if (!parsed || parsed.status !== "ok") {
      return NextResponse.json(
        {
          error:
            parsed?.error ||
            "Google Apps Script did not confirm saving the row. Check that the Web App is deployed with 'Who has access: Anyone'.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      order: orderPayload,
    });
  } catch (error) {
    const cause =
      error instanceof Error && "cause" in error && error.cause instanceof Error
        ? ` (${error.cause.message})`
        : "";
    const message =
      error instanceof Error
        ? `${error.message}${cause}`
        : "Failed to process order.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
