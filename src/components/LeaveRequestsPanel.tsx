import type { AppRole } from "@prisma/client";
import {
    createLeaveRequestAction,
    reviewLeaveRequestAction,
} from "@/app/actions";

type LeaveRequestRow = {
    id: string;
    startDate: string;
    endDate: string;
    kind: string;
    status: string;
    reason: string | null;
    decisionNote: string | null;
    employee: { name: string };
};

export function LeaveRequestsPanel({
    requests,
    role,
    year,
    month,
    canRequest = true,
}: {
    requests: LeaveRequestRow[];
    role: AppRole;
    year: number;
    month: number;
    canRequest?: boolean;
}) {
    const canReview = role === "ADMIN" || role === "POD_LEAD";

    return (
        <div className="space-y-5">
            {canRequest && (
            <form action={createLeaveRequestAction} className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
                <div>
                    <h3 className="font-semibold text-stone-900">Request time off</h3>
                    <p className="mt-1 text-sm text-stone-600">Your request stays pending until a manager reviews it. Approved dates become unavailable in roster generation.</p>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="text-xs font-medium text-stone-600">
                        From
                        <input type="date" name="startDate" required defaultValue={`${year}-${String(month).padStart(2, "0")}-20`} className="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm" />
                    </label>
                    <label className="text-xs font-medium text-stone-600">
                        Through
                        <input type="date" name="endDate" required defaultValue={`${year}-${String(month).padStart(2, "0")}-20`} className="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm" />
                    </label>
                    <label className="text-xs font-medium text-stone-600">
                        Request type
                        <select name="kind" defaultValue="LEAVE" className="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
                            <option value="LEAVE">Leave</option>
                            <option value="COMP_OFF">Comp-off</option>
                        </select>
                    </label>
                    <label className="text-xs font-medium text-stone-600">
                        Reason
                        <input name="reason" maxLength={500} placeholder="Optional note" className="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm" />
                    </label>
                </div>
                <div className="mt-4 flex justify-end">
                    <button className="rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-800">Submit request</button>
                </div>
            </form>
            )}

            <section className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
                    <div>
                        <h3 className="font-semibold text-stone-900">Leave requests</h3>
                        <p className="mt-0.5 text-xs text-stone-500">{canReview ? "Requests for employees in your review scope." : "Your submitted requests."}</p>
                    </div>
                    <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">{requests.length}</span>
                </div>
                {requests.length === 0 ? (
                    <p className="px-4 py-8 text-center text-sm text-stone-500">No requests in this view.</p>
                ) : (
                    <ul className="divide-y divide-stone-100">
                        {requests.map((request) => (
                            <li key={request.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="font-medium text-stone-900">{request.employee.name}</span>
                                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${request.status === "APPROVED" ? "bg-emerald-100 text-emerald-800" : request.status === "REJECTED" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"}`}>
                                            {request.status.toLowerCase()}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-sm text-stone-700">{request.startDate}{request.endDate !== request.startDate ? ` – ${request.endDate}` : ""} · {request.kind.replaceAll("_", " ")}</p>
                                    {request.reason && <p className="mt-1 text-xs text-stone-500">{request.reason}</p>}
                                    {request.decisionNote && <p className="mt-1 text-xs text-stone-500">Review note: {request.decisionNote}</p>}
                                </div>
                                {canReview && request.status === "PENDING" && (
                                    <form action={reviewLeaveRequestAction} className="flex flex-wrap items-center gap-2">
                                        <input type="hidden" name="requestId" value={request.id} />
                                        <input name="decisionNote" placeholder="Decision note" className="min-w-36 rounded-lg border border-stone-300 px-2.5 py-2 text-xs" />
                                        <button name="decision" value="REJECTED" className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-medium text-rose-800 hover:bg-rose-50">Reject</button>
                                        <button name="decision" value="APPROVED" className="rounded-lg bg-teal-800 px-3 py-2 text-xs font-medium text-white hover:bg-teal-900">Approve</button>
                                    </form>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}
