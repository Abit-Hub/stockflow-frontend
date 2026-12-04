"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ScanLine, ShoppingCart, Trash2 } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { categoriesApi, productsApi, salesApi } from "@/lib/api";
import { formatNaira, pluralize } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { Category, Product, Sale } from "@/types";
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  FilterChips,
  Sheet,
  SearchInput,
  Skeleton,
  useToast,
} from "@/components/ui";
import BarcodeScanner from "@/components/BarcodeScanner";
import PrintReceiptModal from "@/components/PrintReceiptModal";
import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { useCart } from "@/components/pos/cart";
import { newClientId } from "@/lib/offline/submit";
import { nextProvisionalNumber } from "@/lib/offline/outbox";
import { CartLines } from "@/components/pos/CartLines";
import { ChargeBar } from "@/components/pos/ChargeBar";
import { PaymentModal, type PaymentResult } from "@/components/pos/PaymentModal";
import { ProductCard } from "@/components/pos/ProductCard";
import { SaleDoneModal } from "@/components/pos/SaleDoneModal";

const PAGE_SIZE = 40;
const FLASH_MS = 350;

export default function POSPage() {
  const toast = useToast();
  const cart = useCart();
  const { user } = useAuth();
  const { isDistribution } = useBusiness();
  const canCredit = isDistribution && (user?.role === "OWNER" || user?.role === "MANAGER");

  // Catalog (searched on the server, loaded in pages)
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const debouncedSearch = useDebounce(search);
  const requestId = useRef(0);
  const searchRef = useRef<HTMLInputElement>(null);

  // Dialogs and the sale in progress
  const [cartOpen, setCartOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // One id per sale attempt: a retry of the same sale reuses it, so it can never be recorded twice
  const saleId = useRef<string | null>(null);
  const [lastSale, setLastSale] = useState<Sale | null>(null);
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [scanFeedback, setScanFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

  useEffect(() => {
    categoriesApi
      .getAll()
      .then((res) => setCategories(res.data.categories))
      .catch(() => toast.error("Could not load categories."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchProducts = useCallback(
    async (pageToLoad: number) => {
      const id = ++requestId.current; // ignore out-of-order responses
      setFetching(true);
      setLoadError(false);
      try {
        const res = await productsApi.getAll({
          isActive: true,
          page: pageToLoad,
          limit: PAGE_SIZE,
          search: debouncedSearch.trim() || undefined,
          categoryId: categoryId === "all" ? undefined : categoryId,
        });
        if (id !== requestId.current) return;
        setProducts((prev) => (pageToLoad === 1 ? res.data.products : [...prev, ...res.data.products]));
        setPage(pageToLoad);
        setTotal(res.data.pagination.total);
      } catch {
        if (id === requestId.current) setLoadError(true);
      } finally {
        if (id === requestId.current) {
          setFetching(false);
          setLoading(false);
        }
      }
    },
    [debouncedSearch, categoryId],
  );

  // A new search or category starts again from page 1
  useEffect(() => {
    fetchProducts(1);
  }, [fetchProducts]);

  // On a laptop with a keyboard or scanner, start ready to scan. On a phone, don't pop the keyboard.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) searchRef.current?.focus();
  }, []);

  /* ---------- adding to the cart ---------- */

  const flash = (id: string) => {
    setFlashId(id);
    setTimeout(() => setFlashId((cur) => (cur === id ? null : cur)), FLASH_MS);
  };

  /** Adds a product and tells the cashier what happened. Returns the message for the scanner. */
  const addProduct = (product: Product): { ok: boolean; text: string } => {
    const result = cart.add(product);
    if (result === "added") {
      flash(product.id);
      return { ok: true, text: `Added ${product.name}` };
    }
    const text =
      result === "out-of-stock"
        ? `${product.name} is out of stock`
        : `Only ${product.quantity} of ${product.name} in stock`;
    return { ok: false, text };
  };

  const onCardTap = (product: Product) => {
    const r = addProduct(product);
    if (!r.ok) toast.error(r.text);
  };

  /** Looks a scanned or typed code up and adds the product. */
  const addByCode = async (code: string): Promise<{ ok: boolean; text: string }> => {
    try {
      const res = await productsApi.searchByBarcode(code);
      return addProduct(res.data.product);
    } catch {
      return { ok: false, text: `No product with the code ${code}` };
    }
  };

  const onScannerCode = async (code: string) => {
    const r = await addByCode(code);
    setScanFeedback(r);
  };

  // Enter in the search box: a scanner "types" the code then presses Enter
  const onSearchEnter = async () => {
    const text = search.trim();
    if (!text || /\s/.test(text) || text.length < 4) return;
    const r = await addByCode(text);
    if (r.ok) {
      setSearch("");
      toast.success(r.text);
    } else if (/^\d{6,}$/.test(text)) {
      toast.error(r.text);
    }
  };

  // A scanner gun with nothing focused: it types the code very fast, then Enter
  const addByCodeRef = useRef(addByCode);
  useEffect(() => {
    addByCodeRef.current = addByCode;
  });
  useEffect(() => {
    const buffer = { text: "", last: 0 };
    const onKey = async (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (document.querySelector("[role='dialog'], [role='alertdialog']")) return;
      const now = Date.now();
      if (now - buffer.last > 100) buffer.text = ""; // a human types slower than a scanner
      buffer.last = now;
      if (e.key === "Enter") {
        const code = buffer.text;
        buffer.text = "";
        if (code.length >= 4) {
          e.preventDefault();
          const r = await addByCodeRef.current(code);
          if (r.ok) toast.success(r.text);
          else toast.error(r.text);
        }
      } else if (e.key.length === 1) {
        buffer.text += e.key;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ---------- cart actions ---------- */

  const removeLine = (productId: string) => {
    const removed = cart.remove(productId);
    if (!removed) return;
    toast.success(`Removed ${removed.line.product.name}`, {
      action: { label: "Undo", onClick: () => cart.restore(removed.line, removed.index) },
    });
  };

  const openPayment = () => {
    setCartOpen(false);
    setPayOpen(true);
  };

  const checkout = async (p: PaymentResult) => {
    setSubmitting(true);
    try {
      saleId.current ??= newClientId();
      const subtotal = cart.subtotal;
      const off = p.discountType === "PERCENTAGE" ? (subtotal * p.discount) / 100 : p.discount;
      const total = Math.max(0, subtotal - off);
      const provisional: Sale = {
        id: saleId.current,
        invoiceNumber: nextProvisionalNumber(),
        subtotal: String(subtotal),
        discount: String(p.discount),
        discountType: p.discountType,
        total: String(total),
        paymentMethod: p.paymentMethod as Sale["paymentMethod"],
        amountTendered: p.amountTendered != null ? String(p.amountTendered) : null,
        changeGiven: p.amountTendered != null ? String(Math.max(0, p.amountTendered - total)) : null,
        customerName: p.customerName,
        customerPhone: p.customerPhone,
        isVoid: false,
        createdAt: new Date().toISOString(),
        cashier: { id: user?.id ?? "", name: user?.name ?? "" },
        items: cart.lines.map((l) => ({
          id: l.product.id,
          quantity: l.quantity,
          unitPrice: l.product.sellingPrice,
          unitCost: "0",
          subtotal: String(Number(l.product.sellingPrice) * l.quantity),
          product: { id: l.product.id, name: l.product.name, sku: l.product.sku },
        })),
        provisional: true,
      };
      const res = await salesApi.create(
        {
          clientId: saleId.current,
          soldAt: new Date().toISOString(),
          expectedTotal: total,
          items: cart.lines.map((l) => ({ productId: l.product.id, quantity: l.quantity })),
          discount: p.discount,
          discountType: p.discountType,
          paymentMethod: p.paymentMethod,
          amountPaid: p.amountPaid,
          customerId: p.customerId,
          amountTendered: p.amountTendered,
          customerName: p.customerName,
          customerPhone: p.customerPhone,
        },
        provisional,
      );
      saleId.current = null;
      setPayOpen(false);
      setLastSale(res.sale);
      if (res.queued) toast.success("No signal: sale saved on this phone and will be sent when you are online");
      else if (res.repriced) toast.error("A price changed since you added it. The sale was recorded at the current price.");
      cart.clear();
      fetchProducts(1); // stock has changed
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const newSale = () => {
    setLastSale(null);
    if (window.matchMedia("(pointer: fine)").matches) searchRef.current?.focus();
  };

  const inCart = (id: string) => cart.lines.find((l) => l.product.id === id)?.quantity ?? 0;
  const hasMore = products.length < total;
  const hasItems = cart.lines.length > 0;

  /* ---------- the cart as a panel (laptop column and phone sheet) ---------- */

  const cartFooter = (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between">
        <span className="text-muted-foreground">{pluralize(cart.itemCount, "item")}</span>
        <span className="font-display text-3xl font-extrabold tabular-nums tracking-tight">{formatNaira(cart.subtotal)}</span>
      </div>
      <Button block size="lg" disabled={!hasItems} onClick={openPayment}>
        Charge {formatNaira(cart.subtotal)}
      </Button>
    </div>
  );

  return (
    <div className="pb-24 lg:grid lg:h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-6 lg:pb-0">
      {/* Products */}
      <section aria-label="Products" className="flex min-h-0 flex-col">
        <div className="sticky top-14 z-10 -mx-4 space-y-3 bg-background px-4 pb-3 pt-1 sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:px-0 lg:pt-0">
          <div className="flex gap-2">
            <SearchInput
              ref={searchRef}
              className="min-w-0 flex-1"
              aria-label="Search products by name, SKU or barcode"
              placeholder="Search, or scan a barcode"
              value={search}
              onChange={setSearch}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void onSearchEnter();
                }
              }}
            />
            <Button
              variant="secondary"
              className="shrink-0"
              onClick={() => {
                setScanFeedback(null);
                setScanOpen(true);
              }}
            >
              <ScanLine /> <span className="hidden sm:inline">Scan</span>
              <span className="sr-only sm:hidden">Scan with camera</span>
            </Button>
          </div>
          <FilterChips
            label="Category"
            value={categoryId}
            onChange={setCategoryId}
            options={[{ value: "all", label: "All items" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
          />
        </div>

        <div className="min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
          {loadError && (
            <Alert tone="danger" title="Could not load products" onRetry={() => fetchProducts(1)} className="mb-3">
              Check your connection and try again.
            </Alert>
          )}

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-32 rounded-lg" />
              ))}
            </div>
          ) : products.length === 0 && !loadError ? (
            <EmptyState
              icon={<ShoppingCart />}
              title={debouncedSearch || categoryId !== "all" ? "No products match" : "No products yet"}
              hint={
                debouncedSearch || categoryId !== "all"
                  ? "Try a different name, or clear the search."
                  : "Add products under Products, then they will show up here."
              }
              action={
                (debouncedSearch || categoryId !== "all") && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearch("");
                      setCategoryId("all");
                    }}
                  >
                    Clear search
                  </Button>
                )
              }
            />
          ) : (
            <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 ${fetching ? "opacity-70" : ""}`}>
              {products.map((p) => (
                <ProductCard key={p.id} product={p} inCart={inCart(p.id)} flash={flashId === p.id} onAdd={onCardTap} />
              ))}
            </div>
          )}

          {hasMore && (
            <div className="py-4 text-center">
              <Button variant="secondary" loading={fetching} onClick={() => fetchProducts(page + 1)}>
                Show {Math.min(PAGE_SIZE, total - products.length)} more
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Cart column (laptops) */}
      <aside
        aria-label="Cart"
        className="hidden min-h-0 flex-col rounded-lg border border-border bg-surface shadow-card lg:flex"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="font-display text-xl font-bold">Cart</h2>
          {hasItems && (
            <Button variant="ghost" size="sm" onClick={() => setClearOpen(true)}>
              <Trash2 /> Clear
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          <CartLines lines={cart.lines} onQuantity={cart.setQuantity} onRemove={removeLine} />
        </div>
        <div className="border-t border-border p-4">{cartFooter}</div>
      </aside>

      {/* Phones and tablets */}
      <ChargeBar
        itemCount={cart.itemCount}
        subtotal={cart.subtotal}
        onOpenCart={() => setCartOpen(true)}
        onCharge={openPayment}
      />
      <Sheet
        open={cartOpen}
        onOpenChange={setCartOpen}
        title="Cart"
        footer={cartFooter}
      >
        {hasItems && (
          <div className="mb-1 flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setClearOpen(true)}>
              <Trash2 /> Clear cart
            </Button>
          </div>
        )}
        <CartLines lines={cart.lines} onQuantity={cart.setQuantity} onRemove={removeLine} />
      </Sheet>

      <PaymentModal
        open={payOpen}
        onOpenChange={setPayOpen}
        subtotal={cart.subtotal}
        itemCount={cart.itemCount}
        submitting={submitting}
        onConfirm={checkout}
        canCredit={canCredit}
      />

      <SaleDoneModal
        sale={lastSale}
        onNewSale={newSale}
        onPrint={() => {
          setReceiptSale(lastSale);
          newSale();
        }}
      />

      {receiptSale && <PrintReceiptModal sale={receiptSale} onClose={() => setReceiptSale(null)} />}

      <BarcodeScanner open={scanOpen} onClose={() => setScanOpen(false)} onScan={onScannerCode} feedback={scanFeedback} />

      <ConfirmDialog
        open={clearOpen}
        title="Clear the cart?"
        message="All items will be taken out of this sale."
        confirmLabel="Clear cart"
        onCancel={() => setClearOpen(false)}
        onConfirm={() => {
          cart.clear();
          setClearOpen(false);
          setCartOpen(false);
        }}
      />
    </div>
  );
}
