"use client";

import { useFormStatus } from "react-dom";

type SubmitButtonProps = {
  isPending?: boolean;
  label?: string;
};

export default function SubmitButton({ isPending = false, label = "Save" }: SubmitButtonProps) {
  const { pending } = useFormStatus();

  const loading = pending || isPending;

  return (
    <button
      type="submit"
      disabled={loading}
      className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white disabled:opacity-60"
    >
      {loading ? "Saving..." : label}
    </button>
  );
}
