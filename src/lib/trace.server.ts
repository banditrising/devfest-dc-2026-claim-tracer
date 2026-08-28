import type { TracedClaim } from "./trace-types";
export type { Label, TracedClaim } from "./trace-types";


const STOP = new Set(
  `the a an and or but if then than that this these those of to in on at for with by from as is are was were be been being it its it's has have had will would can could should about over under more most less least new says said just now people study report reports according new via they we you i he she them their our your`.split(
    /\s+/,
  ),
);

export function splitClaims(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim().replace(/^[-•*\d.)\s]+/, "").trim())
    .filter((s) => s.split(" ").length >= 4 && /[a-zA-Z]/.test(s))
    .map((s) => (s.length > 240 ? s.slice(0, 240) + "…" : s))
    .slice(0, 12);
}

function keywords(claim: string): string[] {
  const words = claim.match(/[A-Za-z][A-Za-z'-]+/g) ?? [];
  const strong = words.filter((w) => !STOP.has(w.toLowerCase()) && w.length > 3);
  const proper = strong.filter((w) => /^[A-Z]/.test(w));
  const base = (proper.length >= 2 ? proper : strong).slice(0, 6);
  return Array.from(new Set(base.map((w) => w.toLowerCase())));
}

function numbers(claim: string): string[] {
  return (claim.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]$/, ""));
}

type WikiHit = { title: string; url: string; text: string };

async function wikiSearch(query: string): Promise<WikiHit | null> {
  const searchUrl =
    "https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=1&srsearch=" +
    encodeURIComponent(query);
  const res = await fetch(searchUrl, {
    headers: { "User-Agent": "ClaimTracer/1.0 (sprint demo)" },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: { search?: { title: string }[] };
  };
  const title = data.query?.search?.[0]?.title;
  if (!title) return null;

  const extractUrl =
    "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&explaintext=1&exintro=0&redirects=1&titles=" +
    encodeURIComponent(title);
  const exRes = await fetch(extractUrl, {
    headers: { "User-Agent": "ClaimTracer/1.0 (sprint demo)" },
  });
  let text = "";
  if (exRes.ok) {
    const exData = (await exRes.json()) as {
      query?: { pages?: Record<string, { extract?: string }> };
    };
    const pages = exData.query?.pages ?? {};
    text = Object.values(pages)[0]?.extract ?? "";
  }
  return {
    title,
    url: "https://en.wikipedia.org/wiki/" + encodeURIComponent(title.replace(/ /g, "_")),
    text: text.slice(0, 40000),
  };
}

async function traceOne(claim: string): Promise<TracedClaim> {
  const kws = keywords(claim);
  const nums = numbers(claim);

  if (kws.length === 0) {
    return {
      claim,
      label: "Untraceable",
      reason: "No specific, searchable subject in this sentence.",
    };
  }

  let hit: WikiHit | null = null;
  try {
    hit = await wikiSearch(kws.join(" "));
    if (!hit && kws.length > 2) hit = await wikiSearch(kws.slice(0, 3).join(" "));
  } catch {
    hit = null;
  }

  if (!hit) {
    return {
      claim,
      label: "Untraceable",
      reason: "No reference article found for the key terms in this claim.",
    };
  }

  const body = hit.text.toLowerCase();
  const titleLc = hit.title.toLowerCase();
  const matchedKws = kws.filter((k) => body.includes(k) || titleLc.includes(k));
  const flatBody = hit.text.replace(/,/g, "");
  const matchedNums = nums.filter((n) => flatBody.includes(n.replace(/,/g, "")));
  const kwRatio = matchedKws.length / kws.length;

  const source = { sourceTitle: hit.title, sourceUrl: hit.url };

  if (kwRatio >= 0.7 && (nums.length === 0 || matchedNums.length > 0)) {
    return {
      claim,
      label: "Sourced",
      ...source,
      reason: `Reference article covers ${matchedKws.length}/${kws.length} key terms${
        matchedNums.length ? ` and the figure ${matchedNums[0]}` : ""
      }.`,
    };
  }

  if (kwRatio >= 0.35) {
    return {
      claim,
      label: "Weakly Sourced",
      ...source,
      reason:
        nums.length && !matchedNums.length
          ? "Topic is documented, but the specific number in the claim is not in the source."
          : `Related article found, but only ${matchedKws.length}/${kws.length} key terms are confirmed.`,
    };
  }

  return {
    claim,
    label: "Untraceable",
    reason: "Closest article found does not support the specifics of this claim.",
  };
}

export async function traceClaimsImpl(text: string): Promise<TracedClaim[]> {
  const claims = splitClaims(text);
  const out: TracedClaim[] = [];
  for (const c of claims) {
    out.push(await traceOne(c));
  }
  return out;
}
