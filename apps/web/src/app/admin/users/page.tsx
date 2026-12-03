"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getAdminUsers } from "@/lib/admin-api";

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function AdminUsersPage() {
  const [search, setSearch] = useState("");

  const {
    data: users,
    isPending,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: getAdminUsers,
  });

  const filteredUsers = useMemo(() => {
    if (!users) return [];

    const searchTerm = search.trim().toLowerCase();

    if (!searchTerm) return users;

    return users.filter(
      (user) =>
        user.username.toLowerCase().includes(searchTerm) ||
        user.email.toLowerCase().includes(searchTerm) ||
        user.role.toLowerCase().includes(searchTerm),
    );
  }, [users, search]);

  return (
    <main className="min-h-screen bg-slate-50 p-6 md:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link href="/admin" className="text-sm font-medium text-blue-600 hover:underline">
              ← Back to Dashboard
            </Link>

            <h1 className="mt-3 text-3xl font-bold text-slate-900">All Users</h1>

            <p className="mt-2 text-sm text-slate-500">
              View all registered users in your application.
            </p>
          </div>

          <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
            Administrator
          </span>
        </div>

        {/* Users Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Registered Users</h2>

              {!isPending && !isError && (
                <p className="mt-1 text-sm text-slate-500">
                  {filteredUsers.length} of {users.length} users
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search users..."
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm text-gray-900 placeholder:text-gray-500 shadow-sm outline-none transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-200"
              />

              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {isFetching ? "Refreshing..." : "Refresh"}
              </button>
            </div>
          </div>

          {/* Loading */}
          {isPending && (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="h-14 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          )}

          {/* Error */}
          {isError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-5">
              <p className="font-medium text-red-700">Failed to load users.</p>

              <p className="mt-2 text-sm text-red-600">{error.message}</p>

              <button
                onClick={() => refetch()}
                className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          )}

          {/* Empty */}
          {!isPending && !isError && filteredUsers.length === 0 && (
            <div className="py-12 text-center">
              <p className="font-medium text-slate-700">
                {search ? "No matching users found." : "No users registered yet."}
              </p>

              <p className="mt-2 text-sm text-slate-500">
                {search
                  ? "Try searching with a different username, email or role."
                  : "Registered users will appear here."}
              </p>
            </div>
          )}

          {/* Users Table */}
          {!isPending && !isError && filteredUsers.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="px-4 py-4 font-medium">ID</th>
                    <th className="px-4 py-4 font-medium">Username</th>
                    <th className="px-4 py-4 font-medium">Email</th>
                    <th className="px-4 py-4 font-medium">Role</th>
                    <th className="px-4 py-4 font-medium">Joined Date</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-slate-100 last:border-0 hover:bg-slate-50"
                    >
                      <td className="px-4 py-4 text-slate-600">{user.id}</td>

                      <td className="px-4 py-4 font-medium text-slate-800">{user.username}</td>

                      <td className="px-4 py-4 text-slate-600">{user.email}</td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            user.role === "admin"
                              ? "bg-purple-100 text-purple-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-slate-600">{formatDate(user.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
