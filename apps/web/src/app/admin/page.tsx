"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { getAdminDashboard, type AdminDashboard } from "@/lib/admin-api";

type StatKey = keyof Pick<
  AdminDashboard,
  "totalUsers" | "totalTasks" | "completedTasks" | "pendingTasks"
>;

const statsConfig: {
  key: StatKey;
  title: string;
  icon: string;
  color: string;
}[] = [
  {
    key: "totalUsers",
    title: "Total Users",
    icon: "👥",
    color: "bg-blue-50 text-blue-700",
  },
  {
    key: "totalTasks",
    title: "Total Tasks",
    icon: "📋",
    color: "bg-purple-50 text-purple-700",
  },
  {
    key: "completedTasks",
    title: "Completed Tasks",
    icon: "✅",
    color: "bg-green-50 text-green-700",
  },
  {
    key: "pendingTasks",
    title: "Pending Tasks",
    icon: "⏳",
    color: "bg-orange-50 text-orange-700",
  },
];

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
      {[1, 2, 3, 4].map((item) => (
        <div key={item} className="h-32 animate-pulse rounded-xl bg-slate-200" />
      ))}
    </div>
  );
}

export default function AdminPage() {
  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: getAdminDashboard,
  });

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="flex min-h-screen">
        {/* Main Content */}
        <div className="min-w-0 flex-1">
          <header className="flex flex-wrap items-center justify-between gap-4 border-b bg-white px-8 py-5">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
              <p className="mt-1 text-sm text-slate-500">Manage your Task Manager application</p>
            </div>

            <div className="flex items-center gap-3">
              {isFetching && <span className="text-xs text-slate-500">Updating...</span>}

              <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
                Administrator
              </span>
            </div>
          </header>

          <div className="p-6 md:p-8">
            {/* Error State */}
            {isError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-5">
                <h2 className="font-semibold text-red-700">Failed to load dashboard</h2>

                <p className="mt-2 text-sm text-red-600">{error.message}</p>

                <button
                  onClick={() => refetch()}
                  className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
                >
                  Retry
                </button>
              </div>
            )}

            {/* Dashboard Data */}
            {!isError && (
              <>
                <section>
                  <h2 className="mb-5 text-lg font-semibold text-slate-800">Overview</h2>

                  {isPending ? (
                    <DashboardSkeleton />
                  ) : (
                    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                      {statsConfig.map((stat) => (
                        <div
                          key={stat.key}
                          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                        >
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-slate-500">{stat.title}</p>

                            <span className={`rounded-lg p-2 text-xl ${stat.color}`}>
                              {stat.icon}
                            </span>
                          </div>

                          <p className="mt-4 text-3xl font-bold text-slate-900">{data[stat.key]}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Recent Users */}
                <section className="mt-10 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="mb-5 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-800">Recent Users</h2>

                    <Link
                      href="/admin/users"
                      className="text-sm font-medium text-blue-600 hover:underline"
                    >
                      View all
                    </Link>
                  </div>

                  {isPending ? (
                    <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
                  ) : data.recentUsers.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">No users found.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b text-slate-500">
                            <th className="px-4 py-3">Username</th>
                            <th className="px-4 py-3">Email</th>
                            <th className="px-4 py-3">Role</th>
                            <th className="px-4 py-3">Joined</th>
                          </tr>
                        </thead>

                        <tbody>
                          {data.recentUsers.map((user) => (
                            <tr key={user.id} className="border-b last:border-0">
                              <td className="px-4 py-4 font-medium text-slate-800">
                                {user.username}
                              </td>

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

                              <td className="px-4 py-4 text-slate-600">
                                {formatDate(user.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Recent Tasks */}
                <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                  <h2 className="mb-5 text-lg font-semibold text-slate-800">Recent Tasks</h2>

                  {isPending ? (
                    <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
                  ) : data.recentTasks.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">No tasks found.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b text-slate-500">
                            <th className="px-4 py-3">Task</th>
                            <th className="px-4 py-3">Owner</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Created</th>
                          </tr>
                        </thead>

                        <tbody>
                          {data.recentTasks.map((task) => (
                            <tr key={task.id} className="border-b last:border-0">
                              <td className="px-4 py-4 font-medium text-slate-800">{task.title}</td>

                              <td className="px-4 py-4 text-slate-600">{task.user.username}</td>

                              <td className="px-4 py-4">
                                <span
                                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                    task.completed
                                      ? "bg-green-100 text-green-700"
                                      : "bg-orange-100 text-orange-700"
                                  }`}
                                >
                                  {task.completed ? "Completed" : "Pending"}
                                </span>
                              </td>

                              <td className="px-4 py-4 text-slate-600">
                                {formatDate(task.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
