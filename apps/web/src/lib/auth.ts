import "server-only";

import { cookies } from "next/headers";
import { env } from "./env";

const API_URL = `${env.NEXT_PUBLIC_API_URL}/api/v1`;

export async function getSession() {
  const cookieStore = await cookies();

  const token = cookieStore.get("token")?.value;

  if (!token) {
    return null;
  }

  try {
    const response = await fetch(`${API_URL}/me`, {
      method: "GET",
      headers: {
        Cookie: `token=${token}`,
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    return data.user;
  } catch {
    return null;
  }
}
