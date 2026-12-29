import {
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
} from "obscenity";

const matcher = new RegExpMatcher({
  ...englishDataset.build(),
  ...englishRecommendedTransformers,
});

export function hasBlockedWord(text: string): boolean {
  // Look past invisible characters and the separators people use to dodge filters.
  const visible = text.normalize("NFKC").replace(/\p{Cf}/gu, "");
  return matcher.hasMatch(visible) || matcher.hasMatch(visible.replace(/[._*-]/g, ""));
}

const LINK =
  /https?:|www\.|\b[a-z0-9-]+\.(app|biz|cc|click|co|com|dev|finance|gg|info|io|link|live|ly|me|net|online|org|ru|shop|site|top|xyz)\b/i;

export const hasLink = (text: string) => LINK.test(text.normalize("NFKC"));

/** Tidies what someone typed: one line, no control characters or stacks of accents. */
export function cleanLine(text: string): string {
  return text
    .replace(/[\p{Cc}\s]+/gu, " ")
    // Invisible characters, and ones that flip the direction of text around them.
    .replace(/[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, "")
    .replace(/(\p{M}{3})\p{M}+/gu, "$1")
    .trim();
}
