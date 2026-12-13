"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Cookie,
  Minus,
  Plus,
  Receipt,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
  Copy,
} from "lucide-react";

const COOKIE_PRICE = 80;
const BROWNIE_PRICE = 100;
const WEBHOOK_STORAGE_KEY = "cookietable_sheets_webhook_url";

const APPS_SCRIPT_CODE = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Timestamp", "Items", "Cookies Qty", "Brownies Qty", "Cookies Total", "Brownies Total", "Total Price"]);
  }
  sheet.appendRow([
    data.timestamp,
    data.items,
    data.cookiesQty,
    data.browniesQty,
    data.cookiesTotal,
    data.browniesTotal,
    data.totalPrice
  ]);
  return ContentService.createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

interface OrderRecord {
  timestamp: string;
  items: string;
  cookiesQty: number;
  browniesQty: number;
  cookiesTotal: number;
  browniesTotal: number;
  totalPrice: number;
}

export default function CashierPage() {
  const [cookiesQty, setCookiesQty] = useState<number>(0);
  const [browniesQty, setBrowniesQty] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>([]);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [webhookUrl, setWebhookUrl] = useState<string>("");
  const [copiedScript, setCopiedScript] = useState<boolean>(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(WEBHOOK_STORAGE_KEY);
    if (saved) setWebhookUrl(saved);
  }, []);

  const cookiesSelected = cookiesQty > 0;
  const browniesSelected = browniesQty > 0;
  const cookiesSubtotal = cookiesQty * COOKIE_PRICE;
  const browniesSubtotal = browniesQty * BROWNIE_PRICE;
  const totalPrice = cookiesSubtotal + browniesSubtotal;
  const totalItems = cookiesQty + browniesQty;

  const toggleProduct = (product: "cookies" | "brownies") => {
    setStatusMessage(null);
    if (product === "cookies") {
      setCookiesQty((prev) => (prev > 0 ? 0 : 1));
    } else {
      setBrowniesQty((prev) => (prev > 0 ? 0 : 1));
    }
  };

  const updateQty = (product: "cookies" | "brownies", next: number) => {
    setStatusMessage(null);
    const clamped = Math.max(0, Math.floor(next));
    if (product === "cookies") {
      setCookiesQty(clamped);
    } else {
      setBrowniesQty(clamped);
    }
  };

  const handleSaveWebhook = () => {
    const trimmed = webhookUrl.trim();
    if (trimmed) {
      window.localStorage.setItem(WEBHOOK_STORAGE_KEY, trimmed);
    } else {
      window.localStorage.removeItem(WEBHOOK_STORAGE_KEY);
    }
    setShowSettings(false);
    setStatusMessage({
      type: "success",
      text: "Google Sheets URL saved.",
    });
  };

  const handleCopyScript = async () => {
    await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const handleOrder = async () => {
    if (totalItems === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cookiesQty,
          browniesQty,
          webhookUrl: webhookUrl.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.code === "NO_WEBHOOK") {
          setShowSettings(true);
        }
        setStatusMessage({
          type: "error",
          text: data.error || "Could not send order to Google Sheets.",
        });
        return;
      }

      setRecentOrders((prev) => [data.order, ...prev].slice(0, 10));
      setCookiesQty(0);
      setBrowniesQty(0);
      setStatusMessage({
        type: "success",
        text: `Order saved to Google Sheets! (${data.order.items} — ${data.order.totalPrice})`,
      });
    } catch {
      setStatusMessage({
        type: "error",
        text: "Network error while sending order.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#faf6f1] text-[#2c1e16] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3d261a] text-[#f5d0a9] shadow-sm">
              <Cookie className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Cookie Table Cashier
              </h1>
              <p className="text-sm text-[#6e5546]">
                Select Cookies, Brownies, or both — orders log straight to Google Sheets
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#dfd2c3] bg-white px-3.5 py-2.5 text-sm font-medium text-[#3d261a] shadow-sm transition hover:bg-[#f5ede3]"
            aria-label="Google Sheets Settings"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Google Sheets</span>
          </button>
        </header>

        {/* Status Banner */}
        {statusMessage && (
          <div
            role="status"
            className={`mb-6 flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium ${
              statusMessage.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            <span>{statusMessage.text}</span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="ml-4 rounded-lg p-1 opacity-70 hover:opacity-100"
              aria-label="Dismiss message"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-5">
          {/* Left: Product Selection & Quantities */}
          <section className="space-y-4 lg:col-span-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#7c6152]">
              1. Choose Items & Quantity
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Cookies Card / Button */}
              <div
                className={`rounded-3xl border-2 p-5 transition-all ${
                  cookiesSelected
                    ? "border-[#b45309] bg-white shadow-md"
                    : "border-[#e5d8c8] bg-white/80 hover:border-[#cbb69e]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleProduct("cookies")}
                  aria-pressed={cookiesSelected}
                  className="flex w-full items-start justify-between text-left"
                >
                  <div>
                    <div className="inline-flex items-center gap-2">
                      <span className="text-2xl" aria-hidden="true">
                        🍪
                      </span>
                      <span className="text-xl font-bold">Cookies</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#b45309]">
                      {COOKIE_PRICE} each
                    </p>
                  </div>

                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                      cookiesSelected
                        ? "border-[#b45309] bg-[#b45309] text-white"
                        : "border-[#d4c3b0] bg-[#faf6f1] text-transparent"
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </span>
                </button>

                <div className="mt-5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => updateQty("cookies", cookiesQty - 1)}
                    disabled={cookiesQty === 0}
                    aria-label="Decrease cookies quantity"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#e0d2c2] bg-[#faf6f1] text-[#3d261a] transition hover:bg-[#efe4d6] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>

                  <input
                    type="number"
                    min={0}
                    value={cookiesQty}
                    onChange={(e) =>
                      updateQty("cookies", parseInt(e.target.value || "0", 10))
                    }
                    aria-label="Cookies quantity"
                    className="h-11 w-20 rounded-xl border border-[#e0d2c2] bg-white text-center text-lg font-bold focus:border-[#b45309] focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => updateQty("cookies", cookiesQty + 1)}
                    aria-label="Increase cookies quantity"
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3d261a] text-white transition hover:bg-[#533525]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex gap-2">
                  {[1, 2, 5].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => updateQty("cookies", cookiesQty + amount)}
                      className="flex-1 rounded-lg bg-[#f5ede3] py-1.5 text-xs font-semibold text-[#5b3f2f] transition hover:bg-[#eadbc9]"
                    >
                      +{amount}
                    </button>
                  ))}
                </div>
              </div>

              {/* Brownies Card / Button */}
              <div
                className={`rounded-3xl border-2 p-5 transition-all ${
                  browniesSelected
                    ? "border-[#3d261a] bg-white shadow-md"
                    : "border-[#e5d8c8] bg-white/80 hover:border-[#cbb69e]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleProduct("brownies")}
                  aria-pressed={browniesSelected}
                  className="flex w-full items-start justify-between text-left"
                >
                  <div>
                    <div className="inline-flex items-center gap-2">
                      <span className="text-2xl" aria-hidden="true">
                        🍫
                      </span>
                      <span className="text-xl font-bold">Brownies</span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#6b3e26]">
                      {BROWNIE_PRICE} each
                    </p>
                  </div>

                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border transition ${
                      browniesSelected
                        ? "border-[#3d261a] bg-[#3d261a] text-white"
                        : "border-[#d4c3b0] bg-[#faf6f1] text-transparent"
                    }`}
                  >
                    <Check className="h-4 w-4" />
                  </span>
                </button>

                <div className="mt-5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => updateQty("brownies", browniesQty - 1)}
                    disabled={browniesQty === 0}
                    aria-label="Decrease brownies quantity"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#e0d2c2] bg-[#faf6f1] text-[#3d261a] transition hover:bg-[#efe4d6] disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" />
                  </button>

                  <input
                    type="number"
                    min={0}
                    value={browniesQty}
                    onChange={(e) =>
                      updateQty("brownies", parseInt(e.target.value || "0", 10))
                    }
                    aria-label="Brownies quantity"
                    className="h-11 w-20 rounded-xl border border-[#e0d2c2] bg-white text-center text-lg font-bold focus:border-[#3d261a] focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => updateQty("brownies", browniesQty + 1)}
                    aria-label="Increase brownies quantity"
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#3d261a] text-white transition hover:bg-[#533525]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex gap-2">
                  {[1, 2, 5].map((amount) => (
                    <button
                      key={amount}
                      type="button"
                      onClick={() => updateQty("brownies", browniesQty + amount)}
                      className="flex-1 rounded-lg bg-[#f5ede3] py-1.5 text-xs font-semibold text-[#5b3f2f] transition hover:bg-[#eadbc9]"
                    >
                      +{amount}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Right: Order Summary & Submit */}
          <aside className="lg:col-span-2">
            <div className="rounded-3xl border border-[#e5d8c8] bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-[#f0e6da] pb-4">
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-[#b45309]" />
                  <h2 className="text-lg font-bold">Order Summary</h2>
                </div>
                {totalItems > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCookiesQty(0);
                      setBrowniesQty(0);
                      setStatusMessage(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#8c7060] hover:text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear
                  </button>
                )}
              </div>

              <div className="my-5 space-y-3 text-sm">
                {totalItems === 0 ? (
                  <p className="py-4 text-center text-[#8c7060]">
                    Tap Cookies or Brownies to start an order.
                  </p>
                ) : (
                  <>
                    {cookiesQty > 0 && (
                      <div className="flex items-center justify-between">
                        <span>
                          Cookies{" "}
                          <span className="text-[#7c6152]">
                            ({COOKIE_PRICE} × {cookiesQty})
                          </span>
                        </span>
                        <span className="font-semibold">{cookiesSubtotal}</span>
                      </div>
                    )}
                    {browniesQty > 0 && (
                      <div className="flex items-center justify-between">
                        <span>
                          Brownies{" "}
                          <span className="text-[#7c6152]">
                            ({BROWNIE_PRICE} × {browniesQty})
                          </span>
                        </span>
                        <span className="font-semibold">{browniesSubtotal}</span>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="border-t border-[#f0e6da] pt-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-base font-semibold text-[#5b3f2f]">
                    Total Price
                  </span>
                  <span className="text-3xl font-extrabold tracking-tight text-[#2c1e16]">
                    {totalPrice}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleOrder}
                  disabled={totalItems === 0 || isSubmitting}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#b45309] px-5 py-4 text-base font-bold text-white shadow-sm transition hover:bg-[#92400e] disabled:cursor-not-allowed disabled:bg-[#d8c8b6]"
                >
                  <ShoppingBag className="h-5 w-5" />
                  {isSubmitting ? "Sending Order..." : "Order"}
                </button>

                {statusMessage && (
                  <div
                    role="alert"
                    className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
                      statusMessage.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-red-200 bg-red-50 text-red-900"
                    }`}
                  >
                    <span className="mt-0.5 shrink-0">
                      {statusMessage.type === "success" ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <X className="h-4 w-4 text-red-600" />
                      )}
                    </span>
                    <span>{statusMessage.text}</span>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>

        {/* Recent Orders */}
        {recentOrders.length > 0 && (
          <section className="mt-8 rounded-3xl border border-[#e5d8c8] bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#b45309]" />
              <h2 className="text-base font-bold">Recent Orders (Sent to Google Sheets)</h2>
            </div>
            <div className="divide-y divide-[#f3ebe1]">
              {recentOrders.map((order, idx) => (
                <div
                  key={`${order.timestamp}-${idx}`}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">{order.items}</p>
                    <p className="text-xs text-[#8c7060]">
                      {new Date(order.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  <span className="font-bold text-[#b45309]">
                    {order.totalPrice}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Google Sheets Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#f0e6da] pb-3">
              <h3 className="text-lg font-bold">Connect Google Sheets</h3>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded-lg p-1 text-[#7c6152] hover:bg-[#f5ede3]"
                aria-label="Close settings"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm text-[#4a3529]">
              <p>
                Paste your Google Apps Script Web App URL below (or set{" "}
                <code className="rounded bg-[#f5ede3] px-1.5 py-0.5 text-xs">
                  GOOGLE_SHEETS_WEBHOOK_URL
                </code>{" "}
                in <code className="rounded bg-[#f5ede3] px-1.5 py-0.5 text-xs">.env.local</code>):
              </p>

              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full rounded-xl border border-[#d8c8b6] px-3.5 py-2.5 text-sm focus:border-[#b45309] focus:outline-none"
              />

              <div className="rounded-2xl bg-[#faf6f1] p-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#7c6152]">
                    Google Apps Script (Extensions → Apps Script)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyScript}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-[#3d261a] shadow-sm hover:bg-[#f0e6da]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copiedScript ? "Copied!" : "Copy"}
                  </button>
                </div>
                <pre className="max-h-40 overflow-auto rounded-xl bg-[#2c1e16] p-3 text-[11px] text-[#f5e6d3]">
                  {APPS_SCRIPT_CODE}
                </pre>
                <p className="mt-2 text-xs text-[#6e5546]">
                  Deploy → New deployment → Web app → Execute as: <strong>Me</strong>, Who has access: <strong>Anyone</strong> → copy the Web app URL.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                className="rounded-xl px-4 py-2 text-sm font-medium text-[#6e5546] hover:bg-[#f5ede3]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveWebhook}
                className="rounded-xl bg-[#3d261a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#533525]"
              >
                Save URL
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
