import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import prisma from "../lib/prisma.js";
import { Role } from "../types/user.js";
import { env } from "../config/env.js";
interface JwtPayload {
  userId: number;
  username: string;
  role: Role;
}

function isJwtPayload(value: unknown): value is JwtPayload {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  if (!("userId" in value) || !("username" in value) || !("role" in value)) {
    return false;
  }

  return (
    typeof value.userId === "number" &&
    typeof value.username === "string" &&
    (value.role === "admin" || value.role === "user")
  );
}

function clearAuthCookie(res: Response) {
  res.clearCookie("token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  });
}
export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const decoded: unknown = jwt.verify(token, env.JWT_SECRET);

    if (!isJwtPayload(decoded)) {
      clearAuthCookie(res);

      return res.status(401).json({
        message: "Invalid token payload",
      });
    }

    const user = await prisma.user.findUnique({
      where: {
        id: decoded.userId,
      },
    });

    if (!user) {
      clearAuthCookie(res);

      return res.status(401).json({
        message: "User no longer exists",
      });
    }

    req.user = {
      userId: user.id,
      username: user.username,
      role: user.role as Role,
    };

    return next();
  } catch {
    clearAuthCookie(res);

    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }
}
