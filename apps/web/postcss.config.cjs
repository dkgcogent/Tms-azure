// Tailwind only acts on CSS files that contain @tailwind directives (Finance's module.css); other CSS passes through.
// TMS CSS (42 unscoped files, unchanged) is scoped at build time: every selector in a file under
// modules/tms/frontend gets the .mod-tms prefix, wrapped in :where() so specificity — and the old cascade — stay the
// same. html / body / :root / #root become the wrapper itself. Body-level elements TMS appends (toasts, react-bootstrap
// modals) are matched too, via `:where(body) > selector`.
const TMS_FILES = /[\\/]modules[\\/]tms[\\/]frontend[\\/]/;
const ROOTS = /^(html|body|:root|#root)(?![\w-])/;

module.exports = {
  plugins: [
    require('tailwindcss')({ config: __dirname + '/tailwind.config.cjs' }),
    require('postcss-prefix-selector')({
      prefix: '.mod-tms',
      includeFiles: [TMS_FILES],
      transform(_prefix, selector) {
        // :root holds TMS's CSS variables: give them to the wrapper AND to body-level toasts / modals.
        if (selector.trim() === ':root') return '.mod-tms, :where(body > div:not(#root))';
        if (ROOTS.test(selector)) {
          const rest = selector.replace(ROOTS, '').trim();
          // `body` -> `.mod-tms`; `body .x` -> `.mod-tms .x`; `html body` -> `.mod-tms`
          const cleaned = rest.replace(/^(body|#root)(?![\w-])\s*/, '');
          return cleaned ? `.mod-tms ${cleaned}` : '.mod-tms';
        }
        const inside = `:where(.mod-tms, body > div:not(#root)) ${selector}`;
        // Body-level element itself (toast / modal root): only for selectors starting with a class / attribute,
        // never `*` or a tag (those would also match the suite's own #root).
        return /^[.[]/.test(selector.trim()) ? `${inside}, :where(body) > ${selector}` : inside;
      },
    }),
    require('autoprefixer'),
  ],
};
