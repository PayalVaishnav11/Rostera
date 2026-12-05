import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    openapi: "3.1.0",
    info: { title: "DataStraw Roster API", version: "1.0.0", description: "Clerk Bearer-authenticated roster management API with role-scoped access." },
    servers: [{ url: "/api/v1" }],
    security: [{ clerkSession: [] }],
    components: { securitySchemes: { clerkSession: { type: "http", scheme: "bearer", bearerFormat: "Clerk session token" } } },
    paths: {
      "/me": { get: { summary: "Current account and role", responses: { "200": { description: "Account details" }, "401": { description: "Authentication required" } } } },
      "/pods": { get: { summary: "List pods in caller scope", responses: { "200": { description: "Pods" } } } },
      "/employees": { get: { summary: "List employees in caller scope", responses: { "200": { description: "Employees" } } }, post: { summary: "Create employee (admin)", responses: { "201": { description: "Created" }, "403": { description: "Forbidden" } } } },
      "/brands": { get: { summary: "List brands (admin)", responses: { "200": { description: "Brands" } } }, post: { summary: "Create brand (admin)", responses: { "201": { description: "Created" } } } },
      "/processes": { get: { summary: "List processes (admin)", responses: { "200": { description: "Processes" } } }, post: { summary: "Create process (admin)", responses: { "201": { description: "Created" } } } },
      "/brand-process-rules": { get: { summary: "List brand-process coverage rules (admin)", responses: { "200": { description: "Coverage rules" } } }, post: { summary: "Create or update a rule (admin)", responses: { "201": { description: "Saved" } } } },
      "/assignments": { get: { summary: "List assignments in caller scope", responses: { "200": { description: "Assignments" } } }, post: { summary: "Create assignment (admin)", responses: { "201": { description: "Created" } } } },
      "/assignments/{id}": { delete: { summary: "Delete assignment (admin)", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Deleted" } } } },
      "/holidays": { get: { summary: "List holidays", responses: { "200": { description: "Holidays" } } }, post: { summary: "Create or update a holiday (admin)", responses: { "201": { description: "Saved" } } } },
      "/holidays/sync": { post: { summary: "Sync India holidays (admin)", responses: { "200": { description: "Sync result" } } } },
      "/availability": { get: { summary: "List availability in caller scope", responses: { "200": { description: "Availability records" } } }, post: { summary: "Add availability (admin/pod lead)", responses: { "201": { description: "Saved" } } } },
      "/availability/{employeeId}/{date}": { delete: { summary: "Remove availability record and revalidate", parameters: [{ name: "employeeId", in: "path", required: true, schema: { type: "string" } }, { name: "date", in: "path", required: true, schema: { type: "string", format: "date" } }], responses: { "200": { description: "Deleted" } } } },
      "/rosters": { post: { summary: "Generate monthly roster (admin)", responses: { "201": { description: "Generated roster" } } } },
      "/rosters/{period}": { get: { summary: "Get role-scoped monthly roster", parameters: [{ name: "period", in: "path", required: true, schema: { type: "string", example: "2026-12" } }], responses: { "200": { description: "Monthly roster" } } } },
      "/rosters/{period}/publish": { post: { summary: "Publish roster (admin)", parameters: [{ name: "period", in: "path", required: true, schema: { type: "string", example: "2026-12" } }], responses: { "200": { description: "Published roster" } } } },
      "/roster-days": { patch: { summary: "Update an employee day and revalidate", responses: { "200": { description: "Roster revalidated" } } } },
      "/leave-requests": { get: { summary: "List leave requests in caller scope", responses: { "200": { description: "Requests" } } }, post: { summary: "Submit leave request", responses: { "201": { description: "Submitted" } } } },
      "/leave-requests/{id}": { patch: { summary: "Approve or reject leave request", parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }], responses: { "200": { description: "Reviewed" } } } },
      "/invitations": { post: { summary: "Invite a user and assign role (admin)", responses: { "201": { description: "Invitation sent" } } } },
    },
  });
}
