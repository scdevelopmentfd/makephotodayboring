"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <h1 className="text-4xl text-teal">Something broke on this page.</h1>
      <p className="mt-3 leading-7">Try it again. If it keeps failing, the digest is {error.digest || "unavailable"}.</p>
      <button
        type="button"
        className="mt-6 inline-flex min-h-12 items-center rounded-full bg-teal px-5 font-extrabold text-cream"
        onClick={reset}
      >
        Try again
      </button>
    </div>
  );
}
