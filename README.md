# NeuroCapybara

An interactive companion website for **UCG1SS05 Biopsychology** at University College Groningen.
Short lessons, simulations you can poke, and practice tools. A sibling of [StatsCapybara](https://statscapybara.com).

Live site: https://hkarsilar.github.io/biopsychology_companion/

## Working on the site

You need Node.js 22.12 or newer.

```sh
npm install        # once
npm run dev        # local site at http://localhost:4321/biopsychology_companion/
npm test           # model tests (vitest)
npm run check      # type and template checks
npm run build      # build the static site into dist/
npm run test:e2e   # browser tests against a built site (Playwright + axe)
npm run speed      # Lighthouse on five kinds of page (needs CHROME_PATH)
```

`npm run speed` serves `dist/` and scores the home page, a lesson, a lab, the flashcards
and the atlas, three runs each. Every page has to reach 0.9 for performance and 0.95 for
accessibility. The atlas is the exception: it has to unpack a 441 KB brain model before
anything is on screen, which costs about 0.2 of its score on a two-core machine and much
less on a fast one, so there its performance score is only reported and the gate is the
weight of the page instead. The settings are in `lighthouserc.json`, and the same check
runs on every pull request as the `speed` job.

## How it is organised

| Where | What |
| --- | --- |
| `src/data/chapters.ts` | The course map: 9 chapters, every planned lesson and its URL |
| `src/data/schedule.ts` | Class schedule shown on `/course/`. Update the dates here each year |
| `src/data/sims.ts` | Simulations that get their own page in the lab |
| `src/practice/` | Flashcards and quizzes. Questions are in `bank/1.ts` to `bank/9.ts`, one file for each chapter; pictures in `parts.ts`, calculations in `numbers.ts` |
| `src/exam/` | Exam warm-ups. Mock exams are in `sets/` (three midterms, three finals), essays for the trainer in `trainer.ts` |
| `src/study/` | The study plan (`plan-model.ts` has the rules) and the memory experiment of the study guide |
| `src/content/atlas/` | The brain atlas: one Markdown file for each part of the brain |
| `src/atlas/` | The code of the atlas: `places.ts` (groups, and small places that the model brain has no shape for), `tasks.ts` (everyday tasks), `search.ts` |
| `src/content/cases/` | The case files: one MDX file for each patient |
| `src/cases/` | The code of the case files: the examination, the question about the place, and the table for double dissociations |
| `src/detective/` | The game “Neuro detective” and the tool “Where is the lesion?”: `model.ts` (30 places and what fails without each of them), `tests.ts` (22 bedside tests), `patient.ts` (a patient from a number) |
| `src/methods/` | The tool “Which method?”: `model.ts` has ten methods, what they can do and why they fail |
| `src/sheets/` | The cheat sheets: `sheets.ts` (titles and colours), `pages/` (one file for each sheet), `gaps.ts` (the three versions) |
| `src/data/assignments.ts` | The six portfolio assignments and the practice that matches each one, shown on `/toolbox/assignments/`. A test checks that every lab and page it names exists |
| `src/sims/row-by-row/` | “Row by row”: a cellular automaton by hand, for the first assignment. `RULES` in `model.ts` leaves out the rules that are drawn in class |
| `src/search/` | The search of the whole site: `collect.ts` (what can be found), `model.ts` (how the best pages are found, and everyday words such as “memory loss” for amnesia), `pages.ts` (pages that are not made from a list), `box.ts` |
| `src/pages/sw.js.ts` | The offline helper, written out with a new cache name on every build. Pages ask the network first, so a deploy is never hidden behind an old copy; `src/pages/offline.astro` is what a page that was never opened shows |
| `src/content/research/` | The research corner: one MDX file for each short piece about a real study. The frontmatter carries the paper, the lessons it touches and the labs that go with it |
| `src/sims/bisection/` | “How long was that?”: a temporal bisection task the reader runs on themselves. `model.ts` has the probe durations, the point of subjective equality and what one run may and may not say |
| `src/sims/pulse-clock/` | “A clock made of pulses”: the pacemaker, gate and accumulator of scalar timing. `model.ts` holds the clock itself, and the tests pin down the scalar property and what a pure counter would predict instead |
| `src/sims/that-long-again/` | “Make it that long again”: five durations reproduced three times each, with the line through them and Vierordt's crossing point |
| `src/sims/build-a-sound/` | “Build a sound”: eight harmonics with their own sliders, a wave and a spectrum, and the missing fundamental. `model.ts` adds the sines and works out the pitch that is heard |
| `src/sims/travelling-wave/` | “The cochlea, unrolled”: Greenwood's map of the human cochlea, the asymmetric envelope of the travelling wave, two tones at once and a patch of dead hair cells |
| `src/sims/which-ear-first/` | “Which ear first?”: Woodworth's formula for the difference in arrival time, a head shadow that grows with frequency, and the cone of confusion |
| `src/sims/speech-banana/` | “What a hearing loss takes away”: an audiogram you can bend, the sounds of speech plotted on it, and a sentence rendered as it arrives through the loss |
| `src/sims/best-guess/` | “The brain's best guess”: a measurement whose width depends on contrast, a prior for standing still, and the posterior the two make. The arithmetic is in `model.ts` |
| `src/sims/light-from-above/` | “Bumps and dents”: shaded discs as accessible buttons, the whole grid turnable, and Ramachandran's search task timed on the reader |
| `src/data/classes.ts` | What each of the 15 classes is about, what trips people up, and the questions to answer afterwards. The schedule itself stays in `schedule.ts`; the pages are `/course/class-<n>/` |
| `src/data/videos.ts` | The videos: the YouTube id, the chapter and lessons it belongs under, and one line on why it is worth the minutes. `src/video/player.ts` is the player, `src/components/Video.astro` the card |
| `src/data/glossary.ts`, `funfacts.ts`, `objectives.ts` | Glossary, home page facts, learning objectives |
| `src/content/lessons/<chapter>/<lesson>.mdx` | Lessons. A lesson goes live as soon as its file exists |
| `src/components/lesson/` | Lesson building blocks: Hook, Predict, TryIt, Yourself (an experiment without a computer), Notice, CheckYourself, Faq, Term, Math… |
| `src/sims/` | Simulations as framework-free web components (`<nc-…>`), each with a pure model and tests |
| `src/styles/tokens.css` | Colours, fonts and sizes for both themes |

### Adding a lesson

1. Create `src/content/lessons/<chapter-slug>/<lesson-slug>.mdx`. The `number`, `chapter` and `slug` in its frontmatter must match `src/data/chapters.ts` (the build checks this).
2. Copy the structure of `src/content/lessons/neuron/action-potential.mdx`.
3. Lesson building blocks (`Hook`, `Predict`, `TryIt`, `CheckYourself`, …) need no import. Import only the simulations the lesson shows.
4. Mention other lessons as plain text ("lesson 2.4"): the build turns each mention into a link as soon as that lesson exists (`src/lib/lesson-links.ts`).
5. Run `npm run dev` and open the lesson. Chapter pages, the course page and next/previous links update by themselves.

### Adding a video

1. Add an entry to `src/data/videos.ts`: the eleven-character YouTube id, a title in the voice of the site, the chapter slug, the lesson numbers it belongs under, and one line saying why it is worth watching.
2. `source: 'lecture'` means the link is in Hakan's own slides, and the card says so. `source: 'picked'` means it was chosen for the site. Set `short: true` for a YouTube Short, which is taller than it is wide.
3. The video then appears under “Watch” on each of those lessons, in the sidebar of its chapter, and on `/videos/`. Nothing else needs changing.
4. Nothing is requested from YouTube until a reader presses Play, and the player then loads `youtube-nocookie.com`. Keep it that way: no thumbnails from `ytimg.com`, no embed in the built HTML. `tests/e2e/videos.spec.ts` fails if either creeps back in.

### Adding a practice question

Questions are lines in `src/practice/bank/<chapter>.ts`. The quiz shuffles the options, so the right answer always comes first:

```ts
one('2.4', 'What does myelin do to the axon’s length constant?', 'It makes it longer.', ['It makes it shorter.', 'It does not change it.', 'It makes it zero.'], 'Shown after the answer.'),
```

There are four helpers: `one` (one right answer and three wrong ones), `many` (right ones, then wrong ones), `order` (steps in the right order) and `short` (a good answer in words, then the points that it must contain). `npx vitest run src/practice` checks the form, and also that the right answers are not simply the longest ones.

### Changing a mock exam

Each file in `src/exam/sets/` is one half exam: 30 questions with four answers and 2 essays of 10 marks. A whole exam puts two of them together, as in the course guide (60 questions and 4 essays in 2 hours). All questions were written for this site. **Never put a question from a real exam here**: the repository and the site are public.

An essay has a checklist (`points`, with marks that add up to 10) and a good answer in pieces (`model`), where each piece names the point that it earns. The `words` of a point are only used to show students where in their text to look; students always give the marks themselves.

`npx vitest run src/exam` checks the form, the marks, the number of questions for each chapter, that right answers are not simply the longest ones, and that no question is nearly the same as one in the quizzes or lessons.

### Changing the brain atlas

Every file in `src/content/atlas/` is one page. The name of the file is the name of the part in the code, for example `amygdala.md`. The top of the file has the facts:

- `where`, `size`, `also` (other names), `mixup` (what students confuse it with).
- `find`: everyday words for the search box, the best ones first ("fear", "danger").
- `in` and `out`: connections. `to` is the name of another file, `what` is the message in a few words. They become the arrows in the 3D picture.
- `lessons`: only for lessons that teach the part without its name. All others are found by themselves: the build counts how often a lesson mentions each part, and links both ways.

Name, one-line description and colour come from `src/sims/shared/brain/regions.ts`, or from `src/atlas/places.ts` for small places such as the locus coeruleus. The everyday tasks on the front page ("What does it take to catch a ball?") are in `src/atlas/tasks.ts`; every step says what the part does and what is lost without it. `npx vitest run src/atlas` checks that all names and connections exist.

### Adding a case file

Every file in `src/content/cases/` is one page at `/cases/<file name>/`. The text has always the same order: "What happened", the examination (`<Examine case="…" />`), the question about the place (`<Where case="…" />`), "What it teaches" and "Be careful". The examination and the question are data at the top of the file:

- `tests`: 4 to 7 tests with `ask`, `short` (for the two lists), `works` and `say` (what really happened). `ability` names an entry of `src/cases/abilities.ts`; the table on the front page finds double dissociations with it.
- `where`: the question with 3 to 5 `options`, the `answer` (0 is the first), and `parts` of the brain atlas that light up. Leave `parts` out when the damage is not in the brain.
- `lessons`, the most important first. The lessons, chapters and atlas pages link back by themselves.
- `sources`. Write only what a source says, and mark an invented person with `invented: true`.

`npx vitest run src/cases` and the build check that all lessons, labs, brain parts and words exist. **No patients from an assignment of the course**: the students have to solve those themselves.

### Changing the detective game

`src/detective/model.ts` is the only place with the medical facts: every place has its `signs`, such as `weak:arm:other` (`same` and `other` mean the side of the damage). The tests in `tests.ts` read these signs, and the tool “Where is the lesion?” turns them round, so both change by themselves. `npx vitest run src/detective` checks that the tests can tell all places apart, that every test is useful on its level, and that every sign has a name in `words.ts`. The patient with number 1234 on level 2 is the same for everybody: `/toolbox/detective/?level=2&patient=1234`.

### Changing a cheat sheet

Every file in `src/sheets/pages/` is one A4 page of `<Box>`es on twelve columns (`span`). In a sheet, `1em` is 8 points on paper, and the page looks the same on a wide screen and on paper. Inside the boxes, `<K>` marks a key word, and in drawings `<T k />` does: the version with gaps hides exactly these words. `<Ask>` prints the answers upside down.

The page has a fixed size, so a longer text can push something over the edge. `npx playwright test tests/e2e/sheets.spec.ts` checks after a build that every sheet fits on one page in all three versions.

### The sorter

`<Sorter>` (`src/components/lesson/Sorter.astro`) is a sorting activity that works with buttons only, so it is usable with a keyboard and a screen reader and fits a phone screen. Nothing is stored or sent.

| Prop | What it does |
| --- | --- |
| `id` | Unique id on the page |
| `mode` | `"categories"` (sort cards into boxes) or `"order"` (put steps in order) |
| `title`, `prompt` | Optional heading and instructions. Each mode has a sensible default prompt |
| `bins` | Categories mode only: `[{ id, label }]`, at least two |
| `items` | `[{ text, bin?, explain? }]`. In categories mode, `bin` is the right box. In order mode, list the items in the right order; the sorter shuffles them. `explain` is shown after checking |
| `seed` | Optional number for a fixed shuffle, mainly for tests |

```mdx
<Sorter id="steps" mode="order" title="Put the steps in order"
  items={[{ text: 'First step' }, { text: 'Second step', explain: 'Why it comes second' }, { text: 'Third step' }]} />
```

### The model brain

Chapters 4 and 5 use one model of a human brain, made for this site from hand-written shapes in `scripts/brain/` (no scan, atlas or textbook figure). The finished files are in `src/sims/shared/brain/data/`, so nobody needs to build them to work on the site. After changing a shape, run:

```sh
node scripts/brain/build.ts pictures   # six fixed views, with an area number for every pixel
node scripts/brain/build.ts meshes     # triangles for the 3D atlas
node scripts/brain/build.ts volume     # a block of tissue that can be cut in any direction
```

Labs load it through `src/sims/shared/brain/`: `picture.ts` (a view, with every area in the colour you want), `volume.ts` (slices), `atlas.ts` (3D) and `head-slice.ts` (a head with skull, for scanners). Names, jobs and lobes of all areas are in `regions.ts`.

## Deploying

Every push to `main` builds the site and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). One-time setup in the repository:
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

### Moving to a custom domain later

1. In `.github/workflows/deploy.yml`, set `SITE_URL` to the new address (for example `https://neurocapybara.com`) and `SITE_BASE` to `/`.
2. Add a file `public/CNAME` containing just the domain name.
3. Point the domain's DNS at GitHub Pages and enter the domain under Settings → Pages.

All internal links go through `src/lib/url.ts`, so nothing else needs to change.

## Licences

- Code: MIT (`LICENSE`).
- Lessons, text, figures and the mascot: CC BY 4.0 (`LICENSE-CONTENT.md`).
