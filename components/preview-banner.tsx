import { io } from "next/cache";
import { previewLessonsUnlocked } from "@/lib/flags";

export async function PreviewBanner() {
  await io();
  if (!previewLessonsUnlocked()) return null;
  return (
    <p className="bg-mustard px-4 py-3 text-center text-sm font-extrabold text-brown" role="status">
      Preview: all lessons unlocked for review. Accounts and checkout are off.
    </p>
  );
}
