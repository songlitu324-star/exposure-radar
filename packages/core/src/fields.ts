import type { Severity } from "./schema";

export type FieldCategory =
  | "password"
  | "financial"
  | "government"
  | "phone"
  | "address"
  | "dob"
  | "identity"
  | "email"
  | "username"
  | "ip"
  | "company"
  | "other";

export const FIELD_WEIGHTS: Record<FieldCategory, number> = {
  password: 16,
  financial: 15,
  government: 14,
  phone: 6,
  address: 6,
  dob: 6,
  identity: 4,
  email: 3,
  username: 3,
  ip: 3,
  company: 2,
  other: 1
};

export const FIELD_LABELS: Record<FieldCategory, string> = {
  password: "密码",
  financial: "财务/支付信息",
  government: "证件/身份号码",
  phone: "手机号",
  address: "住址/位置",
  dob: "出生日期",
  identity: "真实姓名",
  email: "邮箱地址",
  username: "用户名/昵称",
  ip: "IP/设备信息",
  company: "公司/职业信息",
  other: "其他信息"
};

export const HIGH_RISK_FIELDS: readonly FieldCategory[] = ["password", "financial", "government"];
export const PERSONAL_INFO_FIELDS: readonly FieldCategory[] = [
  "phone",
  "address",
  "dob",
  "identity",
  "company"
];

function normalizeToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

const EXPLICIT_FIELD_MAP: Record<string, FieldCategory> = {
  password: "password",
  passwords: "password",
  pass: "password",
  pass_hash: "password",
  passhash: "password",
  password_hash: "password",
  hashed_password: "password",
  hashed_passwords: "password",
  hashed_pass: "password",
  security_questions_and_answers: "password",
  security_question: "password",
  security_questions: "password",
  auth_tokens: "password",
  auth_token: "password",
  authentication_tokens: "password",
  pin: "password",
  pin_code: "password",
  passcode: "password",

  credit_card: "financial",
  credit_cards: "financial",
  credit_card_info: "financial",
  card: "financial",
  cards: "financial",
  card_number: "financial",
  bank_account: "financial",
  bank_accounts: "financial",
  bank_account_numbers: "financial",
  iban: "financial",
  ibans: "financial",
  financial_transactions: "financial",
  account_balances: "financial",
  account_balance: "financial",
  payment: "financial",
  payments: "financial",
  payment_info: "financial",

  ssn: "government",
  social_security_numbers: "government",
  social_security_number: "government",
  passport: "government",
  passports: "government",
  passport_number: "government",
  passport_numbers: "government",
  national_id: "government",
  national_ids: "government",
  government_issued_ids: "government",
  government_ids: "government",
  government_id: "government",
  driver_license: "government",
  driver_licenses: "government",
  drivers_license: "government",
  driver_license_number: "government",
  id_card: "government",
  id_cards: "government",
  id_number: "government",

  phone: "phone",
  phones: "phone",
  phone_number: "phone",
  phone_numbers: "phone",
  mobile: "phone",
  mobiles: "phone",
  mobile_number: "phone",
  mobile_phones: "phone",

  address: "address",
  addresses: "address",
  physical_address: "address",
  physical_addresses: "address",
  street: "address",
  street_address: "address",
  street_addresses: "address",
  city: "address",
  cities: "address",
  state: "address",
  states: "address",
  zip: "address",
  zips: "address",
  zip_code: "address",
  zip_codes: "address",
  postal_code: "address",
  postal_codes: "address",
  country: "address",
  countries: "address",
  location: "address",
  billing_address: "address",
  billing_addresses: "address",
  shipping_address: "address",
  shipping_addresses: "address",

  dob: "dob",
  dobs: "dob",
  date_of_birth: "dob",
  dates_of_birth: "dob",
  birth_date: "dob",
  birth_dates: "dob",
  birthdate: "dob",
  birthday: "dob",

  first_name: "identity",
  first_names: "identity",
  last_name: "identity",
  last_names: "identity",
  middle_name: "identity",
  middle_names: "identity",
  full_name: "identity",
  full_names: "identity",
  name: "identity",
  names: "identity",
  real_name: "identity",
  real_names: "identity",
  surname: "identity",
  surnames: "identity",
  given_name: "identity",
  given_names: "identity",

  email: "email",
  emails: "email",
  email_address: "email",
  email_addresses: "email",

  username: "username",
  usernames: "username",
  user_name: "username",
  user_names: "username",
  profile_name: "username",
  profile_names: "username",
  nickname: "username",
  nicknames: "username",
  nick: "username",
  login: "username",
  logins: "username",
  screen_name: "username",
  handle: "username",

  ip: "ip",
  ips: "ip",
  ip_address: "ip",
  ip_addresses: "ip",
  ip_address_1: "ip",
  ip_address_2: "ip",
  ip1: "ip",
  ip2: "ip",
  device: "ip",
  devices: "ip",
  device_info: "ip",
  device_information: "ip",
  user_agent: "ip",
  browser_fingerprint: "ip",

  company: "company",
  companies: "company",
  company_name: "company",
  company_names: "company",
  employer: "company",
  employers: "company",
  job_title: "company",
  job_titles: "company",
  occupation: "company",
  occupations: "company",
  work: "company"
};

/** 把数据源返回的字段名归一化为可解释、可计分的有限类别。 */
export function normalizeField(raw: string): FieldCategory {
  if (typeof raw !== "string") return "other";
  const token = normalizeToken(raw);
  if (!token) return "other";

  const explicit = EXPLICIT_FIELD_MAP[token];
  if (explicit) return explicit;

  const tokens = new Set(token.split("_").filter(Boolean));
  const has = (...values: string[]): boolean => values.some((value) => tokens.has(value));
  const contains = (...values: string[]): boolean => values.some((value) => token.includes(value));

  if (
    contains("password", "passwd", "pass_hash", "security_question", "auth_token") ||
    has("pass", "passcode", "pin", "hash", "hashed", "salt", "credential", "credentials", "token", "tokens")
  ) {
    return "password";
  }
  if (
    contains("credit_card", "card_number", "bank_account", "financial", "account_balance", "payment") ||
    has("card", "cards", "bank", "banking", "iban", "balance", "payment", "payments")
  ) {
    return "financial";
  }
  if (
    contains("passport", "ssn", "national_id", "government", "driver_license", "drivers_license", "id_card") ||
    has("ssn", "passport", "passports")
  ) {
    return "government";
  }
  if (contains("phone", "mobile") || has("phone", "phones", "mobile", "mobiles")) {
    return "phone";
  }
  if (
    contains("address", "billing_address", "shipping_address") ||
    has("street", "city", "cities", "state", "states", "zip", "postal", "country", "countries", "location")
  ) {
    return "address";
  }
  if (contains("birth", "birthday", "birthdate") || has("dob", "dobs")) {
    return "dob";
  }
  if (contains("email")) {
    return "email";
  }
  if (
    contains("username", "user_name", "profile_name", "screen_name") ||
    has("nickname", "nick", "login", "logins", "handle")
  ) {
    return "username";
  }
  if (
    contains("ip_address", "device", "fingerprint") ||
    has("ip", "ips", "ip1", "ip2", "user_agent")
  ) {
    return "ip";
  }
  if (contains("company", "employer", "job_title", "occupation") || has("work", "workplace")) {
    return "company";
  }
  if (has("name", "names", "surname", "surnames", "given", "first", "last", "middle") || contains("first_name", "last_name", "full_name")) {
    return "identity";
  }
  return "other";
}

export function normalizeFields(rawFields: readonly string[]): FieldCategory[] {
  const seen = new Set<FieldCategory>();
  const result: FieldCategory[] = [];
  for (const raw of rawFields) {
    const category = normalizeField(raw);
    if (seen.has(category)) continue;
    seen.add(category);
    result.push(category);
  }
  return result;
}

export function computeBreachImpact(fieldCategories: readonly FieldCategory[], sourceCount: number): number {
  const fieldSum = fieldCategories.reduce((sum, category) => sum + FIELD_WEIGHTS[category], 0);
  const sources = Math.max(1, sourceCount);
  const countBonus = Math.min(10, Math.floor(Math.log2(sources)) * 2);
  return Math.min(55, 8 + fieldSum + countBonus);
}

export function assessBreachSeverity(
  fieldCategories: readonly FieldCategory[],
  sourceCount: number
): Severity {
  const hasPassword = fieldCategories.includes("password");
  const hasHighRisk = fieldCategories.some(
    (category) => category === "financial" || category === "government"
  );
  if (hasPassword && hasHighRisk) return "critical";
  if (hasPassword || hasHighRisk) return "high";
  const hasPersonal = fieldCategories.some(
    (category) =>
      category === "phone" ||
      category === "address" ||
      category === "dob" ||
      category === "identity"
  );
  if (hasPersonal || sourceCount >= 5) return "medium";
  return "low";
}
