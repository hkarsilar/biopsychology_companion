import { ATLAS_IDS } from '../atlas/places';
import { coreChapters } from '../data/chapters';
import { glossary } from '../data/glossary';
import { PLACES } from '../detective/model';
import { TRAINER } from '../exam/trainer';
import { CARDS } from '../practice/cards';
import { loadBank } from '../practice/quiz-model';
import { SHEETS } from '../sheets/sheets';
import { assignments } from '../data/assignments';
import { videos } from '../data/videos';
import { caseFiles } from './cases';

export interface Tool {
  title: string;
  blurb: string;
  path: string;
  /** What somebody would type who does not know the name */
  find: string;
}

/** The tools of the toolbox, in the order of the page. The search box finds them, too. */
export async function allTools(): Promise<Tool[]> {
  const questions = (await Promise.all(coreChapters.map((c) => loadBank(c.n!)))).flat().length;
  return [
    { title: 'Glossary', blurb: `${glossary.length} terms, each with a plain definition and where the word comes from.`, path: '/toolbox/glossary/', find: 'definitions, dictionary, terms, vocabulary, what does it mean' },
    { title: 'Flashcards', blurb: `${CARDS.length} cards with words and pictures of the brain. The ones that you find hard come back sooner.`, path: '/toolbox/flashcards/', find: 'cards, spaced repetition, memorise, learn words' },
    { title: 'Practice quizzes', blurb: `${questions} questions with explanations: choose, calculate, point at the brain, or answer in your own words.`, path: '/toolbox/quiz/', find: 'questions, test yourself, multiple choice, exercises, practice' },
    { title: 'Brain atlas', blurb: `${ATLAS_IDS.length} parts of the brain in three dimensions: where each one is, what it does, what it talks to, and what is lost without it.`, path: '/atlas/', find: 'brain map, regions, anatomy, 3D brain, brodmann' },
    { title: 'Case files', blurb: `${(await caseFiles()).length} people who taught us something about the brain. Examine them, find the place, and see what the case really shows.`, path: '/cases/', find: 'patients, famous cases, stories' },
    {
      title: 'Videos',
      blurb: `${videos.length} videos worth the minutes, chapter by chapter: patients speaking, animations that get the order right, and the ones played in the lectures. Nothing loads until you press Play.`,
      path: '/videos/',
      find: 'video, videos, youtube, watch, clips, films, lecture videos, animations',
    },
    { title: 'Neuro detective', blurb: `A patient sits in front of you, and one of ${PLACES.length} places is damaged. Test, cross out, and find it. There is a new patient every day.`, path: '/toolbox/detective/', find: 'game, puzzle, patient, diagnosis, clinical' },
    { title: 'Where is the lesion?', blurb: 'The other way round: mark what does not work, and see which place would explain it, and what else should then fail.', path: '/toolbox/where/', find: 'damage, stroke, symptoms, localise' },
    { title: 'Which method?', blurb: 'EEG, fMRI, PET or a magnetic coil? Say what you want to know, and the methods that cannot tell you are crossed out, with the reason.', path: '/toolbox/method/', find: 'methods, brain imaging, scanner, compare methods, EEG, fMRI, PET, TMS' },
    { title: 'Cheat sheets', blurb: `${SHEETS.length} chapters on ${SHEETS.length} pages, to print or to use here: with everything, with gaps, or with nothing but the titles.`, path: '/toolbox/sheets/', find: 'summary, print, pdf, one page, overview, revision' },
    { title: 'Exam warm-ups', blurb: 'Six mock exams for the midterm and the final, half or whole, with a clock, explanations and good answers for each essay.', path: '/toolbox/exam/', find: 'mock exam, midterm, final, test, practice exam' },
    { title: 'Essay trainer', blurb: `${TRAINER.length} essays in small steps: plan your answer, write it, mark it with a checklist, and compare it with a good one.`, path: '/toolbox/essays/', find: 'essay questions, open questions, writing, long answers' },
    {
      title: 'Practise your assignments',
      blurb: `For each of the ${assignments.length} portfolio assignments: the skill it asks for, the lessons to read, and where to practise the same thing with other content.`,
      path: '/toolbox/assignments/',
      find: 'portfolio, homework, hand in, cellular automaton, case study, workbook, neuroanatomy, journal article, vignettes, brightspace',
    },
    { title: 'Study plan', blurb: 'From today to your exam: what to read, what to repeat, and when. If you miss a day, the plan moves by itself.', path: '/toolbox/plan/', find: 'planner, calendar, schedule, revision, days until the exam' },
    { title: 'Study guide', blurb: 'What helps you to remember and what only feels like it, with an experiment on your own memory.', path: '/toolbox/study-guide/', find: 'how to study, tips, learning, memory experiment, re-reading' },
  ];
}
