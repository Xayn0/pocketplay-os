/**
 * Helpers for turning source files (imported as text with Vite's `?raw`)
 * into code that is inlined into generated toy documents.
 *
 * Source files may start with a `/** ... *\/` documentation block. It exists
 * for readers of the repository only and is stripped before inlining, so the
 * generated documents (stored per version and carried in share links) stay
 * small.
 */

/** Removes the leading documentation block, normalizes line endings and trailing whitespace. */
export function stripDocHeader(src: string): string {
  return src
    .replace(/\r\n/g, '\n')
    .replace(/^\/\*\*[\s\S]*?\*\/\s*\n/, '')
    .trimEnd();
}

/** Indents every non-empty line by `prefix`. */
export function indentLines(src: string, prefix = '  '): string {
  return src.replace(/^(?=.)/gm, prefix);
}

/**
 * Orders fragments loaded with `import.meta.glob` by file name. Fragment
 * files are named `NN-topic.js`, so the numeric prefix fixes their order.
 */
export function orderedFragments(modules: Readonly<Record<string, string>>): string[] {
  return Object.keys(modules)
    .sort()
    .map((key) => modules[key]);
}

/**
 * Concatenates fragments into one function body: documentation headers are
 * stripped, each fragment is indented one level and fragments are separated
 * by a blank line. Fragments share a single closure, exactly as if they were
 * one file.
 */
export function joinFragments(fragments: readonly string[]): string {
  return fragments.map((f) => indentLines(stripDocHeader(f))).join('\n\n');
}
