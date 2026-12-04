const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./channels/helper.cjs");

const {
  DELIVERY_COUNTRIES,
  getDeliveryCountry,
  normalizePostalCode,
  normalizePostalCodeInput,
  isValidPostalCode,
  getPostalCodeConfig,
  postalCodeError,
} = load("lib/postal-address.ts");

test("delivery countries have stable unique codes and resolve saved names or country codes", () => {
  assert.ok(DELIVERY_COUNTRIES.length >= 249);
  assert.equal(new Set(DELIVERY_COUNTRIES.map(({ code }) => code)).size, DELIVERY_COUNTRIES.length);
  for (const value of ["IN", "in", "India", " India "]) {
    assert.deepEqual(getDeliveryCountry(value), { code: "IN", name: "India" });
  }
  assert.equal(getDeliveryCountry("United States").code, "US");
  assert.equal(getDeliveryCountry("United Kingdom").code, "GB");
  assert.equal(getDeliveryCountry("UAE").code, "AE");
  for (const value of ["ZZ", "Atlantis", "", null, 123]) assert.equal(getDeliveryCountry(value), null);
});

test("postal normalization preserves letters, separators and leading zeros", () => {
  assert.equal(normalizePostalCode("  sw1a  1aa ", "GB"), "SW1A 1AA");
  assert.equal(normalizePostalCode(" k1a 0b1 ", "CA"), "K1A 0B1");
  assert.equal(normalizePostalCode("02108-1234", "US"), "02108-1234");
  assert.equal(normalizePostalCode("0800", "AU"), "0800");
  assert.equal(normalizePostalCodeInput("k1a ", "CA"), "K1A ", "typing a separator must not remove it");
  assert.equal(normalizePostalCode("a123456", "IN"), "A123456", "invalid characters must not silently become a valid PIN");
  assert.equal(normalizePostalCode("1234567", "IN"), "1234567", "normalization must not truncate invalid server input");
});

test("postal formats accept international letters, hyphens and leading zeros without weakening Indian validation", () => {
  for (const [country, postal] of [
    ["IN", "700001"], ["India", "110034"], ["US", "02108"], ["US", "02108-1234"],
    ["CA", "K1A 0B1"], ["CA", "k1a0b1"], ["GB", "SW1A 1AA"], ["GB", "EC1A1BB"],
    ["AU", "0800"], ["NZ", "0110"], ["DE", "01067"], ["FR", "75001"],
    ["SG", "018956"], ["JP", "100-0001"], ["NL", "1012 AB"], ["BR", "01001-000"],
    ["IE", "D02 X285"], ["PL", "00-950"], ["PT", "1000-001"], ["AR", "C1425ABC"],
  ]) assert.equal(isValidPostalCode(postal, country), true, `${country}: ${postal}`);
  for (const [country, postal] of [
    ["IN", "000001"], ["IN", "12345"], ["IN", "1234567"], ["IN", "ABC123"],
    ["US", "1234"], ["US", "ABCDE"], ["CA", "123456"], ["CA", "D1A 0B1"],
    ["GB", "12345"], ["AU", "20001"], ["JP", "123-456"], ["DE", "SW1A 1AA"],
    ["AR", "<script>"], ["AR", "A".repeat(21)], ["ZZ", "12345"], ["IN", "700\n001"],
  ]) assert.equal(isValidPostalCode(postal, country), false, `${country}: ${postal}`);
});

test("destinations without postal codes allow a blank field without fabricating a code", () => {
  for (const country of ["AE", "HK", "MO", "QA"]) {
    assert.equal(getPostalCodeConfig(country).required, false);
    assert.equal(isValidPostalCode("", country), true);
    assert.equal(isValidPostalCode("  ", country), true);
  }
  for (const country of ["IN", "US", "CA", "GB", "AU", "SG"]) {
    assert.equal(getPostalCodeConfig(country).required, true);
    assert.equal(isValidPostalCode("", country), false);
  }
});

test("field hints and validation errors follow the selected country", () => {
  assert.deepEqual(getPostalCodeConfig("IN"), {
    label: "PIN code", placeholder: "6-digit PIN code", required: true, inputMode: "numeric", maxLength: 6,
  });
  assert.equal(getPostalCodeConfig("US").label, "ZIP code");
  assert.equal(getPostalCodeConfig("CA").inputMode, "text");
  assert.equal(getPostalCodeConfig("GB").inputMode, "text");
  assert.match(postalCodeError("CA"), /Canada/);
  assert.match(postalCodeError("IN"), /six-digit Indian PIN code/);
  assert.match(postalCodeError("AE"), /leave it blank/);
  assert.match(postalCodeError("ZZ"), /valid delivery country/);
});
