"use server";

import { revalidateTag, updateTag } from "next/cache";

import { getSession } from "@/lib/auth";
import { CACHE_DEMO_TAG } from "@/lib/cache-demo";

async function requireAdmin() {
  const user = await getSession();

  if (!user || user.role !== "admin") {
    throw new Error("You are not authorized to invalidate this cache.");
  }
}

export async function revalidateDashboardCache() {
  await requireAdmin();

  revalidateTag(CACHE_DEMO_TAG, "max");
}

export async function expireDashboardCache() {
  await requireAdmin();

  updateTag(CACHE_DEMO_TAG);
}
