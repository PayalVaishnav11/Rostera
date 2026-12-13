
"use client";

import { useMemo, useState } from "react";
import { Search, UsersRound, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import type { SetupEmployee } from "@/features/setup/types/setup.types";

type PodMembersDialogProps = {
  podName: string;
  members: SetupEmployee[];
  leadId: string | null;
  leadName: string | null;
};

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function PodMembersDialog({
  podName,
  members,
  leadId,
  leadName,
}: PodMembersDialogProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const filteredMembers = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return members;

    return members.filter((employee) => {
      const name = employee.name.toLowerCase();
      const designation = employee.designation.name.toLowerCase();

      return name.includes(query) || designation.includes(query);
    });
  }, [members, search]);

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen);

    if (!nextOpen) {
      setSearch("");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-auto justify-start gap-1.5 px-2 py-1 font-medium text-teal-800 hover:bg-teal-50 hover:text-teal-900"
        aria-label={`View ${members.length} members in ${podName}`}
      >
        <UsersRound className="size-3.5" />
        {members.length} {members.length === 1 ? "person" : "people"}
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl p-0">
          <DialogHeader className="border-b border-border px-6 py-5 text-left">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                <UsersRound className="size-5" />
              </div>

              <div className="min-w-0">
                <DialogTitle className="text-lg font-semibold">
                  {podName}
                </DialogTitle>

                <DialogDescription className="mt-1">
                  {members.length}{" "}
                  {members.length === 1 ? "employee" : "employees"} assigned
                  to this Pod.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4 overflow-y-auto px-6 py-5">
            {/* Pod Lead */}
            <div className="rounded-lg border border-teal-100 bg-teal-50/60 p-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-teal-800">
                Pod Lead
              </p>

              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-teal-100 text-sm font-semibold text-teal-900">
                  {leadName ? getInitials(leadName) : <UserRound className="size-4" />}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">
                    {leadName ?? "Not assigned"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {leadName ? "Team leader" : "No Pod Lead assigned"}
                  </p>
                </div>

                {leadName && <Badge variant="secondary">Lead</Badge>}
              </div>
            </div>

            {/* Member search */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by name or designation..."
                className="h-10 rounded-lg pl-9"
                aria-label="Search Pod members"
              />
            </div>

            {/* Member list */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">
                  Pod members
                </h3>

                <span className="text-xs text-muted-foreground">
                  {filteredMembers.length} of {members.length}
                </span>
              </div>

              {filteredMembers.length > 0 ? (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {filteredMembers.map((employee) => {
                    const isLead = employee.id === leadId;

                    return (
                      <div
                        key={employee.id}
                        className="flex items-center gap-3 px-3 py-3"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-sm font-semibold text-stone-700">
                          {getInitials(employee.name)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-foreground">
                            {employee.name}
                          </p>

                          <p className="truncate text-xs text-muted-foreground">
                            {employee.designation.name}
                          </p>
                        </div>

                        {isLead && (
                          <Badge variant="secondary">
                            Pod Lead
                          </Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-border px-4 py-8 text-center">
                  <Search className="mx-auto mb-2 size-5 text-muted-foreground" />

                  <p className="text-sm font-medium">
                    No employees found
                  </p>

                  <p className="mt-1 text-xs text-muted-foreground">
                    Try another name or designation.
                  </p>
                </div>
              )}
            </div>

            {members.length === 0 && (
              <p className="text-center text-xs text-muted-foreground">
                Assign employees to this Pod using their Home Pod field.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
