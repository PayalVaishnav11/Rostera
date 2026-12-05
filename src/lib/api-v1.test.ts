import { afterEach, describe, expect, it, vi } from "vitest";
import { AppRole } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  resolveAppUserByClerkId: vi.fn(),
  verifyToken: vi.fn(),
  employeeCreate: vi.fn(),
}));

vi.mock("@clerk/backend", () => ({ verifyToken: mocks.verifyToken }));
vi.mock("@/lib/access", () => ({
  canAccessEmployee: vi.fn((user, employee) => user.role === AppRole.ADMIN || user.employeeId === employee.id),
  resolveAppUserByClerkId: mocks.resolveAppUserByClerkId,
}));
vi.mock("@/lib/db", () => ({ prisma: { employee: { create: mocks.employeeCreate } } }));

import { GET as getOpenApi } from "@/app/api/v1/openapi.json/route";
import { GET as getEmployees } from "@/app/api/v1/employees/route";
import { POST as createEmployee } from "@/app/api/v1/employees/route";
import { withApiUser } from "@/lib/api-v1/http";

afterEach(() => vi.clearAllMocks());

describe("resource REST routes and shared auth", () => {
  it("returns JSON 401 when the Bearer token is missing", async () => {
    const response = await getEmployees(new Request("http://localhost/api/v1/employees"));
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { message: expect.stringContaining("Authorization: Bearer") } });
    expect(mocks.verifyToken).not.toHaveBeenCalled();
  });

  it("serves the OpenAPI definition without auth", async () => {
    const response = getOpenApi();
    expect(response.status).toBe(200);
    expect((await response.json()).openapi).toBe("3.1.0");
  });

  it("returns JSON 403 when an employee calls the admin-only employee POST route", async () => {
    mocks.verifyToken.mockResolvedValue({ sub: "clerk_employee" });
    mocks.resolveAppUserByClerkId.mockResolvedValue({ id: "app-user", role: AppRole.EMPLOYEE, employeeId: "employee-1", employee: null });
    const response = await createEmployee(new Request("http://localhost/api/v1/employees", {
      method: "POST",
      headers: { authorization: "Bearer valid-test-token", "content-type": "application/json" },
      body: JSON.stringify({ name: "Blocked" }),
    }));
    expect(response.status).toBe(403);
    expect(mocks.employeeCreate).not.toHaveBeenCalled();
  });

  it("resolves a valid Clerk Bearer token to its DataStraw app role", async () => {
    mocks.verifyToken.mockResolvedValue({ sub: "clerk_admin" });
    mocks.resolveAppUserByClerkId.mockResolvedValue({ id: "admin", role: AppRole.ADMIN });
    const response = await withApiUser(new Request("http://localhost/api/v1/me", { headers: { authorization: "Bearer valid-token" } }), async (user) => Response.json({ role: user.role }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ role: AppRole.ADMIN });
  });
});
