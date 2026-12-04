const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const configurationKeys = [
  "SHIPROCKET_EMAIL",
  "SHIPROCKET_PASSWORD",
  "SHIPROCKET_PICKUP_LOCATION",
];

function printHelp() {
  console.log(`Usage: npm run shiprocket:check -- [--pincode <6 digits>] [--weight <kg>]
       npm run shiprocket:check -- --country <ISO2> [--postal-code <code>] [--weight <kg>]
       npm run shiprocket:quick:check -- [--pincode <6 digits> --latitude <degrees> --longitude <degrees>] [--weight <kg>]

Checks Shiprocket authentication, the configured pickup location, and prepaid rates.
Defaults to a 0.5 kg sample delivered to the pickup location's own pincode.
This is a diagnostic rate sample, not a checkout shipping charge.
Only authentication and read-only lookup requests are made; no shipment is booked.
Quick mode checks the saved pickup coordinates. Supply a complete destination to
also check Quick rates; a successful pickup check alone does not verify Quick access.
International mode checks country-level prepaid rates. Postal codes are optional
for this diagnostic; the provider lookup does not verify postal-code coverage.

Options:
  --pincode  Destination pincode for the rate sample.
  --country  International destination ISO alpha-2 code, such as US, GB or CA.
  --postal-code Optional destination postal code, used only with --country.
  --weight   Positive parcel weight in kilograms (default: 0.5).
  --quick    Use Shiprocket's documented Hyperlocal / Quick rate lookup.
  --latitude Destination latitude, required with --pincode in Quick mode.
  --longitude Destination longitude, required with --pincode in Quick mode.
  --help     Show this help without loading credentials or making requests.`);
}

function parseArguments(argumentsList) {
  const options = { weightKg: 0.5 };
  const seen = new Set();
  for (let index = 0; index < argumentsList.length; index++) {
    const flag = argumentsList[index];
    if (!["--pincode", "--country", "--postal-code", "--weight", "--quick", "--latitude", "--longitude"].includes(flag) || seen.has(flag)) {
      throw new Error("Use each supported option once. See --help.");
    }
    seen.add(flag);
    if (flag === "--quick") { options.quick = true; continue; }
    const value = argumentsList[++index];
    if (flag === "--country") {
      const code = typeof value === "string" ? value.trim().toUpperCase() : "";
      const country = /^[A-Z]{2}$/.test(code) ? getPostalAddress().getDeliveryCountry(code) : null;
      if (!country || country.code !== code) throw new Error("Provide a supported ISO alpha-2 destination country code, such as US, GB or CA.");
      if (code === "IN") throw new Error("Use --pincode for an Indian destination; --country is for international checks.");
      options.deliveryCountryCode = code;
    } else if (flag === "--postal-code") {
      if (value === undefined || value.startsWith("--")) throw new Error("Provide a postal code after --postal-code, or omit that option.");
      options.deliveryPostalCode = value;
    } else if (flag === "--pincode") {
      if (!value || !/^[1-9]\d{5}$/.test(value)) {
        throw new Error("Provide a valid six-digit destination pincode.");
      }
      options.deliveryPincode = value;
    } else if (flag === "--weight") {
      const weightKg = Number(value);
      if (!value || !Number.isFinite(weightKg) || weightKg <= 0) {
        throw new Error("Provide a positive, finite parcel weight in kilograms.");
      }
      options.weightKg = weightKg;
    } else {
      const coordinate = Number(value);
      const limit = flag === "--latitude" ? 90 : 180;
      if (!value?.trim() || !Number.isFinite(coordinate) || Math.abs(coordinate) > limit) {
        throw new Error("Provide valid numeric destination coordinates. See --help.");
      }
      options[flag.slice(2)] = coordinate;
    }
  }
  const hasPoint = options.latitude !== undefined || options.longitude !== undefined;
  if (options.deliveryCountryCode) {
    if (options.quick || options.deliveryPincode || hasPoint) {
      throw new Error("International checks cannot be combined with --quick, --pincode, --latitude or --longitude.");
    }
    const { normalizePostalCode, isValidPostalCode, postalCodeError } = getPostalAddress();
    const suppliedPostalCode = options.deliveryPostalCode ?? "";
    if (suppliedPostalCode.trim() && !isValidPostalCode(suppliedPostalCode, options.deliveryCountryCode)) {
      throw new Error(postalCodeError(options.deliveryCountryCode));
    }
    if (/[\r\n\t]/.test(suppliedPostalCode)) throw new Error("Provide a postal code without control characters.");
    options.deliveryPostalCode = normalizePostalCode(suppliedPostalCode, options.deliveryCountryCode);
  } else if (seen.has("--postal-code")) {
    throw new Error("Use --country with --postal-code for an international destination.");
  }
  if (!options.quick && hasPoint) throw new Error("Destination coordinates are only used with --quick.");
  if (options.quick && (options.deliveryPincode || hasPoint) &&
      (!options.deliveryPincode || options.latitude === undefined || options.longitude === undefined)) {
    throw new Error("Quick rate checks need --pincode, --latitude and --longitude together.");
  }
  return options;
}

function loadLocalModule(relativePath) {
  const ts = require("typescript");
  const filename = path.join(projectRoot, relativePath);
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const localRequire = createRequire(filename);
  const loadedModule = { exports: {} };
  // This CLI runs locally on Node, outside Next's server-component bundler.
  // Use the real integration and bypass only its server-only bundler marker.
  const requireForCli = (name) => name === "server-only" ? {} : localRequire(name);
  new Function("require", "module", "exports", "__filename", "__dirname", outputText)(
    requireForCli,
    loadedModule,
    loadedModule.exports,
    filename,
    path.dirname(filename),
  );
  return loadedModule.exports;
}

let postalAddress;
function getPostalAddress() {
  postalAddress ??= loadLocalModule("lib/postal-address.ts");
  return postalAddress;
}

function printInternationalGuidance(log = console.error) {
  log("No international couriers were returned for this sample. That result alone does not identify the cause.");
  log("Check international shipping activation/KYC and pickup eligibility for this account, then compare the same country and weight in Shiprocket's international dashboard.");
  log("If the dashboard returns rates, ask Shiprocket support to check API access using the sanitized error code and country/weight from this diagnostic.");
}

async function checkInternationalRates(shiprocket, options, log = console.log) {
  const country = getPostalAddress().getDeliveryCountry(options.deliveryCountryCode);
  log(`International sample: ${country.code} (${country.name}), ${options.weightKg} kg prepaid.`);
  log("This is a country-level diagnostic estimate, not a checkout charge or confirmation of postal-code coverage.");
  const rates = await shiprocket.getShiprocketInternationalRates({
    deliveryCountryCode: options.deliveryCountryCode,
    deliveryPostalCode: options.deliveryPostalCode,
    weightKg: options.weightKg,
  });
  log("Authentication: successful. Pickup location: matched the configured nickname.");
  log(`Country-level rate options returned: ${rates.couriers.length}.`);
  if (rates.couriers.length) {
    if (rates.currency === "INR") {
      const amounts = rates.couriers.map((courier) => courier.rate);
      log(`Raw rate range: INR ${Math.min(...amounts).toFixed(2)}-${Math.max(...amounts).toFixed(2)} (before the website's INR 50 addition).`);
    } else {
      log("Rate currency was not confirmed by Shiprocket; monetary amounts are omitted.");
    }
  } else {
    printInternationalGuidance(log);
  }
  log("No order, shipment, courier assignment or pickup was created.");
}

function internationalFailureSummary(error) {
  const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(error.code) ? error.code : "UNKNOWN";
  const status = Number.isInteger(error?.httpStatus) && error.httpStatus >= 100 && error.httpStatus <= 599 ? `, HTTP ${error.httpStatus}` : "";
  return `Shiprocket international check failed (${code}${status}).`;
}

async function main() {
  const argumentsList = process.argv.slice(2);
  if (argumentsList.some((argument) => ["--help", "-h"].includes(argument))) {
    printHelp();
    return;
  }

  let options;
  try {
    options = parseArguments(argumentsList);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }

  const { loadEnvConfig } = require("@next/env");
  loadEnvConfig(projectRoot, process.env.NODE_ENV !== "production", {
    info() {},
    error() { throw new Error("Could not load the project's environment configuration."); },
  });
  let configurationComplete = true;
  for (const key of configurationKeys) {
    const configured = Boolean(process.env[key]?.trim());
    console.log(`${key}: ${configured ? "configured" : "missing"}`);
    configurationComplete &&= configured;
  }
  if (!configurationComplete) {
    console.error("Set the missing server-side values in your local environment, then rerun this check.");
    process.exitCode = 1;
    return;
  }

  const shiprocket = loadLocalModule("lib/shiprocket.ts");
  try {
    if (options.deliveryCountryCode) {
      await checkInternationalRates(shiprocket, options);
      return;
    }
    if (options.quick) {
      await shiprocket.getShiprocketQuickPickupLocation();
      console.log("Authentication: successful. Configured pickup has saved map coordinates.");
      if (!options.deliveryPincode) {
        console.log("To check Quick access/rates, supply --pincode, --latitude and --longitude for a local delivery address.");
        console.log("Quick access and booking are not verified by this pickup-only check.");
        return;
      }
      const rates = await shiprocket.getShiprocketQuickRates({
        deliveryPincode: options.deliveryPincode,
        deliveryLocation: { latitude: options.latitude, longitude: options.longitude },
        weightKg: options.weightKg,
        cod: false,
      });
      console.log(`Quick rate options returned: ${rates.couriers.length}.`);
      if (rates.couriers.length) {
        const amounts = rates.couriers.map((courier) => courier.rate);
        console.log(`Raw rate range: INR ${Math.min(...amounts).toFixed(2)}-${Math.max(...amounts).toFixed(2)} (before the website's INR 50 addition).`);
      } else {
        console.log("No local delivery rate was returned. Confirm Quick access and destination coverage with Shiprocket.");
      }
      console.log("Read-only quote check only. No order, courier assignment or pickup was created.");
      return;
    }
    const pickupLocation = await shiprocket.getShiprocketPickupLocation();
    console.log("Authentication: successful.");
    console.log("Pickup location: matched the configured nickname.");
    const deliveryPincode = options.deliveryPincode ?? pickupLocation.pincode;
    const rates = await shiprocket.getShiprocketRates({
      deliveryPincode,
      weightKg: options.weightKg,
      cod: false,
    });
    console.log(`Sample: ${options.weightKg} kg prepaid, ${options.deliveryPincode ? "using the supplied destination" : "using the pickup pincode as the destination"}.`);
    console.log("This diagnostic sample is not a checkout shipping charge.");
    console.log(`Available couriers: ${rates.couriers.length}.`);
    if (rates.couriers.length > 0) {
      const amounts = rates.couriers.map((courier) => courier.rate);
      console.log(`Sample rate range: INR ${Math.min(...amounts).toFixed(2)}–${Math.max(...amounts).toFixed(2)}.`);
    } else {
      console.log("No couriers were returned for this sample. Try another destination with --pincode.");
    }
    console.log("No order, shipment, or pickup was created.");
  } catch (error) {
    if (error instanceof shiprocket.ShiprocketError) {
      if (options.deliveryCountryCode) {
        console.error(internationalFailureSummary(error));
        if (error.code === "INTERNATIONAL_UNSERVICEABLE") printInternationalGuidance();
      } else {
        const status = Number.isInteger(error.httpStatus) ? `, HTTP ${error.httpStatus}` : "";
        console.error(`Shiprocket check failed (${error.code}${status}): ${error.message}`);
      }
    } else {
      console.error("The Shiprocket check could not complete. No provider response or credentials were logged.");
    }
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error("The local Shiprocket checker could not start. Check dependencies and environment configuration.");
    process.exitCode = 1;
  });
}

module.exports = { parseArguments, checkInternationalRates, internationalFailureSummary, printInternationalGuidance };
