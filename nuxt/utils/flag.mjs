/**
 * Which flag to show beside a language, from where the visitor is.
 *
 * A flag stands for a country, not a language, so the flag follows the
 * visitor. The clock's time zone says where they are, and wins when that
 * country speaks the language: Chrome in Australia commonly reports en-US,
 * and Australia/Sydney still shows Australia's flag beside English. Then
 * the browser's own language list: en-GB, es-MX. Nothing leaves the browser
 * to find this out.
 */

/** The flag for a language when the browser names no country for it. */
export const DEFAULT_REGION = { en: 'GB', es: 'ES' }

/**
 * Countries with a flag drawn as SVG, for Windows, whose emoji font shows a
 * flag as its two letters. Where English and Spanish are spoken most.
 */
export const SVG_REGIONS = [
  'AU',
  'GB',
  'US',
  'NZ',
  'CA',
  'IE',
  'ES',
  'MX',
  'AR',
  'CO',
  'CL',
  'PE',
]

// ISO 3166-1 alpha-2: the codes with a flag emoji.
const COUNTRIES = new Set(
  (
    'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ ' +
    'CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR ' +
    'GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP ' +
    'KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT ' +
    'MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW ' +
    'SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG ' +
    'UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'
  ).split(' ')
)

/** A country's flag emoji: its two letters as regional indicator symbols. */
const emojiOf = (region) =>
  String.fromCodePoint(
    ...[...region].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)
  )

/**
 * Time zones of the countries that speak the site's languages, by zone
 * prefix or whole zone. Zones elsewhere, or shared ones such as UTC, name
 * no country.
 */
const ZONES = {
  en: [
    ['Australia/', 'AU'],
    ['Antarctica/Macquarie', 'AU'],
    ['Pacific/Auckland', 'NZ'],
    ['Pacific/Chatham', 'NZ'],
    ['Europe/London', 'GB'],
    ['Europe/Belfast', 'GB'],
    ['Europe/Dublin', 'IE'],
    ['America/New_York', 'US'],
    ['America/Chicago', 'US'],
    ['America/Denver', 'US'],
    ['America/Los_Angeles', 'US'],
    ['America/Phoenix', 'US'],
    ['America/Anchorage', 'US'],
    ['America/Detroit', 'US'],
    ['America/Boise', 'US'],
    ['America/Indiana/', 'US'],
    ['America/Kentucky/', 'US'],
    ['America/North_Dakota/', 'US'],
    ['Pacific/Honolulu', 'US'],
    ['America/Toronto', 'CA'],
    ['America/Vancouver', 'CA'],
    ['America/Edmonton', 'CA'],
    ['America/Winnipeg', 'CA'],
    ['America/Halifax', 'CA'],
    ['America/St_Johns', 'CA'],
    ['America/Regina', 'CA'],
  ],
  es: [
    ['Europe/Madrid', 'ES'],
    ['Atlantic/Canary', 'ES'],
    ['Africa/Ceuta', 'ES'],
    ['America/Mexico_City', 'MX'],
    ['America/Cancun', 'MX'],
    ['America/Monterrey', 'MX'],
    ['America/Merida', 'MX'],
    ['America/Tijuana', 'MX'],
    ['America/Chihuahua', 'MX'],
    ['America/Hermosillo', 'MX'],
    ['America/Mazatlan', 'MX'],
    ['America/Matamoros', 'MX'],
    ['America/Bahia_Banderas', 'MX'],
    ['America/Argentina/', 'AR'],
    ['America/Buenos_Aires', 'AR'],
    ['America/Bogota', 'CO'],
    ['America/Santiago', 'CL'],
    ['America/Punta_Arenas', 'CL'],
    ['Pacific/Easter', 'CL'],
    ['America/Lima', 'PE'],
  ],
}

/** The country a time zone is in, when it speaks the language. */
const zoneRegion = (langcode, timeZone) => {
  const zone = String(timeZone || '')
  const hit = (ZONES[langcode] || []).find(([name]) =>
    name.endsWith('/') ? zone.startsWith(name) : zone === name
  )
  return hit ? hit[1] : null
}

/**
 * The flag for a language.
 *
 * @param {string} langcode - The language the flag sits beside, such as `en`.
 * @param {string[]} [languages] - The browser's languages, most preferred first.
 * @param {object} [options]
 * @param {boolean} [options.windows] - The browser runs on Windows.
 * @param {string} [options.timeZone] - The clock's IANA time zone.
 * @returns {{ region: string, emoji: string, svg: boolean, fallback: boolean }}
 *   The country, its emoji, whether to draw the SVG instead, and whether to
 *   show the language code because neither would show as a flag.
 */
export function flagFor(
  langcode,
  languages,
  { windows = false, timeZone } = {}
) {
  let region = zoneRegion(langcode, timeZone)
  for (const tag of region ? [] : languages || []) {
    // The region follows the language, or a script such as Latn in
    // en-Latn-AU. Anything later, such as the extension in en-u-ca-gregory,
    // is not a region.
    const [lang, ...rest] = String(tag).split(/[-_]/)
    const at = /^[a-z]{4}$/i.test(rest[0] || '') ? 1 : 0
    const country = /^([a-z]{2}|\d{3})$/i.test(rest[at] || '') ? rest[at] : ''
    if (lang.toLowerCase() !== langcode) continue
    const code = String(country || '').toUpperCase()
    if (COUNTRIES.has(code)) {
      region = code
      break
    }
  }
  region = region || DEFAULT_REGION[langcode] || 'GB'
  const svg = windows && SVG_REGIONS.includes(region)
  return { region, emoji: emojiOf(region), svg, fallback: windows && !svg }
}
