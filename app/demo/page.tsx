import type { Metadata } from "next";
import { PhotoDayAutomation } from "@photo-dad/photo-day-automation";
import { toolConfig } from "@/lib/tool-config";

export const metadata: Metadata = {
  title: "Tool demo",
  description: "A public look at Photo Day Automation. Sample data only. Rosters are never uploaded.",
};

export default function DemoPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">Public demo</p>
      <h1 className="mt-2 text-4xl text-teal sm:text-5xl">Try the shape of the tool</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8">
        This page is open on purpose. It is not the real workflow yet. When the tool is dropped into the
        package, the demo still refuses real roster files. Practice files are synthetic.
      </p>
      <div className="mt-8">
        <PhotoDayAutomation config={toolConfig(true)} />
      </div>
    </div>
  );
}
