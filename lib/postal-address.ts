/** Shared address rules for delivery checks, checkout, and server validation. */
export const DEFAULT_DELIVERY_COUNTRY = "IN";
export type DeliveryCountry = { code: string; name: string };

// Static English names keep server and browser rendering identical.
export const DELIVERY_COUNTRIES: readonly DeliveryCountry[] = [
  { code: "AF", name: "Afghanistan" },
  { code: "AX", name: "Åland Islands" },
  { code: "AL", name: "Albania" },
  { code: "DZ", name: "Algeria" },
  { code: "AS", name: "American Samoa" },
  { code: "AD", name: "Andorra" },
  { code: "AO", name: "Angola" },
  { code: "AI", name: "Anguilla" },
  { code: "AQ", name: "Antarctica" },
  { code: "AG", name: "Antigua & Barbuda" },
  { code: "AR", name: "Argentina" },
  { code: "AM", name: "Armenia" },
  { code: "AW", name: "Aruba" },
  { code: "AU", name: "Australia" },
  { code: "AT", name: "Austria" },
  { code: "AZ", name: "Azerbaijan" },
  { code: "BS", name: "Bahamas" },
  { code: "BH", name: "Bahrain" },
  { code: "BD", name: "Bangladesh" },
  { code: "BB", name: "Barbados" },
  { code: "BY", name: "Belarus" },
  { code: "BE", name: "Belgium" },
  { code: "BZ", name: "Belize" },
  { code: "BJ", name: "Benin" },
  { code: "BM", name: "Bermuda" },
  { code: "BT", name: "Bhutan" },
  { code: "BO", name: "Bolivia" },
  { code: "BA", name: "Bosnia & Herzegovina" },
  { code: "BW", name: "Botswana" },
  { code: "BV", name: "Bouvet Island" },
  { code: "BR", name: "Brazil" },
  { code: "IO", name: "British Indian Ocean Territory" },
  { code: "VG", name: "British Virgin Islands" },
  { code: "BN", name: "Brunei" },
  { code: "BG", name: "Bulgaria" },
  { code: "BF", name: "Burkina Faso" },
  { code: "BI", name: "Burundi" },
  { code: "KH", name: "Cambodia" },
  { code: "CM", name: "Cameroon" },
  { code: "CA", name: "Canada" },
  { code: "CV", name: "Cape Verde" },
  { code: "BQ", name: "Caribbean Netherlands" },
  { code: "KY", name: "Cayman Islands" },
  { code: "CF", name: "Central African Republic" },
  { code: "TD", name: "Chad" },
  { code: "CL", name: "Chile" },
  { code: "CN", name: "China" },
  { code: "CX", name: "Christmas Island" },
  { code: "CC", name: "Cocos (Keeling) Islands" },
  { code: "CO", name: "Colombia" },
  { code: "KM", name: "Comoros" },
  { code: "CG", name: "Congo - Brazzaville" },
  { code: "CD", name: "Congo - Kinshasa" },
  { code: "CK", name: "Cook Islands" },
  { code: "CR", name: "Costa Rica" },
  { code: "CI", name: "Côte d’Ivoire" },
  { code: "HR", name: "Croatia" },
  { code: "CU", name: "Cuba" },
  { code: "CW", name: "Curaçao" },
  { code: "CY", name: "Cyprus" },
  { code: "CZ", name: "Czechia" },
  { code: "DK", name: "Denmark" },
  { code: "DJ", name: "Djibouti" },
  { code: "DM", name: "Dominica" },
  { code: "DO", name: "Dominican Republic" },
  { code: "EC", name: "Ecuador" },
  { code: "EG", name: "Egypt" },
  { code: "SV", name: "El Salvador" },
  { code: "GQ", name: "Equatorial Guinea" },
  { code: "ER", name: "Eritrea" },
  { code: "EE", name: "Estonia" },
  { code: "SZ", name: "Eswatini" },
  { code: "ET", name: "Ethiopia" },
  { code: "FK", name: "Falkland Islands" },
  { code: "FO", name: "Faroe Islands" },
  { code: "FJ", name: "Fiji" },
  { code: "FI", name: "Finland" },
  { code: "FR", name: "France" },
  { code: "GF", name: "French Guiana" },
  { code: "PF", name: "French Polynesia" },
  { code: "TF", name: "French Southern Territories" },
  { code: "GA", name: "Gabon" },
  { code: "GM", name: "Gambia" },
  { code: "GE", name: "Georgia" },
  { code: "DE", name: "Germany" },
  { code: "GH", name: "Ghana" },
  { code: "GI", name: "Gibraltar" },
  { code: "GR", name: "Greece" },
  { code: "GL", name: "Greenland" },
  { code: "GD", name: "Grenada" },
  { code: "GP", name: "Guadeloupe" },
  { code: "GU", name: "Guam" },
  { code: "GT", name: "Guatemala" },
  { code: "GG", name: "Guernsey" },
  { code: "GN", name: "Guinea" },
  { code: "GW", name: "Guinea-Bissau" },
  { code: "GY", name: "Guyana" },
  { code: "HT", name: "Haiti" },
  { code: "HM", name: "Heard & McDonald Islands" },
  { code: "HN", name: "Honduras" },
  { code: "HK", name: "Hong Kong SAR China" },
  { code: "HU", name: "Hungary" },
  { code: "IS", name: "Iceland" },
  { code: "IN", name: "India" },
  { code: "ID", name: "Indonesia" },
  { code: "IR", name: "Iran" },
  { code: "IQ", name: "Iraq" },
  { code: "IE", name: "Ireland" },
  { code: "IM", name: "Isle of Man" },
  { code: "IL", name: "Israel" },
  { code: "IT", name: "Italy" },
  { code: "JM", name: "Jamaica" },
  { code: "JP", name: "Japan" },
  { code: "JE", name: "Jersey" },
  { code: "JO", name: "Jordan" },
  { code: "KZ", name: "Kazakhstan" },
  { code: "KE", name: "Kenya" },
  { code: "KI", name: "Kiribati" },
  { code: "XK", name: "Kosovo" },
  { code: "KW", name: "Kuwait" },
  { code: "KG", name: "Kyrgyzstan" },
  { code: "LA", name: "Laos" },
  { code: "LV", name: "Latvia" },
  { code: "LB", name: "Lebanon" },
  { code: "LS", name: "Lesotho" },
  { code: "LR", name: "Liberia" },
  { code: "LY", name: "Libya" },
  { code: "LI", name: "Liechtenstein" },
  { code: "LT", name: "Lithuania" },
  { code: "LU", name: "Luxembourg" },
  { code: "MO", name: "Macao SAR China" },
  { code: "MG", name: "Madagascar" },
  { code: "MW", name: "Malawi" },
  { code: "MY", name: "Malaysia" },
  { code: "MV", name: "Maldives" },
  { code: "ML", name: "Mali" },
  { code: "MT", name: "Malta" },
  { code: "MH", name: "Marshall Islands" },
  { code: "MQ", name: "Martinique" },
  { code: "MR", name: "Mauritania" },
  { code: "MU", name: "Mauritius" },
  { code: "YT", name: "Mayotte" },
  { code: "MX", name: "Mexico" },
  { code: "FM", name: "Micronesia" },
  { code: "MD", name: "Moldova" },
  { code: "MC", name: "Monaco" },
  { code: "MN", name: "Mongolia" },
  { code: "ME", name: "Montenegro" },
  { code: "MS", name: "Montserrat" },
  { code: "MA", name: "Morocco" },
  { code: "MZ", name: "Mozambique" },
  { code: "MM", name: "Myanmar (Burma)" },
  { code: "NA", name: "Namibia" },
  { code: "NR", name: "Nauru" },
  { code: "NP", name: "Nepal" },
  { code: "NL", name: "Netherlands" },
  { code: "NC", name: "New Caledonia" },
  { code: "NZ", name: "New Zealand" },
  { code: "NI", name: "Nicaragua" },
  { code: "NE", name: "Niger" },
  { code: "NG", name: "Nigeria" },
  { code: "NU", name: "Niue" },
  { code: "NF", name: "Norfolk Island" },
  { code: "KP", name: "North Korea" },
  { code: "MK", name: "North Macedonia" },
  { code: "MP", name: "Northern Mariana Islands" },
  { code: "NO", name: "Norway" },
  { code: "OM", name: "Oman" },
  { code: "PK", name: "Pakistan" },
  { code: "PW", name: "Palau" },
  { code: "PS", name: "Palestinian Territories" },
  { code: "PA", name: "Panama" },
  { code: "PG", name: "Papua New Guinea" },
  { code: "PY", name: "Paraguay" },
  { code: "PE", name: "Peru" },
  { code: "PH", name: "Philippines" },
  { code: "PN", name: "Pitcairn Islands" },
  { code: "PL", name: "Poland" },
  { code: "PT", name: "Portugal" },
  { code: "PR", name: "Puerto Rico" },
  { code: "QA", name: "Qatar" },
  { code: "RE", name: "Réunion" },
  { code: "RO", name: "Romania" },
  { code: "RU", name: "Russia" },
  { code: "RW", name: "Rwanda" },
  { code: "WS", name: "Samoa" },
  { code: "SM", name: "San Marino" },
  { code: "ST", name: "São Tomé & Príncipe" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "SN", name: "Senegal" },
  { code: "RS", name: "Serbia" },
  { code: "SC", name: "Seychelles" },
  { code: "SL", name: "Sierra Leone" },
  { code: "SG", name: "Singapore" },
  { code: "SX", name: "Sint Maarten" },
  { code: "SK", name: "Slovakia" },
  { code: "SI", name: "Slovenia" },
  { code: "SB", name: "Solomon Islands" },
  { code: "SO", name: "Somalia" },
  { code: "ZA", name: "South Africa" },
  { code: "GS", name: "South Georgia & South Sandwich Islands" },
  { code: "KR", name: "South Korea" },
  { code: "SS", name: "South Sudan" },
  { code: "ES", name: "Spain" },
  { code: "LK", name: "Sri Lanka" },
  { code: "BL", name: "St. Barthélemy" },
  { code: "SH", name: "St. Helena" },
  { code: "KN", name: "St. Kitts & Nevis" },
  { code: "LC", name: "St. Lucia" },
  { code: "MF", name: "St. Martin" },
  { code: "PM", name: "St. Pierre & Miquelon" },
  { code: "VC", name: "St. Vincent & Grenadines" },
  { code: "SD", name: "Sudan" },
  { code: "SR", name: "Suriname" },
  { code: "SJ", name: "Svalbard & Jan Mayen" },
  { code: "SE", name: "Sweden" },
  { code: "CH", name: "Switzerland" },
  { code: "SY", name: "Syria" },
  { code: "TW", name: "Taiwan" },
  { code: "TJ", name: "Tajikistan" },
  { code: "TZ", name: "Tanzania" },
  { code: "TH", name: "Thailand" },
  { code: "TL", name: "Timor-Leste" },
  { code: "TG", name: "Togo" },
  { code: "TK", name: "Tokelau" },
  { code: "TO", name: "Tonga" },
  { code: "TT", name: "Trinidad & Tobago" },
  { code: "TN", name: "Tunisia" },
  { code: "TR", name: "Türkiye" },
  { code: "TM", name: "Turkmenistan" },
  { code: "TC", name: "Turks & Caicos Islands" },
  { code: "TV", name: "Tuvalu" },
  { code: "UM", name: "U.S. Outlying Islands" },
  { code: "VI", name: "U.S. Virgin Islands" },
  { code: "UG", name: "Uganda" },
  { code: "UA", name: "Ukraine" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "UY", name: "Uruguay" },
  { code: "UZ", name: "Uzbekistan" },
  { code: "VU", name: "Vanuatu" },
  { code: "VA", name: "Vatican City" },
  { code: "VE", name: "Venezuela" },
  { code: "VN", name: "Vietnam" },
  { code: "WF", name: "Wallis & Futuna" },
  { code: "EH", name: "Western Sahara" },
  { code: "YE", name: "Yemen" },
  { code: "ZM", name: "Zambia" },
  { code: "ZW", name: "Zimbabwe" },
];

// Country metadata: https://github.com/google/libaddressinput/wiki/AddressValidationMetadata
// Snapshot of country-level metadata, 2026-12-03. Format checks do not prove delivery availability.
const COUNTRIES_WITHOUT_POSTAL_CODES = new Set("AE AG AO AQ AW BF BI BJ BO BQ BS BV BW BZ CD CF CG CI CK CM CW DJ DM ER FJ GA GD GH GM GQ GY HK JM KI KM KN LC LY ML MO MR MS MW NR NU PA PS QA RW SB SC SL SR SS ST SX SY TD TF TG TK TL TO TV UG VU WS YE ZW".split(" "));
const POSTAL_FORMATS: Record<string, { pattern: RegExp; example: string }> = {
  IN: { pattern: /^(?:[1-9]\d{5})$/, example: "110034" },
  US: { pattern: /^(?:(\d{5})(?:[ \-](\d{4}))?)$/, example: "95014" },
  CA: { pattern: /^(?:[ABCEGHJKLMNPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d)$/, example: "H3Z 2Y7" },
  GB: { pattern: /^(?:GIR ?0AA|(?:(?:AB|AL|B|BA|BB|BD|BF|BH|BL|BN|BR|BS|BT|BX|CA|CB|CF|CH|CM|CO|CR|CT|CV|CW|DA|DD|DE|DG|DH|DL|DN|DT|DY|E|EC|EH|EN|EX|FK|FY|G|GL|GY|GU|HA|HD|HG|HP|HR|HS|HU|HX|IG|IM|IP|IV|JE|KA|KT|KW|KY|L|LA|LD|LE|LL|LN|LS|LU|M|ME|MK|ML|N|NE|NG|NN|NP|NR|NW|OL|OX|PA|PE|PH|PL|PO|PR|RG|RH|RM|S|SA|SE|SG|SK|SL|SM|SN|SO|SP|SR|SS|ST|SW|SY|TA|TD|TF|TN|TQ|TR|TS|TW|UB|W|WA|WC|WD|WF|WN|WR|WS|WV|YO|ZE)(?:\d[\dA-Z]? ?\d[ABD-HJLN-UW-Z]{2}))|BFPO ?\d{1,4})$/, example: "EC1Y 8SY" },
  AU: { pattern: /^(?:\d{4})$/, example: "2060" },
  NZ: { pattern: /^(?:\d{4})$/, example: "6001" },
  DE: { pattern: /^(?:\d{5})$/, example: "26133" },
  FR: { pattern: /^(?:\d{2} ?\d{3})$/, example: "33380" },
  IT: { pattern: /^(?:\d{5})$/, example: "00144" },
  ES: { pattern: /^(?:\d{5})$/, example: "28039" },
  NL: { pattern: /^(?:[1-9]\d{3} ?(?:[A-RT-Z][A-Z]|S[BCE-RT-Z]))$/, example: "1234 AB" },
  BE: { pattern: /^(?:\d{4})$/, example: "4000" },
  CH: { pattern: /^(?:\d{4})$/, example: "2544" },
  AT: { pattern: /^(?:\d{4})$/, example: "1010" },
  SE: { pattern: /^(?:\d{3} ?\d{2})$/, example: "11455" },
  NO: { pattern: /^(?:\d{4})$/, example: "0025" },
  DK: { pattern: /^(?:\d{4})$/, example: "8660" },
  FI: { pattern: /^(?:\d{5})$/, example: "00550" },
  IE: { pattern: /^(?:[\dA-Z]{3} ?[\dA-Z]{4})$/, example: "A65 F4E2" },
  JP: { pattern: /^(?:\d{3}-?\d{4})$/, example: "154-0023" },
  CN: { pattern: /^(?:\d{6})$/, example: "266033" },
  SG: { pattern: /^(?:\d{6})$/, example: "546080" },
  MY: { pattern: /^(?:\d{5})$/, example: "43000" },
  BR: { pattern: /^(?:\d{5}-?\d{3})$/, example: "40301-110" },
  MX: { pattern: /^(?:\d{5})$/, example: "02860" },
  ZA: { pattern: /^(?:\d{4})$/, example: "0083" },
  PK: { pattern: /^(?:\d{5})$/, example: "44000" },
  BD: { pattern: /^(?:\d{4})$/, example: "1340" },
  LK: { pattern: /^(?:\d{5})$/, example: "20000" },
  NP: { pattern: /^(?:\d{5})$/, example: "44601" },
  PL: { pattern: /^(?:\d{2}-\d{3})$/, example: "00-950" },
  PT: { pattern: /^(?:\d{4}-\d{3})$/, example: "2725-079" },
  KR: { pattern: /^(?:\d{5})$/, example: "03051" },
  PH: { pattern: /^(?:\d{4})$/, example: "1008" },
  TH: { pattern: /^(?:\d{5})$/, example: "10150" },
  ID: { pattern: /^(?:\d{5})$/, example: "40115" },
  SA: { pattern: /^(?:\d{5})$/, example: "11564" },
  IL: { pattern: /^(?:\d{5}(?:\d{2})?)$/, example: "9614303" },
};

const COUNTRY_ALIASES: Record<string, string> = {
  UK: "GB",
  USA: "US",
  "UNITED STATES OF AMERICA": "US",
  UAE: "AE",
};

export function getDeliveryCountry(value: unknown): DeliveryCountry | null {
  if (typeof value !== "string") return null;
  const key = value.trim().toUpperCase();
  const code = COUNTRY_ALIASES[key] ?? key;
  return DELIVERY_COUNTRIES.find(
    (country) => country.code === code || country.name.toUpperCase() === key,
  ) ?? null;
}

/** Keep typed separators while editing; never strip letters or leading zeros. */
export function normalizePostalCodeInput(
  value: string,
  _country: string = DEFAULT_DELIVERY_COUNTRY,
): string {
  return value.toUpperCase().replace(/ +/g, " ");
}

/** Canonical value for comparison, persisted addresses and provider requests. */
export function normalizePostalCode(
  value: string,
  country: string = DEFAULT_DELIVERY_COUNTRY,
): string {
  return normalizePostalCodeInput(value, country).trim();
}

export type PostalCodeConfig = {
  label: string;
  placeholder: string;
  required: boolean;
  inputMode: "numeric" | "text";
  maxLength: number;
};

const FOUR_DIGIT_COUNTRIES = new Set("AU NZ BE CH AT NO DK ZA BD PH".split(" "));
const FIVE_DIGIT_COUNTRIES = new Set("DE IT ES FI MY MX PK LK NP KR TH ID SA".split(" "));

export function getPostalCodeConfig(
  country: string = DEFAULT_DELIVERY_COUNTRY,
): PostalCodeConfig {
  const code = getDeliveryCountry(country)?.code ?? "";
  const required = !COUNTRIES_WITHOUT_POSTAL_CODES.has(code);
  const label = code === "IN" ? "PIN code" : code === "US" ? "ZIP code" : "Postal code";
  const numericLength = code === "IN" || code === "CN" || code === "SG" ? 6
    : FOUR_DIGIT_COUNTRIES.has(code) ? 4
      : FIVE_DIGIT_COUNTRIES.has(code) ? 5 : undefined;
  const example = POSTAL_FORMATS[code]?.example;
  return {
    label,
    placeholder: code === "IN" ? "6-digit PIN code"
      : !required ? "Optional"
        : example ? `e.g. ${example}` : "Postal code",
    required,
    inputMode: numericLength ? "numeric" : "text",
    maxLength: numericLength ?? 20,
  };
}

/** Checks a country's format only; a courier quote determines serviceability. */
export function isValidPostalCode(
  value: unknown,
  country: string = DEFAULT_DELIVERY_COUNTRY,
): value is string {
  const destination = getDeliveryCountry(country);
  if (!destination || typeof value !== "string" || /[\r\n\t]/.test(value)) return false;
  const normalized = normalizePostalCode(value, destination.code);
  const config = getPostalCodeConfig(destination.code);
  if (!normalized) return !config.required;
  if (normalized.length > config.maxLength) return false;
  const format = POSTAL_FORMATS[destination.code];
  return format ? format.pattern.test(normalized)
    : /^[A-Z0-9](?:[A-Z0-9 -]{0,18}[A-Z0-9])?$/.test(normalized);
}

export function postalCodeError(country: string = DEFAULT_DELIVERY_COUNTRY): string {
  const destination = getDeliveryCountry(country);
  if (!destination) return "Choose a valid delivery country.";
  if (destination.code === "IN") return "Enter a valid six-digit Indian PIN code.";
  const config = getPostalCodeConfig(destination.code);
  if (!config.required) return `Enter a valid postal code, or leave it blank for ${destination.name}.`;
  const example = POSTAL_FORMATS[destination.code]?.example;
  return `Enter a valid ${config.label.toLowerCase()} for ${destination.name}${example ? ` (for example, ${example})` : ""}.`;
}

