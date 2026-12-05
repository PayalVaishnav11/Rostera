import { withApiUser, apiJson } from "@/lib/api-v1/http";

export function GET(request: Request) {
  return withApiUser(request, async (user) => apiJson({ data: { id: user.id, email: user.email, role: user.role, employeeId: user.employeeId } }));
}
