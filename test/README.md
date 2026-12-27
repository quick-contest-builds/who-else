# Repeating the tests

`npm test` runs 20 checks on the app itself, the sample class and the handwriting reader's parts.

## Typed answers

`npm run check -- mohler.csv` repeats the typed numbers in the main README. It needs the short-answer data by Michael Mohler, Razvan Bunescu and Rada Mihalcea ("Learning to Grade Short Answer Questions using Semantic Similarity Measures and Dependency Graph Alignments", ACL 2011), saved as a CSV with the columns `id`, `question`, `desired_answer`, `student_answer`, `score_me` and `score_other`. The answers belong to that project, so they are not copied here.

`points.json` holds the 12 points. For each one: `made` are the answers that make the point, `unclear` are answers that could be read either way and were left out, and `word` is the key word used for the plain search. The numbers count the answers to that question from 0, in the order of the file. An AI assistant read and labelled the answers before the search was run on them. A person might label a few differently.

## Handwritten pages

In `handwriting/`: `draw.py` draws the 235 answers to those 8 questions as photos, `read.mjs` reads them with the app's own reader, and `check.mjs` runs the same search on what was read.

Each page gets one of 30 handwriting fonts from Google Fonts, ruled paper, two answers to other questions around the real one, a tilt, a bent edge, uneven light and some blur. The reader misread 9.5% of the words, most of them in 2 very narrow styles.

Drawn handwriting is tidier than real handwriting. Counting by hand on two real photographed pages, about 12% and 29% of the words were misread. To see what that does, letters were changed at random in a share of the typed words, again with lines of eight words:

| Words changed | Others found |
|---|---|
| 0% | 100% |
| 15% | 99% |
| 30% | 86% |
| 45% | 85% |
