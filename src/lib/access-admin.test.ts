import { afterEach, describe, expect, it, vi } from "vitest";
import { AppRole } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getUser: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
  clerkClient: vi.fn(async () => ({
    users: { getUser: mocks.getUser },
  })),
}));

vi.mock("@/lib/db", () => ({
  prisma: {
    appUser: {
      findUnique: mocks.findUnique,
      create: mocks.create,
      update: mocks.update,
    },
  },
}));

import { resolveAppUser, resolveAppUserByClerkId } from "./access";

afterEach(() => vi.clearAllMocks());

describe("open Admin provisioning", () => {
  it("provisions any newly signed-up Clerk user with a verified email as ADMIN", async () => {
    mocks.auth.mockResolvedValue({ userId: "clerk_new" });
    mocks.findUnique.mockResolvedValue(null);
    mocks.getUser.mockResolvedValue({
      primaryEmailAddressId: "email_1",
      emailAddresses: [
        {
          id: "email_1",
          emailAddress: "Manager@Example.com",
          verification: { status: "verified" },
        },
      ],
    });
    mocks.create.mockResolvedValue({
      id: "app_1",
      clerkUserId: "clerk_new",
      email: "manager@example.com",
      role: AppRole.ADMIN,
      isActive: true,
      employeeId: null,
      employee: null,
    });

    const user = await resolveAppUser();

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          clerkUserId: "clerk_new",
          email: "manager@example.com",
          role: AppRole.ADMIN,
        },
      }),
    );
    expect(user?.role).toBe(AppRole.ADMIN);
  });

  it("upgrades an existing non-admin AppUser record to ADMIN on sign-in", async () => {
    mocks.findUnique.mockResolvedValue({
      id: "app_2",
      clerkUserId: "clerk_old",
      email: "user@example.com",
      role: AppRole.EMPLOYEE,
      isActive: true,
      employeeId: "emp_1",
      employee: null,
    });
    mocks.update.mockResolvedValue({
      id: "app_2",
      clerkUserId: "clerk_old",
      email: "user@example.com",
      role: AppRole.ADMIN,
      isActive: true,
      employeeId: "emp_1",
      employee: null,
    });

    const user = await resolveAppUserByClerkId("clerk_old");

    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "app_2" },
        data: { role: AppRole.ADMIN },
      }),
    );
    expect(user?.role).toBe(AppRole.ADMIN);
  });

  it("rejects users whose primary email is not verified", async () => {
    mocks.auth.mockResolvedValue({ userId: "clerk_unverified" });
    mocks.findUnique.mockResolvedValue(null);
    mocks.getUser.mockResolvedValue({
      primaryEmailAddressId: "email_1",
      emailAddresses: [
        {
          id: "email_1",
          emailAddress: "unverified@example.com",
          verification: { status: "unverified" },
        },
      ],
    });

    const user = await resolveAppUser();

    expect(user).toBeNull();
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
