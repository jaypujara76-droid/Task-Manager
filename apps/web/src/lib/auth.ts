import "server-only";

import { cookies } from "next/headers";
import { serverApiUrl } from "./server-api-url";

const API_URL = `${serverApiUrl}/api/v1`;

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
