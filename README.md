# FluentPath IELTS

FluentPath is a static, browser-local study notebook. It needs no account, runtime packages, analytics or remote scoring service.

## Run and deploy

From the project root with Node.js 22 and Python 3 available, run

```powershell
node build.cjs
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [FluentPath locally](http://127.0.0.1:8000/). Use HTTP on localhost or HTTPS in production. File URLs cannot reliably load the lesson library or microphone.

The build checks JavaScript syntax and copies the static application and compiles the curriculum into `dist/`. Keep that directory dedicated to release output. On Vercel use the project root, the Other framework preset, `node build.cjs` as build command and `dist` as output directory. Preview first. Retain the existing production origin so learners retain access to browser data. Never put exported JSON or audio into the published directory. A preview, a different port and a new domain each have separate storage.

## Study workflow

- Library resumes a lesson after its fonts load. The recent list retains up to six positions and shows up to three earlier links. The percentage counts checked activities. A view never marks mastery. Use Aa for size, spacing, theme and backup. Focus hides lesson navigation. Use Exit focus or Escape to leave.
- Vocabulary indexes the existing guides and topics on demand. Search English or Bengali, bookmark for later and set a learning state. The original lesson ticks and Mastered state share the same keys. Tick only after producing your own examples in several contexts.
- Daily review uses the selected filters and fills up to the chosen limit, starting with overdue and difficult words. New and early practice can fill remaining spaces. First intervals are 10 minutes, 1 day, 3 days and 7 days for Forgot, Difficult, Good and Easy respectively. Later Good and Easy reviews expand the interval. A rating never promotes a word to Mastered.
- Speaking studio offers Guided, Semi-guided, Independent and Exam modes. Select Review later to build a revision set. Use Mark answered to count a question, then retry, rephrase or log a mistake. The mock uses simulated identity prompts, work questions and two topic groups. Use fictional details. The 4½-minute timer is advisory. Finish to review the session and save reflections.
- Record asks for microphone permission. Stop before closing the tab and wait for the save confirmation. Record again to keep multiple takes. In Listen & compare, select All recordings to download or delete older takes. Exam audio can span the interview.
- In Error notebook, try correcting each mistake before expanding the answer. Use Reviewed or Resolved after checking it. Recurring unresolved items come first.
- Edit targets adjusts the daily plan. Topics studied count topics with a newly checked lesson activity. Daily answers, words and mistakes count distinct items. Independent totals use marked answers in Exam or Independent without revealed help. Activity time estimates visible study in 15-second increments with a one-minute inactivity cutoff. Completed sessions require a marked answer. Personal progress is self-reported.

## Speaking Part 2

Open [the learning path](http://127.0.0.1:8000/#part2), choose a module and select a section. Use the Topics and Cue cards filters to find material. The library uses the same illustrated header and cards as Part 1. On desktop the left rail lists the topics or sections. On mobile use the dark section picker and arrows. The section buttons jump to the corresponding lesson panels. Save sections and cards for the Saved page. Use the Aa settings for both parts. Print / Save PDF expands a lesson for printing.

Use the story templates with your own facts. In Guided mode you can select saved story keywords. Independent and Exam modes hide supplied help. Unseen draws exclude every revealed U01–U20 card, including opened cards you did not attempt. The six mock sets have their own pool. Opening a mock starts its one-minute countdown immediately. Leave Focus with Escape or Exit focus.

Training rounds allow shorter targets, skipping preparation, pausing and resetting. Exam preparation automatically advances to the two-minute long turn. Select Record separately if desired. Finish speaking to review, answer follow-ups when available, add an error or rephrase. Attempts keep separate notes and reviews. Use Attempts to compare them. A retry of a diagnostic uses the same card and a new attempt ID. Timers do not measure proficiency.

## Implementation and storage

The original catalog, hash router, sidebar pickers, embedded lessons, mixed practice, checklists, saved cards, notes, quiz and single-lesson tools remain. The public introduction replaces names, employers and dates with generic example fields. Existing published copies and Git history are unaffected.

| Files | Responsibility |
| --- | --- |
| index.html, app.js, reader.css, study.css | Shell, routing, lesson lifecycle, preferences and responsive reading |
| study.js | Resume positions, lesson index, vocabulary review, error notebook and study dashboard |
| studio.js, audio.js | Question sequencing, timers, reflection, microphone lifecycle and local playback |
| storage.js | Validation, compatibility checks, temporary recovery overlay and rollback |
| catalog.js, lessons/intro.html | Part-specific metadata, original activity IDs and anonymised examples |
| curriculum/batch01.md through batch04.md, compile-part2.cjs | Source lessons, stable identifiers and build-time content checks |
| part2.js, part2.css, long-turn.js | Learning path, practice, stories, timers and self-review |
| build.cjs, qa.cjs, functional.cjs, part2-test.cjs | Static release and browser tests |

The top-level Aa menu exports `fluentpath-v3` JSON with progress, saved items, personal notes, vocabulary states, review histories, keywords, errors, study history, targets, reading preferences and recent positions. Imports replace only matching keys after confirmation. Both `fluentpath-v2` and `speaking-notebook-all-in-one-v1` remain accepted. The new `part2` key uses schema version 1 and contains bookmarks, stories, seen cards, revision flags, keyword drafts, checks, reading position, settings and individual attempts with self-reviews. Existing learning states for both parts share the words key. Legacy checked vocabulary loads as Mastered, unchecked items default to New. No destructive rewrite runs on first visit. Invalid imports are rejected before writes. Unreadable stored keys are preserved and overlaid temporarily with a warning. Keep a separate backup before importing or clearing site data.

Audio stays in IndexedDB in the same browser profile and is exported individually. JSON does not contain recordings. Browser data can be cleared or evicted and is accessible to others using the same profile. There is no cross-device sync. Avoid entering real identifying details. No automated pronunciation evaluation or band estimate is provided.

## Tests and extension points

For the included tests, install Edge and use a temporary Playwright Core installation. No browser package is required by learners.

```powershell
npm install --prefix "$env:TEMP\fluent-qa" playwright-core
$env:NODE_PATH = "$env:TEMP\fluent-qa\node_modules"
node build.cjs
node qa.cjs
```

The suite serves the release on a temporary loopback port and uses a fresh headless Edge context with synthetic microphone input. It exercises navigation, reading and study features, permissions, backups, keyboard focus, control labels, console errors and viewport overflow. Set `FLUENT_SCREENSHOTS=1` for optional mobile screenshots in the temporary directory. Verify a real microphone, playback codecs and touch navigation on Chrome, Android and iOS before wider rollout. Automated checks do not replace screen reader testing.

The lesson index parses existing HTML and embedded question data without evaluating lesson scripts. Keep selectors, IDs and the question data declarations compatible or update loadLibrary and its tests together. The speakingParts registry separates interviews, cue cards with preparation and speaking periods, and discussions with reasoning types and follow-ups. Part 3 remains marked Coming soon. No Part 3 or Writing lessons have been added.

## Part 2 content audit

The four Markdown sources in `curriculum/` retain the learner sections, including Bengali explanations and illustrative scenarios. The document metadata and integration checklists are excluded from the lessons. References are kept with the corresponding material. The build emits a small key list, module index, ten lesson files and separate card and vocabulary collections. Serve `dist/` after building. The source directory alone does not contain the generated resources.

| Module | Sections | Full cards | Vocabulary or phrase entries |
| --- | ---: | ---: | ---: |
| 01 Foundation & Cue Card Thinking | 10 | 8 | 0 |
| 02 Four Core Frameworks and mixed independent practice | 13 | 22 | 24 |
| 03 Idea Expansion & Fluency | 12 | 3 | 0 |
| 04 Phrases, Vocabulary, Grammar & Delivery | 7 | 0 | 52 |
| 05 One-Minute Preparation Lab | 8 | 16 | 0 |
| 06 Topics 01–05 | 6 | 25 | 60 |
| 07 Topics 06–10 | 5 | 25 | 60 |
| 08 Topics 11–15 | 6 | 25 | 60 |
| 09 Reusable Personal Story Bank | 9 | 0 | 0 |
| 10 Final Practice & Mock Studio | 10 | 27 | 0 |
| **Total** | **86** | **151** | **256** |

- All 151 cards have four prompts. Batch 01 counts 24 foundation and framework cards plus six mixed cards. The mixed set belongs to module 02.
- Batch 02 includes 28 storytelling phrases and 24 vocabulary entries. Batch 03 provides 15 mind maps, 75 cards, 180 expressions, 540 examples, 90 patterns, 15 short demonstrations and three mixed reviews.
- Batch 04 supplies ten starter templates, four adaptation drills, ten selection exercises, one baseline, 20 unseen cards and six mock sets with two follow-ups each.
- The 256 Part 2 entries preserve 768 contextual examples. There are 243 unique exact term strings. Repeated terms have different contexts and keep their own progress IDs. Source IDs are preferred. For framework vocabulary rows without explicit IDs, identifiers use the framework and expression. Keep those identifiers stable when revising text.
- The build checks counts and unique IDs and fails if a required group changes unexpectedly. The original public learner text was also checked against the compiled data by comparing normalized text and table cells. This comparison checks text coverage, not teaching quality.
- Browser tests use simulated time for exam transitions and synthetic audio in Edge. PDF generation is tested on a topic. Physical printer output, native microphone acoustics, other browser engines and assistive technology require separate verification. Background tabs can delay on-screen updates until the browser resumes execution. The timer uses the elapsed wall-clock time when updating.
