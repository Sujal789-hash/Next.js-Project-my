# Demo Investor Profiles

PitchConnect ships 12 fictional investor profiles for exploring discovery,
search, filtering, cards, and profile pages. They are clearly labelled
**Demo Profile** and are stored as **unverified** records.

- Dataset: `lib/demoInvestors.json`
- Seed script: `scripts/seed-demo-investors.js`
- Model fields: `isDemo`, `demoKey`, `yearsExperience`, `linkedinUrl` in
  `models/Investor.js`

## What the seed does

- Inserts only the demo profiles from the JSON file.
- Uses `$setOnInsert` with stable `demoKey` values, so it is safe to run
  repeatedly. Existing records are never updated or deleted.
- Creates one disabled demo user per investor (random, unprinted password) so
  the required `userId` reference is valid. These accounts cannot be used to
  sign in.
- Refuses to continue if a `demoKey` already belongs to a non-demo record or a
  verified record.
- Requires an explicit opt-in plus exact database-name confirmation.
- Requires an additional opt-in if the process looks production-like. **Do not
  set it for production without explicit approval.**

## Local PowerShell command

Run from the project root. Use your local database connection string and the
matching database name.

```powershell
$env:MONGODB_URI = "<local MongoDB connection string>"
$env:PITCHCONNECT_SEED_DEMO_INVESTORS = "1"
$env:PITCHCONNECT_SEED_CONFIRM_DB = "<database name>"
npm run seed:demo-investors
```

The confirmation value must exactly match the database name in `MONGODB_URI`.

## Production (only with explicit approval)

```powershell
$env:MONGODB_URI = "<production connection string>"
$env:PITCHCONNECT_SEED_DEMO_INVESTORS = "1"
$env:PITCHCONNECT_SEED_CONFIRM_DB = "<exact database name>"
$env:PITCHCONNECT_ALLOW_DEMO_SEED_IN_PRODUCTION = "1"
npm run seed:demo-investors
```

## Removing demo data

Demo records are identified by `isDemo: true` and their `demoKey`. Remove them
deliberately with your normal database tooling; this repository intentionally
does not ship a delete script.
