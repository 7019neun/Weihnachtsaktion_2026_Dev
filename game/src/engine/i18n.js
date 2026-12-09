/* Language: the current language (en/de), tr() and Ln() for bilingual texts, reduced motion. */

/* ---------- language ---------- */
const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
let lang = 'de'; // German by default (Dec 9); the start screen switches it, the choice is remembered
try { const s = localStorage.getItem('fp-lang'); if (s === 'en' || s === 'de') lang = s; } catch (e) {}
const tr = o => o[lang];
const Ln = (who, en, de) => ({ who, en, de });
function setLang(v) { lang = v; return v; }

export { Ln, RM, lang, setLang, tr };
