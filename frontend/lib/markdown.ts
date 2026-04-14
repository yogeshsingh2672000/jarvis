import { SourceItem } from "@/lib/types";

const markdownLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gim;

export function extractMarkdownLinks(markdown: string): SourceItem[] {
  const links: SourceItem[] = [];
  const seen = new Set<string>();

  for (const match of markdown.matchAll(markdownLinkRegex)) {
    const title = match[1]?.trim();
    const url = match[2]?.trim();
    if (!title || !url || seen.has(url)) {
      continue;
    }

    seen.add(url);
    links.push({
      title,
      url,
      snippet: "",
    });
  }

  return links;
}

export function mergeSources(primary: SourceItem[], fromMarkdown: SourceItem[]): SourceItem[] {
  const merged: SourceItem[] = [];
  const seen = new Set<string>();

  for (const source of [...primary, ...fromMarkdown]) {
    if (!source.url || seen.has(source.url)) {
      continue;
    }
    seen.add(source.url);
    merged.push(source);
  }

  return merged;
}
