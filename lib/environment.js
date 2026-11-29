// Shared environment detection. Vercel sets NODE_ENV=production for builds and
// deployments, but the additional checks keep local/dev tooling from silently
// using production-only or development-only paths when variables disagree.
const explicitDevelopment =
  process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development';

export const IS_PRODUCTION =
  !explicitDevelopment &&
  (process.env.NODE_ENV === 'production' ||
    process.env.VERCEL === '1' ||
    !!process.env.VERCEL_ENV);

export function isProductionEnvironment() {
  return IS_PRODUCTION;
}

// Next.js probes route handlers during `next build` and expects a dynamic-usage
// error. Those probes are not runtime failures and should not be logged as such.
export function isBuildTimeDynamicProbe(error) {
  return !!error && (error.code === 'DYNAMIC_SERVER_USAGE' || /Dynamic server usage/.test(error.message || ''));
}
