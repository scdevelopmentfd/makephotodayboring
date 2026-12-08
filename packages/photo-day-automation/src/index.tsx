export type ToolHelpLink = { label: string; href: string };

export type ToolConfig = {
  brandName: string;
  logoUrl: string;
  returnUrl: string;
  returnLabel: string;
  supportEmail: string;
  helpLinks: ToolHelpLink[];
  gate: "none";
  demo: boolean;
  showSiteChrome: false;
};

const steps = ["Add your two files", "Check", "Get your files"];

/**
 * Mount point for Photo Day Automation.
 * Roster files must be read in the browser only. This package must not send
 * them anywhere. The site gates /tool before this renders. gate stays "none".
 */
export function PhotoDayAutomation({ config }: { config: ToolConfig }) {
  return (
    <section
      style={{
        background: "var(--pda-color-surface)",
        color: "var(--pda-color-text)",
        fontFamily: "var(--pda-font-body)",
        borderRadius: "var(--pda-radius)",
      }}
      className="border border-brown/10 p-5 sm:p-8"
    >
      {config.showSiteChrome ? null : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-heading text-2xl" style={{ fontFamily: "var(--pda-font-heading)", color: "var(--pda-color-primary)" }}>
            {config.brandName}
          </p>
          <a href={config.returnUrl} className="text-sm font-extrabold" style={{ color: "var(--pda-color-primary)" }}>
            {config.returnLabel}
          </a>
        </div>
      )}
      <p
        className="mt-4 rounded-2xl px-4 py-3 text-sm font-extrabold"
        style={{ background: "var(--pda-color-warn)", color: "var(--pda-color-text)" }}
      >
        Your roster files stay on this computer. Nothing is uploaded.
      </p>
      {config.demo ? (
        <p className="mt-3 text-sm leading-6">
          Public demo. When the real tool lands, this screen loads the bundled sample files only. It will not
          accept a school or league roster.
        </p>
      ) : (
        <p className="mt-3 text-sm leading-6">
          You have tool access. The working screens replace this placeholder without a route change.
        </p>
      )}
      <ol className="mt-6 grid gap-3 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step}
            className="rounded-2xl border border-dashed px-4 py-4"
            style={{ borderColor: "var(--pda-color-primary)" }}
          >
            <p className="text-xs font-extrabold uppercase tracking-wide" style={{ color: "var(--pda-color-accent)" }}>
              Step {index + 1}
            </p>
            <p className="mt-1 font-extrabold">{step}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm leading-6">
        Placeholder only. Drop the real component into this export. Questions: {config.supportEmail}.
      </p>
      {config.helpLinks.length > 0 ? (
        <ul className="mt-3 space-y-1 text-sm font-extrabold">
          {config.helpLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href} style={{ color: "var(--pda-color-primary)" }}>
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
