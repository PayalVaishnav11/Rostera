
import type { ReactNode } from "react";

import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";

type SetupSectionProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  children: ReactNode;
  id?: string;
  headerAction?: ReactNode;
};

export function SetupSection({
  title,
  eyebrow,
  description,
  children,
  id,
  headerAction,
}: SetupSectionProps) {
  return (
    <Card
      id={id}
      className="scroll-mt-20 overflow-hidden rounded-xl border-stone-200 bg-white shadow-sm"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-stone-100 px-5 py-4">
        <div className="min-w-0 space-y-1">
          {eyebrow && (
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-800">
              {eyebrow}
            </p>
          )}

          <h2 className="text-base font-semibold text-stone-900">
            {title}
          </h2>

          {description && (
            <p className="text-xs leading-relaxed text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        {headerAction && (
          <div className="shrink-0">
            {headerAction}
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {children}
      </CardContent>
    </Card>
  );
}
