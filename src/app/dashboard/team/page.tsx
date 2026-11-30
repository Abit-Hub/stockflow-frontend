"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { usersApi, TeamUser } from "@/lib/api/users.api";
import { getApiError } from "@/lib/utils";
import { useToast } from "@/components/ui/Toast";
import { User } from "@/types";

const ROLES: User["role"][] = ["OWNER", "MANAGER", "TECHNICIAN"];

export default function TeamPage() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "TECHNICIAN" as User["role"] });

  const load = useCallback(async () => {
    try {
      setLoadError("");
      setUsers(await usersApi.list());
    } catch (err) {
      setLoadError(getApiError(err));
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

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }
    setSaving(true);
    try {
      await usersApi.create(form);
      toast.success(`${form.name} added`);
      setForm({ name: "", email: "", password: "", role: "TECHNICIAN" });
      setShowForm(false);
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const change = async (id: string, changes: { role?: User["role"]; isActive?: boolean }) => {
    try {
      await usersApi.update(id, changes);
      toast.success("Updated");
      await load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (loading) return <p className="text-gray-500">Loading team...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Team</h1>
          <p className="text-gray-600">Add staff and control what they can do.</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          <UserPlus className="h-4 w-4" /> Add staff
        </button>
      </div>

      {loadError && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-sm text-red-600">
          {loadError}{" "}
          <button className="underline" onClick={load}>Retry</button>
        </div>
      )}

      {showForm && (
        <form onSubmit={addUser} className="bg-white p-4 rounded-lg shadow mb-6 grid gap-3 sm:grid-cols-2">
          <input required placeholder="Full name" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded-md" />
          <input required type="email" placeholder="Email" value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded-md" />
          <input required type="password" placeholder="Temporary password (min 8)" value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="px-3 py-2 border border-gray-300 rounded-md" />
          <select value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as User["role"] })}
            className="px-3 py-2 border border-gray-300 rounded-md">
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <div className="sm:col-span-2 flex gap-2">
            <button disabled={saving} className="px-4 py-2 bg-blue-600 text-white rounded-md disabled:bg-gray-400">
              {saving ? "Saving..." : "Create account"}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 border rounded-md">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-gray-600">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Last login</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users.map((u) => {
              const isSelf = u.id === user?.id;
              return (
                <tr key={u.id}>
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-900">{u.name}{isSelf && " (you)"}</p>
                    <p className="text-gray-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <select value={u.role} disabled={isSelf}
                      onChange={(e) => change(u.id, { role: e.target.value as User["role"] })}
                      aria-label={`Role for ${u.name}`}
                      className="px-2 py-1 border border-gray-300 rounded disabled:bg-gray-100">
                      {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.lastLogin ? new Date(u.lastLogin).toLocaleString() : "Never"}
                  </td>
                  <td className="px-4 py-3">
                    <button disabled={isSelf}
                      onClick={() => change(u.id, { isActive: !u.isActive })}
                      className={`px-2 py-1 rounded text-xs font-medium disabled:opacity-50 ${
                        u.isActive ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-600"
                      }`}>
                      {u.isActive ? "Active (click to deactivate)" : "Inactive (click to activate)"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
