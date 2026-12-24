/** The other pages that the search box can find: every page of src/pages that is not a lesson, a lab, a case, a brain part or a tool. */
export const PAGES: { title: string; path: string; about: string; find: string }[] = [
  {
    title: 'Course',
    path: '/course/',
    about: 'The schedule with all classes, the learning objectives, the readings, and what the assignments are.',
    find: 'schedule, timetable, classes, objectives, readings, book, textbook, syllabus, assignments, portfolio, deadlines, exam date, midterm, final, brightspace',
  },
  { title: 'All chapters', path: '/chapters/', about: 'The nine chapters of the course with all their lessons.', find: 'contents, overview, lessons, table of contents' },
  { title: 'Simulation lab', path: '/lab/', about: 'Every simulation of the site on a page of its own.', find: 'simulations, animations, experiments, demos, interactive' },
  {
    title: 'Research corner',
    path: '/research/',
    about: 'Short pieces about real studies: the question, how it was measured, what came out, and what is still open.',
    find: 'research, studies, papers, science, journal, experiment, lecturer, time perception, how research works',
  },
  { title: 'Toolbox', path: '/toolbox/', about: 'All tools for practising in one place.', find: 'practise, practice, study tools, revision' },
  { title: 'About this site', path: '/about/', about: 'Who made NeuroCapybara, why, and how it is built.', find: 'author, Hakan Karsilar, teacher, contact, capybara, StatsCapybara, sources' },
  {
    title: 'For teachers',
    path: '/teachers/',
    about: 'How to use the simulations in your own class: presenting, embedding, sharing a setting, and handing something out.',
    find: 'embed, iframe, presentation mode, projector, handout, share, link, lecture',
  },
  { title: 'Accessibility', path: '/accessibility/', about: 'How the site works with a keyboard, a screen reader, less motion and other colours.', find: 'screen reader, keyboard, colour blind, contrast, dyslexia, larger text, reduced motion, disability' },
  { title: 'Privacy', path: '/privacy/', about: 'There are no accounts, no cookies and no tracking. What you do here stays in your browser.', find: 'data, cookies, tracking, personal, storage, delete my progress' },
  { title: 'Licence', path: '/licence/', about: 'Text and figures may be used again under CC BY 4.0, and the code under the MIT licence.', find: 'copyright, reuse, creative commons, cc by, license, cite, citation' },
];
