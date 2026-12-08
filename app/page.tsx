import Link from "next/link";
import { Recliner } from "@/components/logo";
import { btnCream, btnPrimary, btnSecondary } from "@/components/styles";
import { getCourse } from "@/lib/content/course";
import { formatUsd, foundingCap, PRICING } from "@/lib/pricing";

export default async function HomePage() {
  const course = await getCourse();
  const cap = foundingCap();
  return (
    <div>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-[1.15fr_0.85fr] md:py-16">
        <div>
          <p className="text-sm font-extrabold uppercase tracking-[0.16em] text-terracotta-deep">
            The Lazy Man&apos;s Guide to Volume Photography
          </p>
          <h1 className="mt-3 max-w-xl text-5xl leading-[1.05] text-teal sm:text-6xl">
            Put your feet up. Photo day&apos;s got this.
          </h1>
          <p className="mt-5 max-w-xl text-xl leading-8 text-brown">
            Work smarter. Automate the repetitive stuff. Make photo day boring.
          </p>
          <p className="mt-4 max-w-xl text-lg leading-8 text-brown-soft">
            I&apos;m Sean. I shoot hundreds of kids in a gym with one chance to get the frame. This is the
            system I use so Saturday is boring: prep that removes decisions, capture rules I do not
            improvise, and a browser tool that does the paperwork while the coffee is still warm.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/pricing" className={btnPrimary}>
              See the price
            </Link>
            <Link href="/learn/prep-that-prevents-chaos/start-with-clean-data" className={btnSecondary}>
              Read the free lesson
            </Link>
          </div>
          <p className="mt-4 text-sm font-bold text-brown-soft">by Photo Dad · Photo Dad Sports Photography</p>
        </div>
        <div className="ticket relative rounded-[2rem] border border-brown/10 px-6 py-8 shadow-[0_20px_50px_rgba(74,52,37,0.08)]">
          <Recliner className="mx-auto h-52 w-auto" />
          <p className="mt-2 text-center font-heading text-3xl text-teal">Feet Up</p>
          <p className="text-center text-sm font-extrabold text-teal">make photo day boring</p>
          <div className="mt-6 rounded-2xl bg-mustard px-4 py-4 text-brown">
            <p className="text-sm font-extrabold uppercase tracking-wide">Founding price</p>
            <p className="font-heading text-4xl">{formatUsd(PRICING.courseFoundingCents)}</p>
            <p className="mt-1 text-sm font-bold">
              First {cap} buyers. Then {formatUsd(PRICING.courseRegularCents)}. Lifetime lessons, 12 months of
              the tool.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-mustard text-brown">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-heading text-2xl">Lazy on purpose. Better for it.</p>
          <p className="max-w-xl text-sm font-bold leading-6">
            Built for volume shooters who already live in GotPhoto, Entagged, and Pixnub. Not a new stack. A
            calmer way to run the one you have.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <h2 className="text-4xl text-teal">What you are actually buying</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <article className="rounded-3xl border border-brown/10 bg-paper p-6">
            <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">The guide</p>
            <h3 className="mt-2 text-3xl text-teal">Four modules. Lifetime access.</h3>
            <p className="mt-3 leading-7">
              Prep, capture, automation, delivery. Video, a written lesson, a &quot;do this now&quot; list, and
              the files that go with them. When the tool year ends, the lessons and downloads stay.
            </p>
          </article>
          <article className="rounded-3xl border border-brown/10 bg-paper p-6">
            <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">The tool</p>
            <h3 className="mt-2 text-3xl text-teal">Twelve months, then {formatUsd(PRICING.toolRenewalCents)}.</h3>
            <p className="mt-3 leading-7">
              Photo Day Automation runs in your browser. You drop the two GotPhoto exports, it shows you what
              does not match, and you download the Pixnub files. It is not a subscription. When you want
              another year, you pay {formatUsd(PRICING.toolRenewalCents)} once.
            </p>
          </article>
        </div>
      </section>

      <section className="bg-teal text-cream">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-4xl">The four modules</h2>
          <p className="mt-3 max-w-2xl text-cream/90">
            Module 1 is written, start to finish. I have not filmed it yet, so you get the words and the
            files first, which is the less glamorous half and also the half that keeps Saturday boring.
            Modules 2, 3, and 4 are still on the way. Lesson 1 is free if you want to see whether you can
            stand my voice for eight lessons.
          </p>
          <ol className="mt-8 grid gap-4 md:grid-cols-2">
            {course.modules.map((mod) => (
              <li key={mod.slug} className="rounded-3xl bg-teal-dark/50 p-5">
                <p className="font-heading text-5xl text-mustard">0{mod.position}</p>
                <h3 className="mt-2 text-2xl">{mod.title}</h3>
                <p className="mt-2 text-sm leading-6 text-cream/90">{mod.summary}</p>
                <p className="mt-3 text-sm font-extrabold text-mustard">{mod.lessons.length} lessons</p>
              </li>
            ))}
          </ol>
          <Link href="/course" className={`${btnCream} mt-8`}>
            Open the full syllabus
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2 className="text-4xl text-teal">Your rosters never come to me</h2>
          <p className="mt-4 leading-7">
            Names of kids and parent emails stay on the computer that exported them. The tool reads the files
            in the browser, builds the Pixnub files there, and does not send them to this website, to me, or
            to an analytics script. I do not want that data. The privacy page says the same thing in plainer
            legal words.
          </p>
          <Link href="/demo" className={`${btnPrimary} mt-6`}>
            Open the tool demo
          </Link>
        </div>
        <ol className="space-y-4">
          {[
            ["Tuesday", "The roster is clean, the shot list is agreed, and the go / no-go is a yes."],
            ["Saturday", "You run the line you already decided. You are not inventing poses in front of a coach."],
            ["After", "Two exports go into the tool. You download the files. You do not rebuild a spreadsheet."],
          ].map(([when, text]) => (
            <li key={when} className="rounded-3xl border border-brown/10 bg-paper p-5">
              <p className="text-sm font-extrabold uppercase tracking-wide text-terracotta-deep">{when}</p>
              <p className="mt-2 text-lg leading-7">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="rounded-[2rem] border border-brown/10 bg-paper p-6 sm:p-10">
          <h2 className="text-4xl text-teal">Questions I would ask</h2>
          <div className="mt-6 divide-y divide-brown/10">
            {[
              [
                "Is this a subscription?",
                `No. The guide is a one-time purchase: ${formatUsd(PRICING.courseFoundingCents)} for the first ${cap} buyers, then ${formatUsd(PRICING.courseRegularCents)}. That includes lifetime course access and 12 months of the tool. Another year of the tool is ${formatUsd(PRICING.toolRenewalCents)}, paid once, not billed on a schedule.`,
              ],
              [
                "What do I keep if I do not renew the tool?",
                "The course and the downloads. You lose the tool route until you buy another 12 months.",
              ],
              [
                "What if I want my money back?",
                "Fourteen days. A refund turns off the access that payment bought. The refund page says it in full.",
              ],
              [
                "Which tools does the course assume?",
                "GotPhoto, Entagged, and Pixnub. A Game Day Capture edition is not part of this version.",
              ],
            ].map(([question, answer]) => (
              <details key={question} className="py-4">
                <summary className="text-lg font-extrabold text-teal">{question}</summary>
                <p className="mt-2 max-w-3xl leading-7">{answer}</p>
              </details>
            ))}
          </div>
          <Link href="/pricing#buy" className={`${btnPrimary} mt-4`}>
            Buy the guide
          </Link>
        </div>
      </section>
    </div>
  );
}
