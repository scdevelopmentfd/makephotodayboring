import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { fileNameFromMarkdownPath, isComingSoonScreenshot, stripAuthorComments } from "@/lib/content/prepare-body";

function lessonFileHref(href: string, moduleSlug: string, lessonSlug: string): string {
  const name = fileNameFromMarkdownPath(href);
  if (href.includes("/downloads/") || href.startsWith("./downloads/")) {
    return `/api/download/${moduleSlug}/${lessonSlug}/${name}`;
  }
  if (href.includes("/images/") || href.startsWith("./images/")) {
    return `/api/lesson-image/${moduleSlug}/${name}`;
  }
  return href;
}

export function MarkdownBody({
  source,
  className = "prose-lesson",
  moduleSlug,
  lessonSlug,
}: {
  source: string;
  className?: string;
  moduleSlug?: string;
  lessonSlug?: string;
}) {
  const components: Components = {
    a: ({ href, children }) => {
      const raw = typeof href === "string" ? href : "";
      const rewritten = moduleSlug && lessonSlug ? lessonFileHref(raw, moduleSlug, lessonSlug) : raw;
      const external = rewritten.startsWith("http");
      return (
        <a href={rewritten} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
          {children}
        </a>
      );
    },
    img: ({ src, alt }) => {
      const raw = typeof src === "string" ? src : "";
      if (isComingSoonScreenshot(raw)) {
        return (
          <div className="screenshot-soon" role="img" aria-label="Screenshot coming soon">
            Screenshot coming soon
          </div>
        );
      }
      const url = moduleSlug ? lessonFileHref(raw, moduleSlug, lessonSlug ?? "") : raw;
      return (
        // Course diagrams are served from an access-checked route, not the image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt ?? ""} className="my-6 w-full rounded-2xl border border-brown/10" />
      );
    },
    table: ({ children }) => (
      <div className="my-6 overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">{children}</table>
      </div>
    ),
    th: ({ children }) => (
      <th className="border-b border-brown/20 px-3 py-2 font-extrabold text-teal">{children}</th>
    ),
    td: ({ children }) => <td className="border-b border-brown/10 px-3 py-2 align-top">{children}</td>,
  };

  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {stripAuthorComments(source)}
      </ReactMarkdown>
    </div>
  );
}
