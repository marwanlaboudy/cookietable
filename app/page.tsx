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
import {
  PRODUCTS,
  ProductId,
  Quantities,
  createEmptyQuantities,
} from "@/lib/products";

const WEBHOOK_STORAGE_KEY = "cookietable_sheets_webhook_url";

const APPS_SCRIPT_CODE = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = JSON.parse(e.postData.contents);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Timestamp",
      "Items",
      "Normal Cookie Qty",
      "Kinder Cookie Qty",
      "Brownie Qty",
      "Hot Chocolate Qty",
      "Tiramisu Qty",
      "Bundle Qty",
      "Normal Cookie Total",
      "Kinder Cookie Total",
      "Brownie Total",
      "Hot Chocolate Total",
      "Tiramisu Total",
      "Bundle Total",
      "Total Price"
    ]);
  }
  sheet.appendRow([
    data.timestamp,
    data.items,
    data.normalCookieQty,
    data.kinderCookieQty,
    data.brownieQty,
    data.hotChocolateQty,
    data.tiramisuQty,
    data.cookieHotChocBundleQty,
    data.normalCookieTotal,
    data.kinderCookieTotal,
    data.brownieTotal,
    data.hotChocolateTotal,
    data.tiramisuTotal,
    data.cookieHotChocBundleTotal,
    data.totalPrice
  ]);
  return ContentService.createTextOutput(JSON.stringify({ status: "ok" }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

interface OrderRecord {
  timestamp: string;
  items: string;
  totalPrice: number;
}

export default function CashierPage() {
  const [quantities, setQuantities] = useState<Quantities>(createEmptyQuantities);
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

  const totalItems = PRODUCTS.reduce(
    (sum, product) => sum + quantities[product.id],
    0
  );
  const totalPrice = PRODUCTS.reduce(
    (sum, product) => sum + quantities[product.id] * product.price,
    0
  );

  const toggleProduct = (productId: ProductId) => {
    setStatusMessage(null);
    setQuantities((prev) => ({
      ...prev,
      [productId]: prev[productId] > 0 ? 0 : 1,
    }));
  };

  const updateQty = (productId: ProductId, next: number) => {
    setStatusMessage(null);
    const clamped = Number.isFinite(next) ? Math.max(0, Math.floor(next)) : 0;
    setQuantities((prev) => ({
      ...prev,
      [productId]: clamped,
    }));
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
          quantities,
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
      setQuantities(createEmptyQuantities());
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
    <main className="min-h-screen bg-[#faf6f1] text-[#2c1e16] px-3 pt-4 pb-28 sm:px-6 sm:py-8 lg:px-8 lg:pb-8">
      <div className="mx-auto max-w-4xl">
        {/* Header */}
        <header className="mb-4 flex items-center justify-between gap-3 sm:mb-8 sm:gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#3d261a] text-[#f5d0a9] shadow-sm sm:h-12 sm:w-12 sm:rounded-2xl">
              <Cookie className="h-5 w-5 sm:h-6 sm:w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight sm:text-3xl">
                Cookie Table Cashier
              </h1>
              <p className="hidden text-sm text-[#6e5546] sm:block">
                Select Cookies, Brownie, or Hot Chocolate — orders log straight to Google Sheets
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex shrink-0 touch-manipulation items-center gap-2 rounded-xl border border-[#dfd2c3] bg-white px-3 py-2 text-sm font-medium text-[#3d261a] shadow-sm transition hover:bg-[#f5ede3] sm:px-3.5 sm:py-2.5"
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
          <section className="space-y-3 sm:space-y-4 lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#7c6152] sm:text-sm">
              1. Choose Items & Quantity
            </h2>

            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              {PRODUCTS.map((product) => {
                const qty = quantities[product.id];
                const isSelected = qty > 0;

                return (
                  <div
                    key={product.id}
                    className={`rounded-2xl border-2 p-3 transition-all sm:rounded-3xl sm:p-5 ${
                      isSelected
                        ? "bg-white shadow-md"
                        : "border-[#e5d8c8] bg-white/80 hover:border-[#cbb69e]"
                    }`}
                    style={
                      isSelected ? { borderColor: product.accentColor } : undefined
                    }
                  >
                    <button
                      type="button"
                      onClick={() => toggleProduct(product.id)}
                      aria-pressed={isSelected}
                      className="flex w-full touch-manipulation items-start justify-between gap-1 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <span className="text-xl sm:text-2xl" aria-hidden="true">
                            {product.emoji}
                          </span>
                          <span className="text-sm font-bold leading-tight sm:text-xl">
                            {product.name}
                          </span>
                        </div>
                        <p
                          className="mt-1 text-xs font-semibold sm:text-sm"
                          style={{ color: product.accentColor }}
                        >
                          {product.price} each
                        </p>
                      </div>

                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition sm:h-7 sm:w-7 ${
                          isSelected
                            ? "text-white"
                            : "border-[#d4c3b0] bg-[#faf6f1] text-transparent"
                        }`}
                        style={
                          isSelected
                            ? {
                                borderColor: product.accentColor,
                                backgroundColor: product.accentColor,
                              }
                            : undefined
                        }
                      >
                        <Check className="h-3 w-3 sm:h-4 sm:w-4" />
                      </span>
                    </button>

                    <div className="mt-3 flex items-center justify-between gap-1.5 sm:mt-5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => updateQty(product.id, qty - 1)}
                        disabled={qty === 0}
                        aria-label={`Decrease ${product.name} quantity`}
                        className="flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl border border-[#e0d2c2] bg-[#faf6f1] text-[#3d261a] transition hover:bg-[#efe4d6] disabled:opacity-40 sm:h-11 sm:w-11"
                      >
                        <Minus className="h-4 w-4" />
                      </button>

                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={qty}
                        onChange={(e) =>
                          updateQty(
                            product.id,
                            parseInt(e.target.value || "0", 10)
                          )
                        }
                        aria-label={`${product.name} quantity`}
                        className="h-9 w-full min-w-0 max-w-16 rounded-xl border border-[#e0d2c2] bg-white text-center text-base font-bold focus:border-[#b45309] focus:outline-none sm:h-11 sm:max-w-20 sm:text-lg"
                      />

                      <button
                        type="button"
                        onClick={() => updateQty(product.id, qty + 1)}
                        aria-label={`Increase ${product.name} quantity`}
                        className="flex h-9 w-9 shrink-0 touch-manipulation items-center justify-center rounded-xl bg-[#3d261a] text-white transition hover:bg-[#533525] sm:h-11 sm:w-11"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 hidden gap-2 sm:flex">
                      {[1, 2, 5].map((amount) => (
                        <button
                          key={amount}
                          type="button"
                          onClick={() => updateQty(product.id, qty + amount)}
                          className="flex-1 touch-manipulation rounded-lg bg-[#f5ede3] py-1.5 text-xs font-semibold text-[#5b3f2f] transition hover:bg-[#eadbc9]"
                        >
                          +{amount}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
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
                      setQuantities(createEmptyQuantities());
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
                    Tap an item to start an order.
                  </p>
                ) : (
                  PRODUCTS.filter((product) => quantities[product.id] > 0).map(
                    (product) => {
                      const qty = quantities[product.id];
                      const subtotal = qty * product.price;
                      return (
                        <div
                          key={product.id}
                          className="flex items-center justify-between"
                        >
                          <span>
                            {product.name}{" "}
                            <span className="text-[#7c6152]">
                              ({product.price} × {qty})
                            </span>
                          </span>
                          <span className="font-semibold">{subtotal}</span>
                        </div>
                      );
                    }
                  )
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

      {/* Mobile Sticky Bottom Order Bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e5d8c8] bg-white/95 px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-xs font-medium text-[#7c6152]">
                Total ({totalItems} {totalItems === 1 ? "item" : "items"})
              </p>
              <p className="text-2xl font-extrabold leading-none text-[#2c1e16]">
                {totalPrice}
              </p>
            </div>
            {totalItems > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuantities(createEmptyQuantities());
                  setStatusMessage(null);
                }}
                aria-label="Clear order"
                className="flex h-9 w-9 touch-manipulation items-center justify-center rounded-xl border border-[#e5d8c8] text-[#8c7060] hover:text-red-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleOrder}
            disabled={totalItems === 0 || isSubmitting}
            className="flex flex-1 max-w-48 touch-manipulation items-center justify-center gap-2 rounded-2xl bg-[#b45309] px-5 py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-[#92400e] disabled:cursor-not-allowed disabled:bg-[#d8c8b6]"
          >
            <ShoppingBag className="h-5 w-5" />
            {isSubmitting ? "Sending..." : "Order"}
          </button>
        </div>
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
