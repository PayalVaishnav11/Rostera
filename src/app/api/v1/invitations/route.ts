import { clerkClient } from "@clerk/nextjs/server";
import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { apiJson, badRequest, conflict, forbidden, isRole, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const email = requiredString(body, "email").toLowerCase();
    const role = body.role;
    if (!/^\S+@\S+\.\S+$/.test(email)) return badRequest("email is invalid.");
    if (!Object.values(AppRole).includes(role as AppRole)) return badRequest("role is invalid.");
    const employeeId = typeof body.employeeId === "string" && body.employeeId ? body.employeeId : null;
    if (role !== AppRole.ADMIN && !employeeId) return badRequest("employeeId is required for pod lead and employee roles.");

    if (role === AppRole.POD_LEAD) {
      const employee = await prisma.employee.findUnique({ where: { id: employeeId! }, select: { podId: true } });
      const leadPod = await prisma.pod.findFirst({ where: { leadId: employeeId! } });
      if (!employee || !leadPod || leadPod.id !== employee.podId) return badRequest("Selected employee must lead their pod.");
    }

    const existing = await prisma.appUser.findUnique({ where: { email } });
    if (existing?.clerkUserId) return conflict("Account already exists.");
    if (employeeId) {
      const linked = await prisma.appUser.findFirst({ where: { employeeId, NOT: { email } } });
      if (linked) return conflict("Employee is already linked to another account.");
    }

    const account = existing
      ? await prisma.appUser.update({ where: { id: existing.id }, data: { role: role as AppRole, employeeId, isActive: true } })
      : await prisma.appUser.create({ data: { email, role: role as AppRole, employeeId } });
    try {
      const client = await clerkClient();
      await client.invitations.createInvitation({ emailAddress: email, redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/sign-up`, ignoreExisting: true });
    } catch (error) {
      if (!existing) await prisma.appUser.delete({ where: { id: account.id } });
      throw error;
    }

    revalidatePath("/setup");
    return apiJson({ data: { id: account.id, email, role, employeeId, status: "INVITATION_PENDING" } }, 201);
  });
}
