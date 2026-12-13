
import { BriefcaseBusiness } from "lucide-react";

type EmptyStateProps = {
  title: string;
  description: string;
};

export function EmptyState({
  title,
  description,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-200 bg-stone-50/50 px-5 py-10 text-center">
      <span className="grid size-11 place-items-center rounded-xl bg-stone-100 text-stone-500">
        <BriefcaseBusiness className="size-5" />
      </span>

      <h3 className="mt-3 text-sm font-semibold text-stone-900">
        {title}
      </h3>

      <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
