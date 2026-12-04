export interface SocialLink {
  label: string;
  url: string;
}

export const SOCIAL_LINKS_SETTING_KEY = 'social_links';

export const DEFAULT_SOCIAL_LINKS: SocialLink[] = [
  {
    label: 'INSTAGRAM',
    url: 'https://www.instagram.com/lagiism.official',
  },
];

let cachedSocialLinks: SocialLink[] | null = null;

export function parseSocialLinks(
  settings?: Record<string, string> | null
): SocialLink[] {
  const raw = settings?.[SOCIAL_LINKS_SETTING_KEY];
  if (raw !== undefined) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter(
            (item): item is SocialLink =>
              Boolean(item) &&
              typeof item.label === 'string' &&
              typeof item.url === 'string' &&
              item.label.trim().length > 0 &&
              item.url.trim().length > 0
          )
          .map((item) => ({
            label: item.label.trim(),
            url: item.url.trim(),
          }));
        cachedSocialLinks = cleaned;
        return cleaned;
      }
    } catch {
      // Fall through to cached/default
    }
  }
  return cachedSocialLinks ?? DEFAULT_SOCIAL_LINKS;
}

export function serializeSocialLinks(links: SocialLink[]): string {
  const cleaned = links
    .map((item) => ({
      label: item.label.trim().toUpperCase(),
      url: item.url.trim(),
    }))
    .filter((item) => item.label.length > 0 && item.url.length > 0);
  cachedSocialLinks = cleaned;
  return JSON.stringify(cleaned);
}
