/**
 * Single source of truth for who operates RechenHafen.
 *
 * Everything that names a person or an address (Impressum, Über uns, author
 * bylines, JSON-LD author/founder) reads from here. Never put placeholder text
 * like "[FILL: …]" into page code again – leave a field empty instead, and the
 * pages fall back to the organisation name or hide the line.
 *
 * Operator details supplied by the owner in Dec 2026 (the address is a virtual office).
 * Empty fields render nothing. Only enter real, current data here: German commercial
 * sites (incl. ad-funded ones) must publish name, address and an e-mail (§ 5 DDG).
 */

export interface SiteOwner {
  /** Real name of the person who writes and maintains the calculators. Empty = show "RechenHafen". */
  editorName: string;
  /** 2–3 true sentences about the editor (shown on /ueber-uns/). Empty = section hidden. */
  editorBio: string;
  /** Public profiles of the editor (LinkedIn, GitHub, …). Only real URLs. */
  editorProfiles: string[];
  /** Mailbox that is actually read. Empty = no contact line is shown anywhere. */
  contactEmail: string;
  impressum: {
    /** Legal entity or full name of the operator. */
    name: string;
    /** Street and house number. */
    street: string;
    /** Postcode, city, country. */
    city: string;
    /** e.g. "Amtsgericht Berlin HRB 12345" – empty if not registered. */
    register: string;
    /** USt-IdNr. – empty if none. */
    vatId: string;
    /** Natural person responsible under § 18 Abs. 2 MStV. Must permanently live in Germany; empty = section hidden. */
    responsiblePerson: string;
    /** Address of that person, if different from the operator address. */
    responsibleAddress: string;
  };
}

export const SITE_OWNER: SiteOwner = {
  editorName: '',
  editorBio: '',
  editorProfiles: [],
  contactEmail: 'abbasi.bilal2000@gmail.com',
  impressum: {
    name: 'Bilal Abbasi',
    street: 'Mönckebergstraße 10',
    city: '20095 Hamburg, Deutschland',
    register: '',
    vatId: '',
    responsiblePerson: '',
    responsibleAddress: '',
  },
};

const ORG_NAME = 'RechenHafen';
const ABOUT_URL = 'https://rechenhafen.de/ueber-uns/';

/** Name shown in bylines: the real editor if set, otherwise the site name. */
export const AUTHOR_DISPLAY_NAME = SITE_OWNER.editorName.trim() || ORG_NAME;

/** JSON-LD author node: a Person only when a real name exists, otherwise the Organization. */
export function authorSchema() {
  const name = SITE_OWNER.editorName.trim();
  return name
    ? { '@type': 'Person', name, url: ABOUT_URL }
    : { '@type': 'Organization', name: ORG_NAME, url: ABOUT_URL };
}

/**
 * Contact address for <ContactEmailButton>, Base64-encoded so it is not readable in the page source.
 * Never render SITE_OWNER.contactEmail directly (owner decision, Dec 2026).
 */
export function encodedContactEmail(): string {
  return Buffer.from(SITE_OWNER.contactEmail, 'utf-8').toString('base64');
}

/** True once all fields required for a lawful Impressum are filled. */
export function isImpressumComplete(): boolean {
  const i = SITE_OWNER.impressum;
  return [i.name, i.street, i.city, SITE_OWNER.contactEmail].every((v) => v.trim().length > 0);
}
