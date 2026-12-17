/**
 * Which flag to show beside a language, from the visitor's own language list.
 *
 * A flag stands for a country, not a language, so the flag follows the
 * visitor: English with en-AU in the browser's list shows Australia's, with
 * en-GB the United Kingdom's. Nothing leaves the browser to find this out.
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
 * The flag for a language.
 *
 * @param {string} langcode - The language the flag sits beside, such as `en`.
 * @param {string[]} [languages] - The browser's languages, most preferred first.
 * @param {object} [options]
 * @param {boolean} [options.windows] - The browser runs on Windows.
 * @returns {{ region: string, emoji: string, svg: boolean, fallback: boolean }}
 *   The country, its emoji, whether to draw the SVG instead, and whether to
 *   show the language code because neither would show as a flag.
 */
export function flagFor(langcode, languages, { windows = false } = {}) {
  let region = DEFAULT_REGION[langcode] || 'GB'
  for (const tag of languages || []) {
    const [lang, country] = String(tag).split('-')
    if (lang.toLowerCase() !== langcode) continue
    const code = String(country || '').toUpperCase()
    if (COUNTRIES.has(code)) {
      region = code
      break
    }
  }
  const svg = windows && SVG_REGIONS.includes(region)
  return { region, emoji: emojiOf(region), svg, fallback: windows && !svg }
}
