import Link from "next/link";
import { btnPrimary } from "@/components/styles";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <h1 className="text-4xl text-teal">That page is not here.</h1>
      <p className="mt-3 leading-7">The lesson may have been renamed, or the address is missing a piece.</p>
      <Link href="/" className={`${btnPrimary} mt-6`}>
        Back home
      </Link>
    </div>
  );
}
