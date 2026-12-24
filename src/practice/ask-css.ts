/** How a question with its options, picture or text field looks, in the quizzes and in the exam warm-ups */
export const askCss = /* css */ `
.ask { display: block; }
.qt { font-size: 1.28em; line-height: 1.35; margin: 0 0 1rem; text-wrap: pretty; }
.qt:focus { outline: none; }
.opts-list { display: grid; gap: 0.5rem; margin: 0; padding: 0; list-style: none; }
.opt { position: relative; display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 0.2rem 0.75rem; width: 100%; min-height: 3rem; padding: 0.6rem 0.9rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2); cursor: pointer; text-align: left; font-weight: 400; white-space: normal; line-height: 1.4; }
.opt:hover { border-color: var(--accent); }
.opt:has(input:checked), .opt.on { border-color: var(--accent); background: var(--accent-soft); }
.opt:has(input:focus-visible) { outline: 3px solid var(--focus); outline-offset: 2px; }
.opt input { width: 1.2rem; height: 1.2rem; accent-color: var(--accent); margin: 0; }
.opt .mark { font-size: 0.86em; font-weight: 700; }
.opt .n { display: inline-grid; place-items: center; width: 1.9rem; height: 1.9rem; border-radius: 50%; border: 2px dashed var(--border-strong); font-family: var(--font-mono); font-weight: 600; }
.opt.on .n { border: 0; background: var(--accent); color: var(--accent-ink); }
.done .opt { cursor: default; }
.done .opt:hover { border-color: var(--border-strong); }
.done .opt.is-right, .done .opt.is-right:hover { border-color: var(--good); background: color-mix(in srgb, var(--good) 13%, transparent); }
.done .opt.is-wrong, .done .opt.is-wrong:hover { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 11%, transparent); }
.opt:disabled { opacity: 1; color: inherit; }
.pic { margin: 0 0 0.9rem; }
.pic canvas { height: min(21rem, 68vw); border: 0; background: transparent; }
.pic.point canvas { cursor: crosshair; border: 1px solid var(--border); background: var(--surface-2); touch-action: manipulation; }
.done .pic.point canvas { cursor: default; }
.type { display: flex; align-items: center; gap: 0.6rem; }
.type input { width: 9rem; min-height: 2.9rem; padding: 0.3rem 0.8rem; border: 1px solid var(--border-strong); border-radius: var(--radius-s); background: var(--surface-2); font-family: var(--font-mono); font-size: 1.1em; }
textarea { width: 100%; min-height: 7.5rem; padding: 0.7rem 0.9rem; border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2); color: inherit; font: inherit; line-height: 1.5; resize: vertical; }
.fb { margin-top: 1.1rem; padding: 0.9rem 1.1rem; border-radius: var(--radius); background: var(--surface-2); border-left: 5px solid var(--c, var(--accent)); }
.fb:focus { outline: none; }
.fb > :last-child { margin-bottom: 0; }
.fb h3 { margin-bottom: 0.35rem; }
.fb.good { --c: var(--good); }
.fb.bad { --c: var(--bad); }
`;
