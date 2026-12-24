import type { Metadata } from "next";
import { legalEntity } from "@/lib/pricing";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <article className="prose-legal mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Draft for review</p>
      <h1 className="text-4xl text-teal">Privacy</h1>
      <p>
        {legalEntity()} runs this site. This draft says what the MVP actually stores. It is not a finished
        policy.
      </p>
      <h2>Account and purchase</h2>
      <p>
        If you create an account, Supabase stores your email, your display name, and a password hash. If you
        buy, Stripe stores the card payment and we store a customer id, the subscription, the product, and
        whether access is active. Desktop tools send a license key, app name, and version so we can check
        whether tool access is still paid. We store which lessons you mark complete. We do not sell that
        list.
      </p>
      <h2>Rosters</h2>
      <p>
        Photo Day Automation is for GotPhoto roster and photo exports. Those files include minors&apos; names
        and parent emails. The tool is required to read them only in your browser. This website does not
        accept an upload of them, does not log them, and does not put analytics or session replay on the
        tool route. The only account check is your login cookie, which does not contain the roster.
      </p>
      <h2>Video</h2>
      <p>
        Lesson video is played from Bunny Stream with a short-lived signed link. The link is created only if
        you are allowed to watch that lesson. We store the video id, not the video file.
      </p>
      <p>Auth cookies are how you stay logged in. The MVP does not add a marketing cookie.</p>
    </article>
  );
}
