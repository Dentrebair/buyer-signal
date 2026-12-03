"use client";
// Delete an expired job post from the evidence (migration 0031). It cannot be undone, so the first
// click only asks; the second deletes. The score is recomputed by the worker a moment later.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash } from "@phosphor-icons/react";
import { deleteJobPost } from "@/app/dashboard/actions.ts";
import { useToast } from "./Toast.tsx";

export function DeleteJobPost({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const remove = () =>
    start(async () => {
      setError(null);
      const r = await deleteJobPost(id).catch((e: Error) => ({ ok: false, message: e.message }));
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setAsking(false);
      toast({ message: r.message });
      router.refresh();
    });

  if (!asking)
    return (
      <div className="ev-actions">
        <button type="button" className="btn btn-sm" onClick={() => setAsking(true)}>
          <Trash size={14} aria-hidden /> Delete expired job
        </button>
      </div>
    );
  return (
    <div className="ev-actions" role="group" aria-label="Confirm delete">
      <span>Delete this job post for good?</span>
      <button type="button" className="btn btn-sm danger" disabled={pending} aria-busy={pending} onClick={remove}>
        <Trash size={14} aria-hidden /> {pending ? "Deleting…" : "Delete"}
      </button>
      <button type="button" className="btn btn-sm" disabled={pending} onClick={() => setAsking(false)}>
        Cancel
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
