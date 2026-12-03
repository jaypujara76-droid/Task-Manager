import { z } from "zod";

import { env } from "./env";

const API_URL = `${env.NEXT_PUBLIC_API_URL}/api/v1`;

type ApiRequestOptions = RequestInit;
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiClient<T>(
  endpoint: string,
  schema: z.ZodType<T>,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { headers: customHeaders, ...requestOptions } = options;

  const headers = new Headers(customHeaders);

  if (requestOptions.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...requestOptions,
      credentials: "include",
      headers,
    });
  } catch {
    throw new ApiError("Cannot connect to the backend. Make sure the API server is running.", 0);
  }

  const responseText = await response.text();

  let data: unknown = null;

  if (responseText) {
    try {
      data = JSON.parse(responseText);
    } catch {
      throw new ApiError("The backend returned an invalid JSON response.", response.status);
    }
  }

  if (!response.ok) {
    // Automatically redirect when an authenticated request returns 401
    const isAuthEndpoint = ["/login", "/signup", "/logout"].includes(endpoint);

    if (response.status === 401 && typeof window !== "undefined" && !isAuthEndpoint) {
      const currentPath = window.location.pathname + window.location.search;

      const loginUrl = `/login?next=${encodeURIComponent(currentPath)}`;

      window.location.replace(loginUrl);
    }

    const errorData = z
      .object({
        message: z.string().optional(),
        details: z.unknown().optional(),
      })
      .safeParse(data);

    throw new ApiError(
      errorData.success && errorData.data.message
        ? errorData.data.message
        : `Request failed with status ${response.status}`,
      response.status,
      errorData.success ? errorData.data.details : undefined,
    );
  }

  // Runtime validation of the backend response
  const result = schema.safeParse(data);

  if (!result.success) {
    throw new ApiError(
      `Invalid API response: ${z.prettifyError(result.error)}`,
      response.status,
      result.error.issues,
    );
  }

  return result.data;
}
