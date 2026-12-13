import { NextRequest, NextResponse } from "next/server";

const COOKIE_PRICE = 80;
const BROWNIE_PRICE = 100;
const DEFAULT_SHEETS_WEBHOOK_URL =
  "https://script.google.com/macros/s/AKfycbznN6ZnbQdq_9iISnheCZc4N1zTUbPm65CfXq1viPimXScc3UoDY9HOBysvx8iUnNE9Bw/exec";

interface OrderRequestBody {
  cookiesQty?: number;
  browniesQty?: number;
  webhookUrl?: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as OrderRequestBody;
    const cookiesQty = Math.max(0, Math.floor(Number(body.cookiesQty) || 0));
    const browniesQty = Math.max(0, Math.floor(Number(body.browniesQty) || 0));

    if (cookiesQty === 0 && browniesQty === 0) {
      return NextResponse.json(
        { error: "Please select at least one cookie or brownie." },
        { status: 400 }
      );
    }

    const targetWebhookUrl =
      process.env.GOOGLE_SHEETS_WEBHOOK_URL?.trim() ||
      body.webhookUrl?.trim() ||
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

    const cookiesTotal = cookiesQty * COOKIE_PRICE;
    const browniesTotal = browniesQty * BROWNIE_PRICE;
    const totalPrice = cookiesTotal + browniesTotal;

    const itemParts: string[] = [];
    if (cookiesQty > 0) itemParts.push(`Cookies x${cookiesQty}`);
    if (browniesQty > 0) itemParts.push(`Brownies x${browniesQty}`);

    const orderPayload = {
      timestamp: new Date().toISOString(),
      items: itemParts.join(", "),
      cookiesQty,
      browniesQty,
      cookiesTotal,
      browniesTotal,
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
