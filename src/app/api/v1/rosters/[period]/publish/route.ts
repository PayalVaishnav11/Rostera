
import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  validMonth,
  withApiUser,
} from "@/lib/api/http";

import { publishRoster } from "@/lib/services/roster"

type Context = {
  params: Promise<{ period: string }>;
};

// --------------------------------------------------
// POST: PUBLISH ROSTER
// --------------------------------------------------

export async function POST(request: Request, context: Context) {
  return withApiUser(request, async (user) => {
    // Only workspace Admins can publish rosters.
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const { period } = await context.params;

    // Expected format: YYYY-MM
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      return badRequest("Invalid period. Use YYYY-MM format.");
    }

    const year = Number(period.slice(0, 4));
    const month = Number(period.slice(5, 7));

    if (!validMonth(year, month)) {
      return badRequest(
        "Period is outside the supported range.",
      );
    }

    // Service handles workspace-scoped publishing,
    // roster status validation and conflict checks.
    const roster = await publishRoster(
      user.workspaceId,
      year,
      month,
    );

    revalidatePath("/");
    revalidatePath("/roster");

    return apiJson({
      data: roster,
      message: "Roster published successfully.",
    });
  });
}
