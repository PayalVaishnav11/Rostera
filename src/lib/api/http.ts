import { verifyToken } from "@clerk/backend";
import { AppRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { resolveAppUserByClerkId, type AuthenticatedAppUser } from "@/lib/auth/access";

export const apiJson = (body: unknown, status = 200) => NextResponse.json(body, { status });

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function badRequest(message: string): never {
  throw new ApiError(message, 400);
}

export function forbidden(message = "You do not have permission to perform this operation.") {
  return apiJson({ error: { message } }, 403);
}

export function notFound(message = "The requested resource was not found.") {
  return apiJson({ error: { message } }, 404);
}

export function conflict(message: string) {
  return apiJson({ error: { message } }, 409);
}

export function isRole(role: AppRole, ...allowed: AppRole[]) {
  return allowed.includes(role);
}


export function currentLeadPodIds(user: AuthenticatedAppUser): string[] {
  if (user.role !== AppRole.POD_LEAD) {
    return [];
  }

  return user.employee?.ledPods.map((pod) => pod.id) ?? [];
}


export function errorResponse(error: unknown) {
  if (error instanceof ApiError) return apiJson({ error: { message: error.message } }, error.status);
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  if (code === "P2002") return conflict("A record with these values already exists.");
  if (code === "P2025") return notFound();
  console.error("REST API request failed", error);
  return apiJson({ error: { message: "Internal server error." } }, 500);
}


export async function withApiUser(
  request: Request,
  handler: (user: AuthenticatedAppUser) => Promise<Response>,
): Promise<Response> {
  const authorization = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);

  if (!match) {
    return apiJson(
      {
        error: {
          message:
            "Send a Clerk session token using Authorization: Bearer <token>.",
        },
      },
      401,
    );
  }

  const secretKey = process.env.CLERK_SECRET_KEY;

  if (!secretKey) {
    console.error("CLERK_SECRET_KEY is not configured.");

    return apiJson(
      { error: { message: "Authentication service is unavailable." } },
      503,
    );
  }

  // 1. Verify the Clerk token.
  let claims;

  try {
    claims = await verifyToken(match[1], { secretKey });
  } catch {
    return apiJson(
      { error: { message: "Clerk session token is invalid or expired." } },
      401,
    );
  }

  if (typeof claims.sub !== "string" || !claims.sub) {
    return apiJson(
      { error: { message: "Invalid Clerk session token." } },
      401,
    );
  }

  // 2. Resolve the authenticated Rostera user.
  // Application/database failures must not be treated as token failures.
  try {
    const user = await resolveAppUserByClerkId(claims.sub);

    if (!user) {
      return apiJson(
        {
          error: {
            message:
              "This Clerk user has no active Rostera account mapping.",
          },
        },
        403,
      );
    }

    return await handler(user);
  } catch (error) {
    return errorResponse(error);
  }
}


export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    return badRequest("Request body must be valid JSON.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return badRequest("Request body must be a JSON object.");
  return value as Record<string, unknown>;
}


export function requiredString(
  body: Record<string, unknown>,
  key: string,
  maxLength?: number,
): string {
  const value = body[key];

  if (typeof value !== "string" || !value.trim()) {
    return badRequest(`${key} is required.`);
  }

  const normalized = value.trim();

  if (maxLength !== undefined && normalized.length > maxLength) {
    return badRequest(
      `${key} cannot exceed ${maxLength} characters.`,
    );
  }

  return normalized;
}


export function parseDate(value: unknown, key: string) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return badRequest(`${key} must use YYYY-MM-DD format.`);
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) return badRequest(`${key} is not a valid date.`);
  return parsed;
}

export function parseMonth(url: URL) {
  const year = Number(url.searchParams.get("year"));
  const month = Number(url.searchParams.get("month"));
  if (!validMonth(year, month)) return badRequest("Provide valid year and month query parameters.");
  return { year, month };
}

export function validMonth(year: number, month: number) {
  return (
    Number.isInteger(year) &&
    year >= 2020 &&
    year <= 2100 &&
    Number.isInteger(month) &&
    month >= 1 &&
    month <= 12
  );
}