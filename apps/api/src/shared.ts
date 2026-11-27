// Relative re-export of packages/shared so the Vercel function bundler always resolves it
// (it does not transpile TypeScript inside node_modules workspace links reliably).
export * from '../../../packages/shared/src';
