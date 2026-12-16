/**
 * Central brand configuration. Every piece of UI that shows identity reads
 * from here (nav, splash, footer, about, contact, metadata, presentation).
 *
 * LOGO: no official logo has been supplied yet. When it arrives, set
 * `logo` to the asset paths (SVG preferred) — the Wordmark component swaps the
 * typographic interim mark for the real logo without layout changes.
 */
export const brand = {
  name: {
    ar: "مؤسسة المنار الدولية لصناعة الدهانات والمعاجين",
    // Working translation — pending official approval (see CONTENT_VERIFICATION.md)
    en: "Al Manar International Paints & Putties Establishment",
  },
  shortName: { ar: "المنار الدولية", en: "AL MANAR INTERNATIONAL" },
  descriptor: { ar: "لصناعة الدهانات والمعاجين", en: "Paints & Putties" },
  established: 1995,
  logo: null as null | { light: string; dark: string; alt: { ar: string; en: string } },
  contact: {
    phoneDisplay: "0799920995",
    phoneIntl: "+962 79 992 0995",
    phoneHref: "tel:+962799920995",
    whatsappNumber: "962799920995",
    facebook: "https://www.facebook.com/profile.php?id=100075695811818",
    facebookReel: "https://www.facebook.com/share/r/1ALqqZ5WYm/?mibextid=wwXIfr",
    // Location: the client-supplied Google Maps link (V7). The earlier Al-Rajeeb text and
    // search link were rejected by the client and removed. Resolved 2026-12-15 in the browser to the
    // Google Maps listing "مؤسسة المنار الدولية لصانعة الدهانات والمعاجين" (category: factory),
    // plus code VXMF+H7J, Amman. The coordinates below come from that resolved listing only.
    location: {
      directions: "https://maps.app.goo.gl/W1KRC7Ve4XWTT5L48",
      lat: 31.8839011,
      lng: 35.9728383,
      plusCode: "VXMF+H7J",
      city: { ar: "عمّان، المملكة الأردنية الهاشمية", en: "Amman, Hashemite Kingdom of Jordan" },
      verified: "2026-12-15",
    },
  },
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
} as const;

export type Brand = typeof brand;
