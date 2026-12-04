const test = require("node:test");
const assert = require("node:assert/strict");
const { parseArguments, checkInternationalRates, internationalFailureSummary, printInternationalGuidance } = require("../scripts/check-shiprocket.cjs");

test("Shiprocket diagnostic keeps domestic and Quick argument behavior", () => {
  assert.deepEqual(parseArguments([]), { weightKg: 0.5 });
  assert.deepEqual(parseArguments(["--pincode", "700001", "--weight", "1.25"]), { deliveryPincode: "700001", weightKg: 1.25 });
  assert.deepEqual(parseArguments(["--quick"]), { quick: true, weightKg: 0.5 });
  assert.deepEqual(parseArguments(["--quick", "--pincode", "700001", "--latitude", "22.5", "--longitude", "88.3"]), {
    quick: true, deliveryPincode: "700001", latitude: 22.5, longitude: 88.3, weightKg: 0.5,
  });
  assert.throws(() => parseArguments(["--quick", "--pincode", "700001"]), /together/);
  assert.throws(() => parseArguments(["--latitude", "22.5"]), /only used with --quick/);
});

test("international diagnostic normalizes ISO codes and optional postal codes", () => {
  assert.deepEqual(parseArguments(["--country", "us"]), { deliveryCountryCode: "US", deliveryPostalCode: "", weightKg: 0.5 });
  assert.deepEqual(parseArguments(["--postal-code", " sw1a 1aa ", "--weight", "2", "--country", "gb"]), {
    deliveryCountryCode: "GB", deliveryPostalCode: "SW1A 1AA", weightKg: 2,
  });
  assert.deepEqual(parseArguments(["--country", "US", "--postal-code", "02108-1234"]), {
    deliveryCountryCode: "US", deliveryPostalCode: "02108-1234", weightKg: 0.5,
  });
  assert.deepEqual(parseArguments(["--country", "AE", "--postal-code", ""]), {
    deliveryCountryCode: "AE", deliveryPostalCode: "", weightKg: 0.5,
  });
});

test("international diagnostic rejects incompatible, unknown and malformed flags before network work", () => {
  for (const args of [
    ["--country", "IN"], ["--country", "UK"], ["--country", "ZZ"], ["--country", "United States"],
    ["--country", "US", "--quick"], ["--country", "US", "--pincode", "700001"],
    ["--country", "US", "--latitude", "22.5"], ["--country", "US", "--longitude", "88.3"],
    ["--postal-code", "02108"], ["--country", "US", "--postal-code"],
    ["--country", "CA", "--postal-code", "123456"], ["--country", "US", "--postal-code", "\n"],
    ["--country", "US", "--country", "CA"], ["--country", "US", "--weight", "0"],
    ["--country", "US", "--weight", "Infinity"], ["--country", "US", "--token", "secret"],
  ]) assert.throws(() => parseArguments(args), undefined, JSON.stringify(args));
});

test("international diagnostic calls only the rate lookup and never prints postal codes, pickup addresses or provider details", async () => {
  const calls = [];
  const logs = [];
  await checkInternationalRates({
    getShiprocketInternationalRates: async input => {
      calls.push(input);
      return { currency: "INR", couriers: [{ rate: 1200, name: "private provider detail" }, { rate: 1500 }], pickupLocation: { address: "private pickup address" } };
    },
  }, parseArguments(["--country", "GB", "--postal-code", "SW1A 1AA", "--weight", "2"]), line => logs.push(line));
  assert.deepEqual(calls, [{ deliveryCountryCode: "GB", deliveryPostalCode: "SW1A 1AA", weightKg: 2 }]);
  const output = logs.join("\n");
  assert.match(output, /GB \(United Kingdom\), 2 kg prepaid/);
  assert.match(output, /rate options returned: 2/);
  assert.match(output, /INR 1200\.00-1500\.00/);
  assert.match(output, /not a checkout charge or confirmation of postal-code coverage/);
  assert.doesNotMatch(output, /SW1A|private provider detail|private pickup address/);
});

test("unconfirmed international currency is not presented as INR", async () => {
  const logs = [];
  await checkInternationalRates({ getShiprocketInternationalRates: async () => ({ currency: null, couriers: [{ rate: 1234.56 }] }) },
    parseArguments(["--country", "US"]), line => logs.push(line));
  assert.match(logs.join("\n"), /currency was not confirmed/);
  assert.doesNotMatch(logs.join("\n"), /1234\.56|INR/);
});

test("international failures expose sanitized machine codes and actionable guidance without asserting a cause", () => {
  assert.equal(internationalFailureSummary({ code: "INTERNATIONAL_UNSERVICEABLE", httpStatus: 422, message: "secret response" }),
    "Shiprocket international check failed (INTERNATIONAL_UNSERVICEABLE, HTTP 422).");
  assert.equal(internationalFailureSummary({ code: "secret\nresponse", httpStatus: 999, message: "secret response" }),
    "Shiprocket international check failed (UNKNOWN).");
  const lines = [];
  printInternationalGuidance(line => lines.push(line));
  assert.match(lines.join("\n"), /does not identify the cause/);
  assert.match(lines.join("\n"), /activation\/KYC and pickup eligibility/);
  assert.match(lines.join("\n"), /same country and weight.*dashboard/);
});
