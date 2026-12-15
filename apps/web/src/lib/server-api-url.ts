import "server-only";

import { env } from "./env";

const internalApiUrl = process.env.API_INTERNAL_URL;

if (internalApiUrl) {
  let url: URL;

  try {
    url = new URL(internalApiUrl);
  } catch {
    throw new Error("API_INTERNAL_URL must be a valid HTTP or HTTPS URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("API_INTERNAL_URL must be a valid HTTP or HTTPS URL");
  }
}

export const serverApiUrl = internalApiUrl ?? env.NEXT_PUBLIC_API_URL;
