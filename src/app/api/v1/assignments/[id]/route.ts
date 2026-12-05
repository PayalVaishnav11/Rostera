import { AppRole } from "@prisma/client";
import { apiJson, forbidden, isRole, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: Context) {
  return withApiUser(request, async (user) => {

    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();

    const { id } = await context.params;
    
    await prisma.assignment.delete({ where: { id } });
    revalidatePath("/setup");
    revalidatePath("/roster");
    return apiJson({ data: { id, deleted: true } });
  });
}
