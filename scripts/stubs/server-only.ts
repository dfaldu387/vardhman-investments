/**
 * Stub for the `server-only` marker module, used by the verify scripts only.
 *
 * In the app, Next's bundler aliases `server-only` so that importing it from a
 * client bundle is a build error. Outside Next it resolves to a module that
 * throws on sight, which stops a plain Node script importing any loader.
 *
 * Mapped in scripts/tsconfig.verify.json, which the app build never reads.
 */
export {};
