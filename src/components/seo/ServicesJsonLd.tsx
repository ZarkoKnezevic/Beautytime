import { prepareLinkProps } from '@/lib/adapters/prepareLinkProps';
import { salonId } from '@/components/seo/JsonLd';
import { env, absoluteUrl, storyPath, type Locale } from '@/utils';
import type { StoryblokBlok, StoryblokStory } from '@/types';

const oneLine = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';

/** Every blok of the given component anywhere below `blok`. */
function findBloks(blok: StoryblokBlok, component: string): StoryblokBlok[] {
  if (blok.component === component) return [blok];
  return Object.values(blok).flatMap((value) =>
    Array.isArray(value)
      ? value.flatMap((child) =>
          child && typeof child === 'object' && 'component' in child
            ? findBloks(child as StoryblokBlok, component)
            : []
        )
      : []
  );
}

/**
 * One Offer per price row. A preceding `price_group` label ("Damen", "Herren")
 * prefixes the name so equally named treatments stay distinguishable.
 */
function offers(items: StoryblokBlok[] = []) {
  let group = '';
  return items.flatMap((item) => {
    if (item.component === 'price_group') {
      group = oneLine(item.label);
      return [];
    }
    const label = oneLine(item.label);
    if (item.component !== 'price_row' || !label) return [];
    return [
      {
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: group ? `${group}: ${label}` : label },
      },
    ];
  });
}

/**
 * Structured data for the treatments a page lists, attached to the salon node
 * from JsonLd.tsx via its `@id`. The services page contributes every
 * `service_category` with its price rows; a page that only teases the
 * categories (`service_card`, e.g. the home page) contributes those. Prices
 * are deliberately not emitted.
 */
export default function ServicesJsonLd({
  story,
  locale,
}: {
  story: StoryblokStory;
  locale: Locale;
}) {
  const pageUrl = absoluteUrl(env.app.domain, storyPath(story.full_slug), locale);

  const categories = findBloks(story.content, 'service_category').map((blok) => {
    const description = oneLine(blok.description);
    const anchor = oneLine(blok.anchor);
    return {
      '@type': 'OfferCatalog',
      name: oneLine(blok.title),
      ...(description ? { description } : {}),
      url: anchor ? `${pageUrl}#${anchor}` : pageUrl,
      itemListElement: offers(blok.items),
    };
  });

  const cards = findBloks(story.content, 'service_card').map((blok) => {
    const description = oneLine(blok.description);
    const href = prepareLinkProps({ link: blok.link }).href;
    return {
      '@type': 'OfferCatalog',
      name: oneLine(blok.title),
      ...(description ? { description } : {}),
      ...(href.startsWith('/') ? { url: absoluteUrl(env.app.domain, href, locale) } : {}),
    };
  });

  const itemListElement = (categories.length ? categories : cards).filter((c) => c.name);
  if (!itemListElement.length) return null;

  const salon = {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    '@id': salonId(locale),
    hasOfferCatalog: { '@type': 'OfferCatalog', itemListElement },
  };

  // `<` is escaped so CMS text can never close the script tag.
  const json = JSON.stringify(salon).replace(/</g, '\\u003c');

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
