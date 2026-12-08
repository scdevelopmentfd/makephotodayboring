import type { Metadata } from "next";
import { ResetForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ResetPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl text-teal">Reset your password</h1>
      <p className="mt-2 text-brown-soft">I will email a link. It expires on its own.</p>
      <div className="mt-6">
        <ResetForm />
      </div>
    </div>
  );
}
