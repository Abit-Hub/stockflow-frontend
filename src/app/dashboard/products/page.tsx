"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { History, PackagePlus, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { useAuth } from "@/hooks/useAuth";
import { useBusiness } from "@/hooks/useBusiness";
import { PackQuantity } from "@/components/products/PackQuantity";
import { categoriesApi, productsApi, stockApi } from "@/lib/api";
import { formatDateTime, formatNaira, formatStock } from "@/lib/format";
import { cn, getApiError } from "@/lib/utils";
import type { Category, Product, ProductPriceEntry } from "@/types";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Field,
  FilterChips,
  IconButton,
  Input,
  Modal,
  MoneyInput,
  PageHeader,
  Pagination,
  SearchInput,
  SegmentedControl,
  Select,
  Textarea,
  useToast,
  type Column,
} from "@/components/ui";
import { Package } from "lucide-react";

const PAGE_SIZE = 20;

type Dialog =
  | { kind: "create" }
  | { kind: "edit"; product: Product }
  | { kind: "restock"; product: Product }
  | { kind: "adjust"; product: Product }
  | { kind: "prices"; product: Product }
  | { kind: "delete"; product: Product }
  | null;

export default function ProductsPage() {
  return (
    <Suspense>
      <Products />
    </Suspense>
  );
}

function StockBadge({ p }: { p: Product }) {
  if (p.quantity <= 0) return <Badge tone="danger">Out of stock</Badge>;
  if (p.quantity <= p.reorderLevel) return <Badge tone="warning">{formatStock(p.quantity, p.packsPerCarton)} left</Badge>;
  return <span className="tabular-nums">{formatStock(p.quantity, p.packsPerCarton)}</span>;
}

function Products() {
  const toast = useToast();
  const { user } = useAuth();
  const params = useSearchParams();
  const canManage = user?.role === "OWNER" || user?.role === "MANAGER";
  const { isDistribution } = useBusiness();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [stock, setStock] = useState<"all" | "low">(params.get("stock") === "low" ? "low" : "all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const debouncedSearch = useDebounce(search);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setFetching(true);
    setLoadError("");
    try {
      const res = await productsApi.getAll({
        isActive: true,
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch.trim() || undefined,
        categoryId: category === "all" ? undefined : category,
        lowStock: stock === "low" || undefined,
      });
      if (id !== requestId.current) return;
      setProducts(res.data.products);
      setTotal(res.data.pagination.total);
    } catch (err) {
      if (id === requestId.current) setLoadError(getApiError(err));
    } finally {
      if (id === requestId.current) {
        setFetching(false);
        setLoading(false);
      }
    }
  }, [page, debouncedSearch, category, stock]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    categoriesApi
      .getAll()
      .then((r) => setCategories(r.data.categories))
      .catch(() => toast.error("Could not load categories."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dashboard "Restock" links arrive as ?restock=<product id>
  const restockId = params.get("restock");
  useEffect(() => {
    if (!restockId || !canManage) return;
    productsApi
      .getById(restockId)
      .then((r) => setDialog({ kind: "restock", product: r.data.product }))
      .catch(() => toast.error("That product could not be found."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restockId, canManage]);

  const change = (apply: () => void) => {
    apply();
    setPage(1);
  };
  const done = (message?: string) => {
    setDialog(null);
    if (message) toast.success(message);
    load();
  };

  const actions = (p: Product) => (
    <div className="flex items-center gap-1">
      <Button variant="soft" size="sm" onClick={() => setDialog({ kind: "restock", product: p })}>
        <PackagePlus /> Restock
      </Button>
      <IconButton aria-label={`Count or write off ${p.name}`} onClick={() => setDialog({ kind: "adjust", product: p })}>
        <SlidersHorizontal />
      </IconButton>
      <IconButton aria-label={`Edit ${p.name}`} onClick={() => setDialog({ kind: "edit", product: p })}>
        <Pencil />
      </IconButton>
      <IconButton aria-label={`Delete ${p.name}`} onClick={() => setDialog({ kind: "delete", product: p })}>
        <Trash2 />
      </IconButton>
      <IconButton aria-label={`Price history of ${p.name}`} onClick={() => setDialog({ kind: "prices", product: p })}>
        <History />
      </IconButton>
    </div>
  );

  const columns: Column<Product>[] = [
    {
      key: "name",
      header: "Product",
      cell: (p) => (
        <div>
          <p className="font-semibold">{p.name}</p>
          <p className="text-sm text-muted-foreground">
            {p.sku} · {p.category.name}
          </p>
        </div>
      ),
    },
    { key: "cost", header: "Cost", align: "right", hidden: !canManage, cell: (p) => <span className="tabular-nums">{formatNaira(p.costPrice)}</span> },
    { key: "price", header: "Price", align: "right", cell: (p) => <span className="font-semibold tabular-nums">{formatNaira(p.sellingPrice)}</span> },
    { key: "stock", header: "In stock", align: "right", cell: (p) => <StockBadge p={p} /> },
    { key: "actions", header: "Actions", align: "right", hidden: !canManage, cell: actions },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description={canManage ? "What you sell, what it costs, and how much is left." : "What is in the shop and what it costs."}
        actions={
          canManage && (
            <Button onClick={() => setDialog({ kind: "create" })}>
              <Plus /> Add product
            </Button>
          )
        }
      />

      <Card className="space-y-3 p-4">
        <SearchInput
          className="sm:max-w-md"
          aria-label="Search products by name or SKU"
          placeholder="Search by name or SKU"
          value={search}
          onChange={(v) => change(() => setSearch(v))}
        />
        <FilterChips
          label="Category"
          value={category}
          onChange={(v) => change(() => setCategory(v))}
          options={[{ value: "all", label: "All categories" }, ...categories.map((c) => ({ value: c.id, label: c.name }))]}
        />
        <FilterChips
          label="Stock"
          value={stock}
          onChange={(v) => change(() => setStock(v))}
          options={[
            { value: "all", label: "All stock" },
            { value: "low", label: "Low or out of stock" },
          ]}
        />
      </Card>

      {loadError && (
        <Alert tone="danger" title="Could not load products" onRetry={load}>
          {loadError}
        </Alert>
      )}

      <Card className="overflow-hidden">
        <DataTable
          caption="Products"
          columns={columns}
          rows={products}
          rowKey={(p) => p.id}
          loading={loading}
          fetching={fetching}
          empty={
            <EmptyState
              icon={<Package />}
              title={debouncedSearch || category !== "all" || stock === "low" ? "No products match" : "No products yet"}
              hint={
                debouncedSearch || category !== "all" || stock === "low"
                  ? "Try a different search, or show all categories."
                  : canManage
                    ? "Add your first product to start selling."
                    : "A manager needs to add products first."
              }
              action={
                canManage && !debouncedSearch && category === "all" && stock === "all" ? (
                  <Button onClick={() => setDialog({ kind: "create" })}>
                    <Plus /> Add product
                  </Button>
                ) : undefined
              }
            />
          }
          card={(p) => (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {p.sku} · {p.category.name}
                  </p>
                </div>
                <p className="shrink-0 font-display text-lg font-extrabold tabular-nums">{formatNaira(p.sellingPrice)}</p>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5 text-sm">
                  <p>
                    <StockBadge p={p} />
                    {p.quantity > p.reorderLevel && <span className="text-muted-foreground"> in stock</span>}
                  </p>
                  {canManage && <p className="text-muted-foreground">Cost {formatNaira(p.costPrice)}</p>}
                </div>
                {canManage && actions(p)}
              </div>
            </div>
          )}
        />
        <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={setPage} disabled={fetching} />
      </Card>

      {dialog?.kind === "create" && <ProductForm categories={categories} distribution={isDistribution} onClose={() => setDialog(null)} onDone={() => done("Product added")} />}
      {dialog?.kind === "edit" && (
        <ProductForm product={dialog.product} categories={categories} distribution={isDistribution} onClose={() => setDialog(null)} onDone={() => done("Product updated")} />
      )}
      {dialog?.kind === "restock" && (
        <RestockForm product={dialog.product} onClose={() => setDialog(null)} onDone={(n) => done(`${dialog.product.name}: stock is now ${formatStock(n, dialog.product.packsPerCarton)}`)} />
      )}
      {dialog?.kind === "adjust" && (
        <AdjustForm product={dialog.product} onClose={() => setDialog(null)} onDone={(n) => done(`${dialog.product.name}: stock is now ${formatStock(n, dialog.product.packsPerCarton)}`)} />
      )}
      <ConfirmDialog
        open={dialog?.kind === "delete"}
        title={dialog?.kind === "delete" ? `Delete ${dialog.product.name}?` : ""}
        message={
          dialog?.kind === "delete"
            ? `It disappears from the till and the product list. Past sales and reports keep it.${dialog.product.quantity > 0 ? ` It still has ${dialog.product.quantity} packs in stock, which will no longer be counted as sellable.` : ""}`
            : ""
        }
        confirmLabel="Delete"
        onCancel={() => setDialog(null)}
        onConfirm={async () => {
          if (dialog?.kind !== "delete") return;
          const name = dialog.product.name;
          try {
            await productsApi.delete(dialog.product.id);
            done(`${name} deleted`);
          } catch (err) {
            setDialog(null);
            toast.error(getApiError(err));
          }
        }}
      />
      {dialog?.kind === "prices" && <PriceHistory product={dialog.product} onClose={() => setDialog(null)} />}
    </div>
  );
}

/* ---------- Add / edit ---------- */

function ProductForm({
  product,
  categories,
  distribution,
  onClose,
  onDone,
}: {
  product?: Product;
  categories: Category[];
  distribution: boolean;
  onClose: () => void;
  onDone: () => void;
}) {
  const editing = !!product;
  const [f, setF] = useState({
    name: product?.name ?? "",
    description: product?.description ?? "",
    categoryId: product?.category.id ?? "",
    costPrice: product?.costPrice ? String(Number(product.costPrice)) : "",
    sellingPrice: product ? String(Number(product.sellingPrice)) : "",
    quantity: "",
    reorderLevel: String(product?.reorderLevel ?? 5),
    packsPerCarton: product?.packsPerCarton ? String(product.packsPerCarton) : "",
    packWeightGrams: product?.packWeightGrams ? String(product.packWeightGrams) : "",
  });
  const ppc = Number(f.packsPerCarton) > 0 ? Number(f.packsPerCarton) : null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((s) => ({ ...s, [k]: e.target.value }));

  const cost = Number(f.costPrice);
  const price = Number(f.sellingPrice);
  const belowCost = f.costPrice !== "" && f.sellingPrice !== "" && price < cost;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const base = {
        name: f.name.trim(),
        description: f.description.trim() || undefined,
        categoryId: f.categoryId,
        costPrice: cost,
        sellingPrice: price,
        reorderLevel: Number(f.reorderLevel),
        // Only distribution businesses use cartons; leave retail products untouched
        ...(distribution || product?.packsPerCarton ? { packsPerCarton: ppc ?? (editing ? null : undefined) } : {}),
        ...(distribution || product?.packWeightGrams ? { packWeightGrams: Number(f.packWeightGrams) > 0 ? Number(f.packWeightGrams) : editing ? null : undefined } : {}),
      };
      if (editing) await productsApi.update(product.id, base);
      else await productsApi.create({ ...base, quantity: Number(f.quantity || 0) });
      onDone();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={editing ? "Edit product" : "Add product"} description={editing ? product.sku : "The SKU and barcode are made for you."} size="lg">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Product name" required>
          <Input value={f.name} onChange={set("name")} required maxLength={120} data-autofocus />
        </Field>
        <Field label="Category" required>
          <Select value={f.categoryId} onChange={set("categoryId")} required>
            <option value="">Choose a category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={distribution ? "Cost per pack" : "Cost price"} hint={distribution ? "What one pack costs you." : "What you pay per unit."} required>
            <MoneyInput value={f.costPrice} onChange={set("costPrice")} required />
          </Field>
          <Field
            label={distribution ? "Price per pack" : "Selling price"}
            required
            error={belowCost ? "This is lower than the cost price, so each sale loses money." : undefined}
          >
            <MoneyInput value={f.sellingPrice} onChange={set("sellingPrice")} required />
          </Field>
        </div>
        {(distribution || product?.packsPerCarton) && (
          <Field label="Packs in a carton" hint="Leave empty if this product is not counted by the carton.">
            <Input type="number" inputMode="numeric" min={1} step={1} value={f.packsPerCarton} onChange={set("packsPerCarton")} />
          </Field>
        )}
        {(distribution || product?.packWeightGrams) && (
          <Field label="Grams in one pack" hint="Used to share a production batch's cost across sizes.">
            <Input type="number" inputMode="numeric" min={1} step={1} value={f.packWeightGrams} onChange={set("packWeightGrams")} />
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {!editing && (
            <Field label="Starting stock" hint={ppc ? undefined : distribution ? "Packs on the shelf now." : "Units on the shelf now."}>
              <PackQuantity value={f.quantity} onChange={(v) => setF((s) => ({ ...s, quantity: v }))} packsPerCarton={ppc} />
            </Field>
          )}
          <Field label="Reorder level" hint="You are warned when stock falls to this.">
            <Input type="number" inputMode="numeric" min={0} step={1} value={f.reorderLevel} onChange={set("reorderLevel")} />
          </Field>
        </div>
        <Field label="Notes (optional)">
          <Textarea value={f.description} onChange={set("description")} rows={2} maxLength={300} />
        </Field>
        <FormButtons busy={busy} onClose={onClose} submit={editing ? "Save changes" : "Add product"} />
      </form>
    </Modal>
  );
}

function FormButtons({ busy, onClose, submit, disabled }: { busy: boolean; onClose: () => void; submit: string; disabled?: boolean }) {
  return (
    <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
      <Button variant="secondary" onClick={onClose} disabled={busy}>
        Cancel
      </Button>
      <Button type="submit" loading={busy} disabled={disabled}>
        {submit}
      </Button>
    </div>
  );
}

/* ---------- Restock ---------- */

function RestockForm({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: (newTotal: number) => void }) {
  const [quantity, setQuantity] = useState("");
  const [costPrice, setCostPrice] = useState(product.costPrice ? String(Number(product.costPrice)) : "");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const qty = Number(quantity);
  const valid = quantity !== "" && Number.isInteger(qty) && qty > 0;
  const newTotal = product.quantity + (valid ? qty : 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    setError("");
    try {
      await stockApi.restock({ productId: product.id, quantity: qty, costPrice: Number(costPrice), notes: notes.trim() || undefined });
      onDone(newTotal);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title="Restock" description={product.name} size="md">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label={product.packsPerCarton ? "Received" : "Units received"} required>
          <PackQuantity value={quantity} onChange={setQuantity} packsPerCarton={product.packsPerCarton} min={1} required autoFocus />
        </Field>
        <Field label={product.packsPerCarton ? "Cost price per pack" : "Cost price per unit"} hint="Update this if the supplier price changed." required>
          <MoneyInput value={costPrice} onChange={(e) => setCostPrice(e.target.value)} required />
        </Field>
        <Field label="Notes (optional)">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Supplier, invoice number" maxLength={200} />
        </Field>
        <p className="rounded-md bg-surface-2 px-3 py-2 tabular-nums" role="status">
          Stock: {formatStock(product.quantity, product.packsPerCarton)} → <strong className={cn(valid && "text-success-soft-foreground")}>{formatStock(newTotal, product.packsPerCarton)}</strong>
        </p>
        <FormButtons busy={busy} onClose={onClose} submit="Add to stock" disabled={!valid} />
      </form>
    </Modal>
  );
}

/* ---------- Count / write off ---------- */

const WRITE_OFF_REASONS = ["Damaged goods", "Expired", "Lost or stolen", "Used in-house", "Supplier return"];

function AdjustForm({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: (newTotal: number) => void }) {
  const [mode, setMode] = useState<"COUNT" | "WRITE_OFF">("COUNT");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState(WRITE_OFF_REASONS[0]);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const qty = quantity === "" ? null : Number(quantity);
  const valid = qty !== null && Number.isInteger(qty) && qty >= (mode === "COUNT" ? 0 : 1);
  const tooMany = mode === "WRITE_OFF" && qty !== null && qty > product.quantity;
  const newTotal = qty === null || !valid ? null : mode === "COUNT" ? qty : product.quantity - qty;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || tooMany || qty === null || newTotal === null) return;
    setBusy(true);
    setError("");
    try {
      await stockApi.adjust({
        productId: product.id,
        quantity: qty,
        type: mode === "COUNT" ? "ADJUSTMENT" : "OUT",
        reason: mode === "COUNT" ? "Stock count correction" : reason,
        notes: notes.trim() || undefined,
      });
      onDone(newTotal);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title="Count or write off" description={`${product.name} · ${formatStock(product.quantity, product.packsPerCarton)} in stock`} size="md">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <SegmentedControl
          label="What are you doing?"
          value={mode}
          onChange={(m) => {
            setMode(m);
            setQuantity("");
          }}
          options={[
            { value: "COUNT", label: "Stock count" },
            { value: "WRITE_OFF", label: "Write off" },
          ]}
        />
        <Field
          label={mode === "COUNT" ? "How many are on the shelf?" : "How many to remove?"}
          hint={mode === "COUNT" ? "Type what you counted. Stock is set to this number." : undefined}
          error={tooMany ? `You only have ${formatStock(product.quantity, product.packsPerCarton)}.` : undefined}
          required
        >
          <PackQuantity value={quantity} onChange={setQuantity} packsPerCarton={product.packsPerCarton} min={mode === "COUNT" ? 0 : 1} required autoFocus />
        </Field>
        {mode === "WRITE_OFF" && (
          <Field label="Reason">
            <Select value={reason} onChange={(e) => setReason(e.target.value)}>
              {WRITE_OFF_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Notes (optional)">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} />
        </Field>
        <p className="rounded-md bg-surface-2 px-3 py-2 tabular-nums" role="status">
          Stock: {formatStock(product.quantity, product.packsPerCarton)} → <strong>{newTotal === null ? "?" : formatStock(newTotal, product.packsPerCarton)}</strong>
        </p>
        <FormButtons busy={busy} onClose={onClose} submit={mode === "COUNT" ? "Save count" : "Write off"} disabled={!valid || tooMany} />
      </form>
    </Modal>
  );
}


/* ---------- Price history ---------- */

function PriceHistory({ product, onClose }: { product: Product; onClose: () => void }) {
  const [prices, setPrices] = useState<ProductPriceEntry[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    productsApi.getPrices(product.id).then(setPrices).catch((err) => setError(getApiError(err)));
  }, [product.id]);

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title="Price history" description={product.name} size="md">
      {error && <Alert tone="danger">{error}</Alert>}
      {!error && !prices && <p className="text-muted-foreground">Loading</p>}
      {prices && (
        <div>
          <p className="mb-3 text-muted-foreground">Sales already made keep the price they were sold at.</p>
          <table className="w-full text-left">
            <caption className="sr-only">Prices over time</caption>
            <thead>
              <tr className="border-b border-border text-sm text-muted-foreground">
                <th scope="col" className="py-2 font-medium">From</th>
                <th scope="col" className="py-2 text-right font-medium">Price</th>
                <th scope="col" className="py-2 text-right font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {prices.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-0">
                  <td className="py-2">{formatDateTime(p.effectiveFrom)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{formatNaira(p.sellingPrice)}</td>
                  <td className="py-2 text-right tabular-nums">{formatNaira(p.costPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
