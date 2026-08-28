import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { traceClaims } from "@/lib/trace.functions";
import { SAMPLE_POST, type Label, type TracedClaim } from "@/lib/trace-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Claim Tracer — See which claims have a source" },
      {
        name: "description",
        content:
          "Paste a post or article and Claim Tracer splits it into atomic claims, then labels each one Sourced, Weakly Sourced, or Untraceable.",
      },
      { property: "og:title", content: "Claim Tracer — See which claims have a source" },
      {
        property: "og:description",
        content:
          "Paste a viral post. Claim Tracer traces each factual claim against public reference sources.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const labelStyles: Record<Label, { chip: string; bar: string }> = {
  Sourced: {
    chip: "bg-verdict-good/15 text-verdict-good border-verdict-good/40",
    bar: "bg-verdict-good",
  },
  "Weakly Sourced": {
    chip: "bg-verdict-warn/15 text-verdict-warn border-verdict-warn/40",
    bar: "bg-verdict-warn",
  },
  Untraceable: {
    chip: "bg-verdict-bad/15 text-verdict-bad border-verdict-bad/40",
    bar: "bg-verdict-bad",
  },
};

function ClaimRow({ item }: { item: TracedClaim }) {
  const s = labelStyles[item.label];
  return (
    <li className="relative overflow-hidden rounded-xl border border-border bg-card">
      <span className={`absolute inset-y-0 left-0 w-1.5 ${s.bar}`} aria-hidden />
      <div className="space-y-3 py-5 pl-6 pr-5">
        <p className="text-lg font-medium leading-snug text-foreground sm:text-xl">{item.claim}</p>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide ${s.chip}`}
          >
            {item.label}
          </span>
        </div>
        {item.sourceUrl && (
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block break-all text-sm text-accent underline underline-offset-4 hover:opacity-80"
          >
            {item.sourceTitle} — {item.sourceUrl}
          </a>
        )}
        <p className="text-sm text-muted-foreground">{item.reason}</p>
      </div>
    </li>
  );
}

function Index() {
  const [text, setText] = useState("");
  const trace = useServerFn(traceClaims);
  const mutation = useMutation({
    mutationFn: (value: string) => trace({ data: { text: value } }),
  });

  const results = (mutation.data ?? []) as TracedClaim[];
  const counts = {
    sourced: results.filter((r) => r.label === "Sourced").length,
    weak: results.filter((r) => r.label === "Weakly Sourced").length,
    untraceable: results.filter((r) => r.label === "Untraceable").length,
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-5 py-10 sm:py-16">
      <header className="space-y-2">
        <h1 className="text-4xl font-black tracking-tight text-foreground sm:text-6xl">
          Claim Tracer
        </h1>
        <p className="text-base text-muted-foreground sm:text-lg">
          Paste a post. See which claims have a source.
        </p>
      </header>

      <section className="space-y-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste a post or article."
          rows={9}
          className="w-full resize-y rounded-xl border border-border bg-card p-5 text-lg leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-accent focus:outline-none"
        />
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => text.trim() && mutation.mutate(text.trim())}
            disabled={!text.trim() || mutation.isPending}
            className="rounded-xl bg-accent px-6 py-4 text-lg font-bold text-accent-foreground transition-opacity hover:opacity-90 disabled:opacity-40 sm:flex-1"
          >
            {mutation.isPending ? "Tracing…" : "Trace claims"}
          </button>
          <button
            onClick={() => setText(SAMPLE_POST)}
            className="rounded-xl border border-border bg-secondary px-6 py-4 text-lg font-semibold text-secondary-foreground transition-colors hover:bg-muted"
          >
            Load sample
          </button>
        </div>
      </section>

      {mutation.isError && (
        <p className="text-base text-verdict-bad">
          Tracing failed. Check your connection and try again.
        </p>
      )}

      {results.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-foreground sm:text-2xl">
            <span className="text-verdict-good">{counts.sourced} sourced</span>
            {", "}
            <span className="text-verdict-warn">{counts.weak} weak</span>
            {", "}
            <span className="text-verdict-bad">{counts.untraceable} untraceable</span>
          </h2>
          <ul className="space-y-3">
            {results.map((item, i) => (
              <ClaimRow key={`${i}-${item.claim.slice(0, 24)}`} item={item} />
            ))}
          </ul>
        </section>
      )}

      {mutation.isSuccess && results.length === 0 && (
        <p className="text-base text-muted-foreground">
          No atomic factual claims found in that text.
        </p>
      )}

      <footer className="mt-auto border-t border-border pt-6 text-sm text-muted-foreground">
        This is a sprint demo. Labels are best-effort, not a courtroom ruling.
      </footer>
    </main>
  );
}
