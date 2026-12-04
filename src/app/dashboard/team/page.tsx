"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usersApi, type TeamUser } from "@/lib/api/users.api";
import { locationsApi } from "@/lib/api";
import { useBusiness } from "@/hooks/useBusiness";
import type { Location } from "@/types";
import { formatDateTime, label, ROLE_HINTS, ROLE_LABELS } from "@/lib/format";
import { getApiError } from "@/lib/utils";
import type { User } from "@/types";
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  Modal,
  PageHeader,
  PasswordInput,
  Select,
  Skeleton,
  useToast,
} from "@/components/ui";

type Role = User["role"];
const ROLES: Role[] = ["TECHNICIAN", "MANAGER", "OWNER"];

type Pending = { user: TeamUser; changes: { role?: Role; isActive?: boolean }; title: string; message: string; confirm: string };

export default function TeamPage() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const { isDistribution } = useBusiness();
  const [locations, setLocations] = useState<Location[]>([]);
  useEffect(() => {
    if (isDistribution) locationsApi.getAll().then((l) => setLocations(l.filter((x) => x.isActive))).catch(() => undefined);
  }, [isDistribution]);
  const setLocation = async (u: TeamUser, locationId: string) => {
    try {
      await usersApi.update(u.id, { locationId: locationId || null });
      toast.success(locationId ? `${u.name} now works at ${locations.find((l) => l.id === locationId)?.name}` : `${u.name} can work at any location`);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const load = useCallback(async () => {
    setError("");
    try {
      setUsers(await usersApi.list());
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && user.role !== "OWNER") {
      router.replace("/dashboard");
      return;
    }
    if (user) load();
  }, [user, router, load]);

  const apply = async () => {
    const p = pending;
    setPending(null);
    if (!p) return;
    try {
      await usersApi.update(p.user.id, p.changes);
      toast.success(`${p.user.name} updated`);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const askRole = (u: TeamUser, role: Role) =>
    setPending({
      user: u,
      changes: { role },
      title: `Make ${u.name} a ${label(ROLE_LABELS, role).toLowerCase()}?`,
      message: ROLE_HINTS[role],
      confirm: "Change role",
    });

  const askActive = (u: TeamUser) =>
    setPending({
      user: u,
      changes: { isActive: !u.isActive },
      title: u.isActive ? `Stop ${u.name} signing in?` : `Let ${u.name} sign in again?`,
      message: u.isActive
        ? "Their sales and history stay. They just cannot use StockFlow until you turn them back on."
        : "They will be able to sign in with their existing password.",
      confirm: u.isActive ? "Turn off access" : "Turn on access",
    });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Team"
        description="Add staff and choose what each person can do."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus /> Add staff
          </Button>
        }
      />

      {error && (
        <Alert tone="danger" title="Could not load the team" onRetry={load}>
          {error}
        </Alert>
      )}

      {loading ? (
        <Skeleton className="h-48 rounded-lg" />
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {users.map((u) => {
              const self = u.id === user?.id;
              return (
                <li key={u.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold">
                      {u.name}
                      {self && <Badge tone="neutral">You</Badge>}
                      {!u.isActive && <Badge tone="warning">Access off</Badge>}
                    </p>
                    <p className="truncate text-muted-foreground">{u.email}</p>
                    <p className="text-sm text-muted-foreground">
                      Last signed in: {u.lastLogin ? formatDateTime(u.lastLogin) : "never"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap">
                    <Field label={`Role for ${u.name}`} hideLabel>
                      <Select value={u.role} disabled={self} onChange={(e) => askRole(u, e.target.value as Role)} className="w-40">
                        {ROLES.map((r) => (
                          <option key={r} value={r}>
                            {label(ROLE_LABELS, r)}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    {isDistribution && u.role !== "OWNER" && (
                      <Field label={`Location for ${u.name}`} hideLabel>
                        <Select value={u.locationId ?? ""} onChange={(e) => setLocation(u, e.target.value)} className="w-40">
                          <option value="">All locations</option>
                          {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                        </Select>
                      </Field>
                    )}
                    {!self && (
                      <Button variant={u.isActive ? "secondary" : "soft"} onClick={() => askActive(u)}>
                        {u.isActive ? "Turn off" : "Turn on"}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card className="p-4">
        <p className="font-semibold">What each role can do</p>
        <dl className="mt-2 space-y-1">
          {ROLES.map((r) => (
            <div key={r} className="sm:flex sm:gap-3">
              <dt className="w-28 shrink-0 font-medium">{label(ROLE_LABELS, r)}</dt>
              <dd className="text-muted-foreground">{ROLE_HINTS[r]}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {adding && (
        <AddStaff
          onClose={() => setAdding(false)}
          onDone={(name) => {
            setAdding(false);
            toast.success(`${name} added`);
            load();
          }}
        />
      )}

      <ConfirmDialog
        open={!!pending}
        title={pending?.title ?? ""}
        message={pending?.message ?? ""}
        confirmLabel={pending?.confirm}
        onConfirm={apply}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

function AddStaff({ onClose, onDone }: { onClose: () => void; onDone: (name: string) => void }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "TECHNICIAN" as Role });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const short = form.password.length > 0 && form.password.length < 8;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) return;
    setBusy(true);
    setError("");
    try {
      await usersApi.create({ ...form, name: form.name.trim(), email: form.email.trim() });
      onDone(form.name.trim());
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title="Add staff" description="They sign in with this email and password." size="md">
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="danger">{error}</Alert>}
        <Field label="Full name" required>
          <Input value={form.name} onChange={set("name")} required autoComplete="off" data-autofocus />
        </Field>
        <Field label="Email" required>
          <Input type="email" value={form.email} onChange={set("email")} required autoComplete="off" />
        </Field>
        <Field label="Temporary password" hint="At least 8 characters. Ask them to keep it private." error={short ? "Use at least 8 characters." : undefined} required>
          <PasswordInput value={form.password} onChange={set("password")} required autoComplete="new-password" />
        </Field>
        <Field label="Role" hint={ROLE_HINTS[form.role]}>
          <Select value={form.role} onChange={set("role")}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {label(ROLE_LABELS, r)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={form.password.length < 8}>
            Create account
          </Button>
        </div>
      </form>
    </Modal>
  );
}
