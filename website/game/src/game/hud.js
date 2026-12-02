/* Thought bubble, tips and toasts. */
import { $ } from '../engine/canvas.js';
import { tr } from '../engine/i18n.js';
import { story } from './state.js';

function updateGoal() {}
story.think = 0;
function thinkShow(txt, sec) { $('tt').textContent = tr(txt); story.think = sec; story.thinkT = 0; }
story.tips = {};
function tip(key, txt, sec) { if (story.tips[key]) return; story.tips[key] = 1; toast(tr(txt), sec || 5); }
function toast(text, sec) { const t = $('toast'); if (story.wh) story.wh.done = true; const w = $('walkhint'); if (w) w.hidden = true; t.textContent = text; t.classList.remove('off'); t.hidden = false; story.toast = sec || 3; }
const TOASTS = {
  gate: { en: 'The gate is open', de: 'Das Tor ist offen' }, hens: { en: 'Go into the office', de: 'Geh ins Büro' },
  pet: { en: 'I love petting the hens.', de: 'Ich liebe es, die Hühner zu streicheln.' }
};

export { TOASTS, thinkShow, tip, toast, updateGoal };
