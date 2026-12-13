
import { AppRole } from "@prisma/client";

import {
    apiJson,
    forbidden,
    isRole,
    withApiUser,
} from "@/lib/api/http";

// --------------------------------------------------
// GET: CURRENT AUTHENTICATED USER
// --------------------------------------------------

export function GET(request: Request) {
    return withApiUser(request, async (user) => {
        if (
            !isRole(
                user.role,
                AppRole.ADMIN,
                AppRole.POD_LEAD,
                AppRole.EMPLOYEE,
            )
        ) {
            return forbidden();
        }

        return apiJson({
            data: {
                id: user.id,
                email: user.email,
                name: user.name,
                role: user.role,
                workspaceId: user.workspaceId,
                membershipId: user.membershipId,
                employeeId: user.employeeId,
            },
        });
    });
}
