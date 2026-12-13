
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { AppRole } from "@prisma/client";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  getUser: vi.fn(),
  appUserFindUnique: vi.fn(),
  appUserCreate: vi.fn(),
  workspaceMembershipFindMany: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mocks.auth,
  clerkClient: vi.fn(async () => ({
    users: {
      getUser: mocks.getUser,
    },
  })),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    appUser: {
      findUnique: mocks.appUserFindUnique,
      create: mocks.appUserCreate,
    },
    workspaceMembership: {
      findMany: mocks.workspaceMembershipFindMany,
    },
  },
}));

import {
  resolveAppUser,
  resolveAppUserByClerkId,
} from "./access";

const clerkIdentity = {
  primaryEmailAddressId: "email-1",
  firstName: "Payal",
  lastName: "Vaishnav",
  emailAddresses: [
    {
      id: "email-1",
      emailAddress: "Payal@Example.com",
      verification: {
        status: "verified",
      },
    },
  ],
};

const appUser = {
  id: "app-user-1",
  clerkUserId: "clerk-user-1",
  email: "payal@example.com",
  name: "Payal Vaishnav",
  isActive: true,
};

function membership(role: AppRole) {
  return {
    id: "membership-1",
    workspaceId: "workspace-1",
    role,
    employeeId: "employee-1",
    workspace: {
      id: "workspace-1",
      status: "ACTIVE",
    },
    employee: {
      id: "employee-1",
      name: "Payal Vaishnav",
      podId: "pod-1",
      ledPods: [],
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.resetAllMocks();
});

describe("AppUser provisioning and workspace membership", () => {
  it("creates a new AppUser from a verified Clerk identity", async () => {
    mocks.appUserFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);

    mocks.getUser.mockResolvedValue(clerkIdentity);

    mocks.appUserCreate.mockResolvedValue(appUser);

    mocks.workspaceMembershipFindMany.mockResolvedValue([
      membership(AppRole.ADMIN),
    ]);

    const user = await resolveAppUserByClerkId(
      "clerk-user-1",
    );

    expect(mocks.appUserCreate).toHaveBeenCalledWith({
      data: {
        clerkUserId: "clerk-user-1",
        email: "payal@example.com",
        name: "Payal Vaishnav",
      },
    });

    expect(user).toMatchObject({
      id: "app-user-1",
      clerkUserId: "clerk-user-1",
      email: "payal@example.com",
      workspaceId: "workspace-1",
      role: AppRole.ADMIN,
    });
  });

  it("uses the existing AppUser without changing its identity", async () => {
    mocks.appUserFindUnique.mockResolvedValue(appUser);

    mocks.workspaceMembershipFindMany.mockResolvedValue([
      membership(AppRole.EMPLOYEE),
    ]);

    const user = await resolveAppUserByClerkId(
      "clerk-user-1",
    );

    expect(mocks.appUserCreate).not.toHaveBeenCalled();

    expect(mocks.workspaceMembershipFindMany).toHaveBeenCalled();

    expect(user?.role).toBe(AppRole.EMPLOYEE);
  });

  it("rejects users whose primary email is not verified", async () => {
    mocks.appUserFindUnique.mockResolvedValueOnce(null);

    mocks.getUser.mockResolvedValue({
      ...clerkIdentity,
      emailAddresses: [
        {
          id: "email-1",
          emailAddress: "unverified@example.com",
          verification: {
            status: "unverified",
          },
        },
      ],
    });

    const user = await resolveAppUserByClerkId(
      "clerk-unverified",
    );

    expect(user).toBeNull();

    expect(mocks.appUserCreate).not.toHaveBeenCalled();

    expect(
      mocks.workspaceMembershipFindMany,
    ).not.toHaveBeenCalled();
  });

  it("does not automatically attach an existing email to another Clerk identity", async () => {
    mocks.appUserFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "existing-app-user",
        clerkUserId: "another-clerk-user",
        email: "payal@example.com",
        isActive: true,
      });

    mocks.getUser.mockResolvedValue(clerkIdentity);

    const user = await resolveAppUserByClerkId(
      "clerk-new-user",
    );

    expect(user).toBeNull();

    expect(mocks.appUserCreate).not.toHaveBeenCalled();

    expect(
      mocks.workspaceMembershipFindMany,
    ).not.toHaveBeenCalled();
  });

  it("does not resolve an inactive AppUser", async () => {
    mocks.appUserFindUnique.mockResolvedValue({
      ...appUser,
      isActive: false,
    });

    const user = await resolveAppUserByClerkId(
      "clerk-user-1",
    );

    expect(user).toBeNull();

    expect(
      mocks.workspaceMembershipFindMany,
    ).not.toHaveBeenCalled();
  });

  it("does not guess when a user has multiple active workspace memberships", async () => {
    mocks.appUserFindUnique.mockResolvedValue(appUser);

    mocks.workspaceMembershipFindMany.mockResolvedValue([
      membership(AppRole.ADMIN),
      {
        ...membership(AppRole.EMPLOYEE),
        id: "membership-2",
        workspaceId: "workspace-2",
        workspace: {
          id: "workspace-2",
          status: "ACTIVE",
        },
      },
    ]);

    const user = await resolveAppUserByClerkId(
      "clerk-user-1",
    );

    expect(user).toBeNull();
  });

  it("returns null when the user has no active workspace membership", async () => {
    mocks.appUserFindUnique.mockResolvedValue(appUser);

    mocks.workspaceMembershipFindMany.mockResolvedValue([]);

    const user = await resolveAppUserByClerkId(
      "clerk-user-1",
    );

    expect(user).toBeNull();
  });

  it("resolves the current Clerk session through auth()", async () => {
    mocks.auth.mockResolvedValue({
      userId: "clerk-user-1",
    });

    mocks.appUserFindUnique.mockResolvedValue(appUser);

    mocks.workspaceMembershipFindMany.mockResolvedValue([
      membership(AppRole.ADMIN),
    ]);

    const user = await resolveAppUser();

    expect(mocks.auth).toHaveBeenCalled();

    expect(user?.workspaceId).toBe("workspace-1");

    expect(user?.role).toBe(AppRole.ADMIN);
  });
});
