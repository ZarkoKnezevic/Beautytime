import { prepareLinkProps } from '@/lib/adapters/prepareLinkProps';
import { SITE_META } from '@/constants';
import { env, absoluteUrl, type Locale } from '@/utils';
import type { StoryblokBlok } from '@/types';

const asText = (v: unknown): string => (typeof v === 'string' ? v : '');

/**
 * Parse the footer's free-text address ("Street 1\n1234 City, Country") into
 * schema.org PostalAddress parts. Anything that does not match is left out
 * rather than guessed.
 */
function parseAddress(text: string) {
  const [street = '', cityLine = ''] = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const m = cityLine.match(/^(\d{4,5})\s+([^,]+)/);
  if (!street || !m) return null;
  return {
    '@type': 'PostalAddress',
    streetAddress: street,
    postalCode: m[1],
    addressLocality: m[2].trim(),
    addressCountry: 'AT',
  };
}

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAYS: Record<string, string> = {
  montag: 'Monday',
  dienstag: 'Tuesday',
  mittwoch: 'Wednesday',
  donnerstag: 'Thursday',
  freitag: 'Friday',
  samstag: 'Saturday',
  sonntag: 'Sunday',
  ...Object.fromEntries(WEEK.map((d) => [d.toLowerCase(), d])),
};

const hhmm = (t: string) => t.replace('.', ':').padStart(5, '0');

/**
 * Parse the footer's free-text opening hours ("Montag–Freitag: 08:30–20:00 Uhr")
 * into schema.org OpeningHoursSpecification entries. Lines without a time
 * range (closed days) and anything that does not match are left out rather
 * than guessed.
 */
function parseOpeningHours(text: string) {
  return text.split('\n').flatMap((line) => {
    const m = line.match(
      /^\s*(\p{L}+)(?:\s*[–-]\s*(\p{L}+))?\s*:\s*(\d{1,2}[:.]\d{2})\s*[–-]\s*(\d{1,2}[:.]\d{2})/u
    );
    if (!m) return [];
    const from = WEEK.indexOf(DAYS[m[1].toLowerCase()]);
    const to = m[2] ? WEEK.indexOf(DAYS[m[2].toLowerCase()]) : from;
    if (from < 0 || to < from) return [];
    return [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: WEEK.slice(from, to + 1),
        opens: hhmm(m[3]),
        closes: hhmm(m[4]),
      },
    ];
  });
}

/** `@id` of the salon node, so other JSON-LD on a page can extend it. */
export const salonId = (locale: Locale) => `${absoluteUrl(env.app.domain, '/', locale)}#salon`;

/**
 * Structured data for the salon (BeautySalon) and the site (WebSite), built
 * solely from the CMS footer: name, address, phone, e-mail, Instagram, logo,
 * opening hours. Treatments are added per page by ServicesJsonLd; prices and
 * ratings are deliberately not emitted.
 */
export default function JsonLd({
  footer,
  locale,
}: {
  footer: StoryblokBlok | null;
  locale: Locale;
}) {
  const site = SITE_META[locale];
  const url = absoluteUrl(env.app.domain, '/', locale);
  const phone = prepareLinkProps({ link: footer?.phone_link }).href.replace(/^tel:/, '');
  const instagram = prepareLinkProps({ link: footer?.instagram_link }).href;
  const email = asText(footer?.email);
  const logo = asText(footer?.logo?.filename);
  const address = parseAddress(asText(footer?.address));
  const hours = parseOpeningHours(asText(footer?.hours));
  const mapQuery = address
    ? `${site.siteName}, ${address.streetAddress}, ${address.postalCode} ${address.addressLocality}`
    : '';

  const salon = {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    '@id': salonId(locale),
    name: site.siteName,
    description: site.description,
    url,
    ...(logo ? { image: logo, logo } : {}),
    ...(phone ? { telephone: phone } : {}),
    ...(email ? { email } : {}),
    ...(address
      ? {
          address,
          areaServed: { '@type': 'City', name: address.addressLocality },
          hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`,
        }
      : {}),
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    ...(instagram && instagram !== '#' ? { sameAs: [instagram] } : {}),
  };

  const website = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${url}#website`,
    name: site.siteName,
    url,
    inLanguage: locale === 'de' ? 'de-AT' : 'en',
    publisher: { '@id': salon['@id'] },
  };

  // `<` is escaped so CMS text can never close the script tag.
  const json = JSON.stringify([salon, website]).replace(/</g, '\\u003c');

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
