
import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  readJsonObject,
  requiredString,
  withApiUser,
} from "@/lib/api/http";

import { prisma } from "@/lib/db/prisma";
import { createBrand } from "@/lib/services/brand-service";

// GET BRANDS
export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const brands = await prisma.brand.findMany({
      where: {
        workspaceId: user.workspaceId,
      },
      select: {
        id: true,
        name: true,
        isActive: true,
        createdAt: true,
        _count: {
          select: {
            processes: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    return apiJson({
      data: brands.map((brand) => ({
        id: brand.id,
        name: brand.name,
        isActive: brand.isActive,
        createdAt: brand.createdAt,
        brandProcessCount: brand._count.processes,
      })),
    });
  });
}

// CREATE BRAND
export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    let name: string;

    try {
      name = requiredString(body, "name", 120)
        .replace(/\s+/g, " ");
    } catch {
      return badRequest(
        "Brand name must contain between 1 and 120 characters.",
      );
    }

    if (!name) {
      return badRequest("Brand name is required.");
    }

    const brand = await createBrand({
      workspaceId: user.workspaceId,
      name,
    });

    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");

    return apiJson(
      {
        data: brand,
      },
      201,
    );
  });
}
