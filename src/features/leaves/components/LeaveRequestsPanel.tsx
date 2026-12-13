
import type { AppRole } from "@prisma/client";

import {
  createLeaveRequestAction,
  reviewLeaveRequestAction,
} from "@/features/leaves/actions";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  UserRound,
  XCircle,
} from "lucide-react";

type LeaveRequestRow = {
  id: string;
  startDate: string;
  endDate: string;
  kind: string;
  status: string;
  reason: string | null;
  decisionNote: string | null;
  employee: {
    name: string;
  };
};

type LeaveRequestsPanelProps = {
  requests: LeaveRequestRow[];
  role: AppRole;
  year: number;
  month: number;
  canRequest?: boolean;
};

const statusConfig: Record<
  string,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    className: string;
    icon: typeof Clock3;
  }
> = {
  PENDING: {
    label: "Pending",
    variant: "secondary",
    className: "border-amber-200 bg-amber-50 text-amber-700",
    icon: Clock3,
  },
  APPROVED: {
    label: "Approved",
    variant: "default",
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
  REJECTED: {
    label: "Rejected",
    variant: "destructive",
    className: "border-rose-200 bg-rose-50 text-rose-700",
    icon: XCircle,
  },
  CANCELLED: {
    label: "Cancelled",
    variant: "outline",
    className: "border-stone-200 bg-stone-50 text-stone-600",
    icon: XCircle,
  },
};

function formatDate(dateString: string) {
  const [year, month, day] = dateString.split("-").map(Number);

  if (!year || !month || !day) {
    return dateString;
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function formatRequestKind(kind: string) {
  switch (kind) {
    case "LEAVE":
      return "Leave";
    case "COMP_OFF":
      return "Compensatory Off";
    default:
      return kind
        .toLowerCase()
        .replaceAll("_", " ")
        .replace(/\b\w/g, (character) => character.toUpperCase());
  }
}

function getDateRange(request: LeaveRequestRow) {
  const start = formatDate(request.startDate);
  const end = formatDate(request.endDate);

  return start === end ? start : `${start} – ${end}`;
}

function RequestStatus({ status }: { status: string }) {
  const config = statusConfig[status] ?? {
    label: status,
    variant: "outline" as const,
    className: "border-stone-200 text-stone-600",
    icon: FileText,
  };

  const Icon = config.icon;

  return (
    <Badge
      variant={config.variant}
      className={`gap-1.5 ${config.className}`}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}

export function LeaveRequestsPanel({
  requests,
  role,
  year,
  month,
  canRequest = true,
}: LeaveRequestsPanelProps) {
  const canReview = role === "ADMIN" || role === "POD_LEAD";

  const periodLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));

  const pendingCount = requests.filter(
    (request) => request.status === "PENDING",
  ).length;

  const approvedCount = requests.filter(
    (request) => request.status === "APPROVED",
  ).length;

  return (
    <div className="space-y-6">
      {/* Create request */}
      {canRequest && (
        <Card className="border-stone-200 shadow-sm">
          <CardHeader>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                <CalendarDays className="h-5 w-5" />
              </div>

              <div className="space-y-1">
                <CardTitle className="text-base">
                  Request time off
                </CardTitle>

                <CardDescription>
                  Submit a leave or comp-off request for manager review.
                  Your roster will be updated after approval.
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent>
            <form
              action={createLeaveRequestAction}
              className="space-y-5"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="startDate">From date</Label>
                  <Input
                    id="startDate"
                    name="startDate"
                    type="date"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="endDate">Through date</Label>
                  <Input
                    id="endDate"
                    name="endDate"
                    type="date"
                    required
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="kind">Request type</Label>

                  <Select name="kind" defaultValue="LEAVE" required>
                    <SelectTrigger id="kind" className="w-full">
                      <SelectValue placeholder="Select request type" />
                    </SelectTrigger>

                    <SelectContent>
                      <SelectItem value="LEAVE">
                        Leave
                      </SelectItem>
                      <SelectItem value="COMP_OFF">
                        Compensatory Off
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="reason">
                    Reason
                    <span className="ml-1 font-normal text-muted-foreground">
                      (Optional)
                    </span>
                  </Label>

                  <Textarea
                    id="reason"
                    name="reason"
                    placeholder="Briefly explain your request..."
                    maxLength={500}
                    rows={3}
                    className="resize-none"
                  />

                  <p className="text-xs text-muted-foreground">
                    Maximum 500 characters.
                  </p>
                </div>
              </div>

              <div className="flex justify-end border-t border-stone-100 pt-4">
                <Button type="submit">
                  Submit request
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Requests overview */}
      <Card className="border-stone-200 shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <CardTitle className="text-base">
                Leave requests
              </CardTitle>

              <CardDescription>
                {canReview
                  ? "Review requests submitted by employees within your authorized scope."
                  : "View and track the status of your time-off requests."}
              </CardDescription>
            </div>

            <Badge variant="outline" className="w-fit">
              {requests.length}{" "}
              {requests.length === 1 ? "request" : "requests"}
            </Badge>
          </div>

          {requests.length > 0 && (
            <div className="grid grid-cols-2 gap-3 pt-3 sm:max-w-sm">
              <div className="rounded-lg border border-amber-100 bg-amber-50/60 p-3">
                <p className="text-xs font-medium text-amber-700">
                  Pending
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-amber-900">
                  {pendingCount}
                </p>
              </div>

              <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3">
                <p className="text-xs font-medium text-emerald-700">
                  Approved
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-900">
                  {approvedCount}
                </p>
              </div>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {requests.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/50 px-4 py-12 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-stone-100">
                <CalendarDays className="h-5 w-5 text-stone-500" />
              </div>

              <p className="text-sm font-medium text-foreground">
                No leave requests found
              </p>

              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {canReview
                  ? `There are no requests to review for ${periodLabel}.`
                  : "Your submitted leave and comp-off requests will appear here."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {requests.map((request) => {
                const isPending = request.status === "PENDING";

                return (
                  <div
                    key={request.id}
                    className="space-y-4 py-5 first:pt-0 last:pb-0"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      {/* Request details */}
                      <div className="min-w-0 flex-1 space-y-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {canReview && (
                            <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                              <UserRound className="h-4 w-4 text-stone-500" />
                              {request.employee.name}
                            </div>
                          )}

                          <RequestStatus status={request.status} />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1.5">
                            <CalendarDays className="h-4 w-4" />
                            {getDateRange(request)}
                          </span>

                          <span className="rounded-md bg-stone-100 px-2 py-1 text-xs font-medium text-stone-700">
                            {formatRequestKind(request.kind)}
                          </span>
                        </div>

                        {request.reason && (
                          <div className="rounded-lg bg-stone-50 p-3">
                            <p className="text-xs font-medium text-stone-600">
                              Reason
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-stone-700">
                              {request.reason}
                            </p>
                          </div>
                        )}

                        {request.decisionNote && (
                          <div className="rounded-lg border border-stone-100 p-3">
                            <p className="text-xs font-medium text-stone-600">
                              Review note
                            </p>
                            <p className="mt-1 whitespace-pre-wrap text-sm text-stone-700">
                              {request.decisionNote}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Review actions */}
                      {canReview && isPending && (
                        <form
                          action={reviewLeaveRequestAction}
                          className="w-full space-y-3 rounded-lg border border-stone-200 bg-stone-50/60 p-3 lg:max-w-md"
                        >
                          <input
                            type="hidden"
                            name="requestId"
                            value={request.id}
                          />

                          <div className="space-y-2">
                            <Label
                              htmlFor={`decisionNote-${request.id}`}
                              className="text-xs"
                            >
                              Review note
                              <span className="ml-1 font-normal text-muted-foreground">
                                (Optional)
                              </span>
                            </Label>

                            <Textarea
                              id={`decisionNote-${request.id}`}
                              name="decisionNote"
                              placeholder="Add a reason for your decision..."
                              maxLength={500}
                              rows={2}
                              className="resize-none bg-white"
                            />
                          </div>

                          <div className="flex gap-2">
                            <Button
                              type="submit"
                              name="decision"
                              value="REJECTED"
                              variant="outline"
                              className="flex-1 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                            >
                              <XCircle className="mr-2 h-4 w-4" />
                              Reject
                            </Button>

                            <Button
                              type="submit"
                              name="decision"
                              value="APPROVED"
                              className="flex-1 bg-teal-800 text-white hover:bg-teal-900"
                            >
                              <CheckCircle2 className="mr-2 h-4 w-4" />
                              Approve
                            </Button>
                          </div>
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
