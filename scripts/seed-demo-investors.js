#!/usr/bin/env node
/*
 * DEMO INVESTOR SEED — EXPLICIT, IDEMPOTENT, NON-DESTRUCTIVE
 *
 * Inserts the fictional investor profiles from lib/demoInvestors.json into the
 * database named in MONGODB_URI.
 *
 * Safety properties:
 *  - Requires PITCHCONNECT_SEED_DEMO_INVESTORS=1.
 *  - Requires PITCHCONNECT_SEED_CONFIRM_DB to exactly match the database name.
 *  - Requires an additional opt-in when the process looks production-like.
 *  - Uses $setOnInsert only. Existing records are never updated or deleted.
 *  - Uses stable demoKey values so repeated runs do not create duplicates.
 *  - Creates disabled-by-unknown-password demo user records for the investor
 *    foreign keys; their random passwords are never printed or stored in
 *    plaintext.
 *  - Never prints MONGODB_URI or credentials.
 *
 * See docs/demo-investors.md for the PowerShell command.
 */
const fs = require('fs');
const path = require('path');
const Module = require('module');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { transformSync } = require('next/dist/build/swc');
const { hashPassword } = require('../lib/password');
const demoInvestors = require('../lib/demoInvestors.json');

function fail(message) {
  console.error(`[demo-investor-seed] ${message}`);
  process.exit(1);
}

/** Load an existing ESM model without duplicating its schema. */
function loadEsmModel(relativePath, modelName) {
  const modelPath = path.resolve(__dirname, '..', relativePath);
  const source = fs.readFileSync(modelPath, 'utf8');
  const { code } = transformSync(source, {
    filename: modelPath,
    jsc: { parser: { syntax: 'ecmascript' }, target: 'es2017' },
    module: { type: 'commonjs' },
  });

  const compiled = new Module(modelPath, module);
  compiled.filename = modelPath;
  compiled.paths = Module._nodeModulePaths(path.dirname(modelPath));
  compiled._compile(code, modelPath);

  const Model = compiled.exports.default || compiled.exports;
  if (!Model || !Model.schema || Model.modelName !== modelName) {
    throw new Error(`Could not load the existing ${modelName} model from ${relativePath}`);
  }
  return Model;
}

if (process.env.PITCHCONNECT_SEED_DEMO_INVESTORS !== '1') {
  fail('Set PITCHCONNECT_SEED_DEMO_INVESTORS=1 to confirm the demo investor seed.');
}

const rawUri = process.env.MONGODB_URI;
if (!rawUri) fail('MONGODB_URI is required.');

let parsedUri;
try {
  parsedUri = new URL(rawUri);
} catch (err) {
  fail('MONGODB_URI could not be parsed.');
}

if (!['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol)) {
  fail('MONGODB_URI must use mongodb:// or mongodb+srv://.');
}

const dbName = decodeURIComponent(parsedUri.pathname.replace(/^\//, '').split('/')[0]);
if (!dbName) fail('MONGODB_URI must include an explicit database name.');
if (process.env.PITCHCONNECT_SEED_CONFIRM_DB !== dbName) {
  fail('Set PITCHCONNECT_SEED_CONFIRM_DB to the exact database name in MONGODB_URI.');
}

const productionLike =
  process.env.NODE_ENV === 'production' ||
  process.env.VERCEL === '1' ||
  (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== 'development');

if (productionLike && process.env.PITCHCONNECT_ALLOW_DEMO_SEED_IN_PRODUCTION !== '1') {
  fail(
    'This process looks production-like. Set PITCHCONNECT_ALLOW_DEMO_SEED_IN_PRODUCTION=1 only after explicit approval.'
  );
}

if (!Array.isArray(demoInvestors) || demoInvestors.length < 10 || demoInvestors.length > 15) {
  fail('lib/demoInvestors.json must contain between 10 and 15 demo investor profiles.');
}

const seenKeys = new Set();
for (const investor of demoInvestors) {
  if (!investor.demoKey || !/^[a-z0-9-]+$/.test(investor.demoKey)) {
    fail('Every demo investor needs a unique lowercase demoKey using letters, numbers, or hyphens.');
  }
  if (seenKeys.has(investor.demoKey)) fail(`Duplicate demoKey: ${investor.demoKey}`);
  seenKeys.add(investor.demoKey);

  if (!investor.fullName || !investor.organization || !investor.biography || !investor.location) {
    fail(`Demo investor ${investor.demoKey} is missing required profile text.`);
  }
  if (investor.isDemo !== true || investor.isVerified !== false) {
    fail(`Demo investor ${investor.demoKey} must be marked isDemo=true and isVerified=false.`);
  }
  if (investor.linkedinUrl) {
    fail(`Demo investor ${investor.demoKey} must not include a LinkedIn URL.`);
  }
  if (Array.isArray(investor.portfolioCompanies) && investor.portfolioCompanies.length > 0) {
    fail(`Demo investor ${investor.demoKey} must not claim portfolio companies.`);
  }
  if (
    !Array.isArray(investor.preferredIndustries) ||
    investor.preferredIndustries.length === 0 ||
    !Array.isArray(investor.investmentInterests) ||
    investor.investmentInterests.length === 0 ||
    !Array.isArray(investor.preferredStages) ||
    investor.preferredStages.length === 0
  ) {
    fail(`Demo investor ${investor.demoKey} needs industries, interests, and stages.`);
  }
  if (
    !Number.isFinite(investor.checkSizeMin) ||
    !Number.isFinite(investor.checkSizeMax) ||
    investor.checkSizeMin <= 0 ||
    investor.checkSizeMax < investor.checkSizeMin
  ) {
    fail(`Demo investor ${investor.demoKey} has an invalid investment range.`);
  }
}

async function main() {
  const User = loadEsmModel('models/User.js', 'User');
  const Investor = loadEsmModel('models/Investor.js', 'Investor');

  await mongoose.connect(rawUri, { serverSelectionTimeoutMS: 15000 });
  await User.init();
  await Investor.init();

  // A single random, unprintable password is hashed for the demo accounts. The
  // accounts are not intended to be used to sign in.
  const unknownPasswordHash = await hashPassword(crypto.randomBytes(32).toString('hex'));

  let usersInserted = 0;
  let investorsInserted = 0;
  let investorsExisting = 0;

  for (const demo of demoInvestors) {
    const demoEmail = `demo.investor.${demo.demoKey}@example.invalid`;

    const userResult = await User.updateOne(
      { email: demoEmail },
      {
        $setOnInsert: {
          fullName: demo.fullName,
          email: demoEmail,
          phone: '',
          password: unknownPasswordHash,
          role: 'investor',
          avatar: '',
          isVerified: false,
          status: 'active',
        },
      },
      { upsert: true }
    );
    if (userResult.upsertedCount > 0) usersInserted += 1;

    const user = await User.findOne({ email: demoEmail }).lean();
    if (!user || user.role !== 'investor') {
      fail(`The account ${demoEmail} exists but is not an investor account. Refusing to link it.`);
    }
    if (user.isVerified || user.fullName !== demo.fullName) {
      fail(`The account ${demoEmail} does not look like a demo account. Refusing to link it.`);
    }

    const existing = await Investor.findOne({ demoKey: demo.demoKey }).lean();
    if (existing && !existing.isDemo) {
      fail(`Demo key "${demo.demoKey}" belongs to a non-demo investor record. Refusing to touch it.`);
    }
    if (existing && existing.isVerified) {
      fail(`Demo investor "${demo.demoKey}" is marked verified. Refusing to leave a fake verified profile.`);
    }

    const investorResult = await Investor.updateOne(
      { demoKey: demo.demoKey },
      {
        $setOnInsert: {
          ...demo,
          userId: user._id,
          profileImage: '',
          portfolioCompanies: [],
          availableMeetingSlots: [],
          contactPreferences: {
            emailMeetingAlerts: false,
            acceptDirectPitches: true,
            preferredMeetingLength: 30,
          },
          isDemo: true,
          isVerified: false,
        },
      },
      { upsert: true }
    );

    if (investorResult.upsertedCount > 0) investorsInserted += 1;
    else investorsExisting += 1;
  }

  console.log(
    `[demo-investor-seed] Inserted ${investorsInserted} demo investor(s); ${investorsExisting} already existed.`
  );
  console.log(
    `[demo-investor-seed] Created ${usersInserted} demo user account(s). Existing records were not modified or deleted.`
  );
}

main()
  .catch((err) => {
    console.error(
      '[demo-investor-seed] Seed failed:',
      err && err.name ? err.name : 'UnknownError',
      err && err.code ? `code=${err.code}` : ''
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
