
"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, UsersRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { SetupActionForm } from "@/components/forms/SetupActionForm";
import { createPodAction } from "@/features/pods/actions";

export function CreatePodDialog() {
  const [open, setOpen] = useState(false);

  function handleSuccess() {
    setOpen(false);

    toast.success("Pod created successfully", {
      description: "Your new Pod is ready for employee assignments.",
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button className="gap-2 rounded-lg bg-teal-800 text-white hover:bg-teal-900">
            <Plus className="size-4" />
            Create Pod
          </Button>
        }
      />

      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl p-0">
        <DialogHeader className="border-b border-border px-6 py-5 text-left">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <UsersRound className="size-5" />
            </div>

            <DialogTitle className="text-xl font-semibold">
              Create Pod
            </DialogTitle>
          </div>

          <DialogDescription className="mt-2">
            Create a team to organize employees within your workspace.
          </DialogDescription>
        </DialogHeader>

        <SetupActionForm
          action={createPodAction}
          successMessage="Pod created successfully."
          submitLabel="Create Pod"
          onSuccess={handleSuccess}
          className="space-y-5 p-6"
          buttonClassName="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <div>
            <label
              htmlFor="pod-name"
              className="mb-1.5 block text-sm font-medium text-foreground"
            >
              Pod name
            </label>

            <Input
              id="pod-name"
              name="name"
              required
              minLength={1}
              maxLength={80}
              placeholder="e.g. Customer Support"
              className="h-10 rounded-lg"
            />

            <p className="mt-1.5 text-xs text-muted-foreground">
              Choose a unique name within your workspace.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>
        </SetupActionForm>
      </DialogContent>
    </Dialog>
  );
}
