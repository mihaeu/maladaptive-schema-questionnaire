# Maladaptive Schema Questionnaire

An easy-to-complete digital version of the 116-statement Revised Young Schema Questionnaire (YSQ-R). All copyright belongs to the original authors; this project digitises it to make answering and sharing easier.

Open `index.html` in a modern browser, or serve it from any static web host. The application is a single HTML file with inline CSS and vanilla JavaScript. No build, installation, external fonts, libraries, or runtime requests are needed.

## Answering and saving

- One statement at a time, with six labelled ratings, Back/Next controls, and an overview to revisit any question. On mobile touch devices, tapping an answer advances after a brief pause; Back lets you change it. Desktop and keyboard input keep explicit Next navigation.
- Answers save under the existing `questionnaire` local-storage key; older saved answers remain usable. The separate `questionnaire-meta` key stores position and timing. Other open tabs receive answer changes and resets.
- The progress bar counts answered statements. The initial estimate uses 12 seconds per remaining statement; after three new answers, it uses average active time, bounded to 4–120 seconds per answer. Hidden tabs, time away from the page, and idle time beyond 60 seconds are excluded. The estimate is approximate.
- Clearing browser data removes progress. If storage is unavailable, the page explains that answers will only remain in memory. Start over asks for confirmation and removes only this questionnaire’s data.

## Results and sharing

Results retain the original arithmetic mean for each category, on the 1–6 response scale. The statement wording, order, rating labels, and category assignments are unchanged. Scores support reflection and discussion; they do not provide a diagnosis or clinical cutoffs.

Create a shareable link after answering all statements. New links put the original compact answer encoding in `#s=…`, keeping answers out of the request to the website host. Existing `?s=…` links still work. Shared answers open read-only and do not replace the visitor’s own saved progress. Anyone with a link can read its answers; clearing local answers does not revoke a link. Use a hosted URL when sharing with another person, since a local file URL only identifies a file on your computer.

The four previously missing explanations are plain-language summaries based on [Yalcin and colleagues (2023), section 1.4 and Table 1](https://www.mdpi.com/1660-4601/20/3/1778): Fear of Losing Control, Emotional Constriction, Punitive-Self, and Punitive-Other. These explanations are not official questionnaire wording.

## Checks

Run the dependency-free regression tests with Node.js:

```sh
node --test tests/questionnaire.test.cjs
```

They protect the original questionnaire content, category means, legacy share encoding, input validation, and time-estimate calculations. Browser checks should also cover answering and resuming, two tabs, shared links, storage failures, keyboard navigation, and narrow portrait and landscape layouts.
