import { z } from "zod";
import { apiClient } from "./api-client";

// Signup response
const signupResponseSchema = z.object({
  message: z.string(),
  user: z.object({
    id: z.number(),
    username: z.string(),
    email: z.string(),
    role: z.enum(["admin", "user"]),
  }),
});

// Login response
const loginResponseSchema = z.object({
  message: z.string(),
  user: z.object({
    id: z.number(),
    username: z.string(),
    email: z.string(),
    role: z.enum(["admin", "user"]),
  }),
});

// Logout response
const logoutResponseSchema = z.object({
  message: z.string(),
});

export type AuthUser = z.infer<typeof loginResponseSchema>["user"];

// Signup
export async function signup(input: { username: string; email: string; password: string }) {
  return apiClient("/signup", signupResponseSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// Login
export async function login(input: { username: string; password: string }) {
  return apiClient("/login", loginResponseSchema, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// Logout
export async function logout() {
  return apiClient("/logout", logoutResponseSchema, {
    method: "POST",
  });
}
