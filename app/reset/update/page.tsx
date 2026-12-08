import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function UpdatePasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-4xl text-teal">Choose a new password</h1>
      <p className="mt-2 text-brown-soft">Open this page from the email link so the reset is still valid.</p>
      <div className="mt-6">
        <NewPasswordForm />
      </div>
    </div>
  );
}
