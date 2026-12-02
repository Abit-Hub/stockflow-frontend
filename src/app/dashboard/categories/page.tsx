"use client";

import { useCallback, useEffect, useState } from "react";
import { Folder, Pencil, Plus, Trash2 } from "lucide-react";
import { categoriesApi } from "@/lib/api";
import { getApiError } from "@/lib/utils";
import { pluralize } from "@/lib/format";
import type { Category } from "@/types";
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Skeleton,
  useToast,
} from "@/components/ui";

export default function CategoriesPage() {
  const toast = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Category | "new" | null>(null);
  const [deleting, setDeleting] = useState<Category | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setCategories((await categoriesApi.getAll()).data.categories);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    const c = deleting;
    setDeleting(null);
    if (!c) return;
    try {
      await categoriesApi.delete(c.id);
      toast.success(`${c.name} deleted`);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Categories"
        description="Group your products so they are easy to find at the till."
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus /> Add category
          </Button>
        }
      />

      {error && (
        <Alert tone="danger" title="Could not load categories" onRetry={load}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Skeleton className="h-64 rounded-lg" />
      ) : categories.length === 0 && !error ? (
        <Card>
          <EmptyState
            icon={<Folder />}
            title="No categories yet"
            hint="Add one, like Drinks or Provisions, before adding products."
            action={
              <Button onClick={() => setEditing("new")}>
                <Plus /> Add category
              </Button>
            }
          />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {categories.map((c) => {
              const used = c._count.products > 0;
              return (
                <li key={c.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {pluralize(c._count.products, "product")} · code {c.code}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <IconButton aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                      <Pencil />
                    </IconButton>
                    <IconButton
                      aria-label={used ? `${c.name} cannot be deleted while it has products` : `Delete ${c.name}`}
                      title={used ? "Move or remove its products first" : "Delete"}
                      variant="danger-soft"
                      disabled={used}
                      onClick={() => setDeleting(c)}
                    >
                      <Trash2 />
                    </IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {editing && (
        <CategoryForm
          category={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Delete this category?"
        message={`"${deleting?.name}" will be removed. It has no products, so nothing else changes.`}
        confirmLabel="Delete category"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

/** Suggests a short uppercase code from the name, until the user types their own. */
const suggestCode = (name: string) => name.replace(/[^a-zA-Z]/g, "").slice(0, 4).toUpperCase();

function CategoryForm({ category, onClose, onDone }: { category?: Category; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(category?.name ?? "");
  const [code, setCode] = useState(category?.code ?? "");
  const [codeTouched, setCodeTouched] = useState(!!category);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const data = { name: name.trim(), code: code.trim() };
      if (category) await categoriesApi.update(category.id, data);
      else await categoriesApi.create(data);
      onDone();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={category ? "Edit category" : "Add category"} size="sm">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Name" required>
          <Input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!codeTouched) setCode(suggestCode(e.target.value));
            }}
            placeholder="e.g. Drinks"
            required
            maxLength={60}
            data-autofocus
          />
        </Field>
        <Field label="Code" hint="Letters only. Product SKUs start with it, like DRNK-001." required>
          <Input
            value={code}
            onChange={(e) => {
              setCodeTouched(true);
              setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""));
            }}
            required
            maxLength={10}
            autoCapitalize="characters"
          />
        </Field>
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!name.trim() || !code}>
            {category ? "Save changes" : "Add category"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
