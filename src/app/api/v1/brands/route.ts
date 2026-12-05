import { AppRole } from "@prisma/client";
import { apiJson, forbidden, isRole, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    return apiJson({ data: await prisma.brand.findMany({ orderBy: { name: "asc" } }) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    return apiJson({ data: await prisma.brand.create({ data: { name: requiredString(body, "name") } }) }, 201);
  });
}
