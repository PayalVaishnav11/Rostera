import { AppRole } from "@prisma/client";
import { apiJson, forbidden, isRole, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    return apiJson({ data: await prisma.process.findMany({ orderBy: { name: "asc" } }) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const name = requiredString(body, "name");
    const code = requiredString(body, "code").toUpperCase();
    return apiJson({ data: await prisma.process.upsert({ where: { code }, create: { name, code }, update: { name } }) }, 201);
  });
}
