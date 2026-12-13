
import { Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function SetupHeader() {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
          <Sparkles className="size-3.5" />
          Workspace administration
        </div>

        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-stone-900">
          Setup
        </h1>

        <p className="mt-1 text-sm text-stone-600">
          Manage the people, services, and operating rules behind each roster.
        </p>
      </div>

      <Badge
        variant="secondary"
        className="hidden items-center gap-2 border-0 bg-emerald-50 px-3 py-2 text-emerald-800 sm:inline-flex"
      >
        <span className="size-2 rounded-full bg-emerald-500" />
        Admin workspace
      </Badge>
    </header>
  );
}
