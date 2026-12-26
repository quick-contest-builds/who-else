# Repeating the test

`npm test` runs the checks on the app itself and on the sample class.

`npm run check -- mohler.csv` repeats the two numbers in the main README. It needs the short-answer data by Michael Mohler, Razvan Bunescu and Rada Mihalcea ("Learning to Grade Short Answer Questions using Semantic Similarity Measures and Dependency Graph Alignments", ACL 2011), saved as a CSV with the columns `id`, `question`, `desired_answer`, `student_answer`, `score_me` and `score_other`. The answers belong to that project, so they are not copied here.

`points.json` holds the 12 points. For each one: `made` are the answers that make the point, `unclear` are answers that could be read either way and were left out, and `word` is the key word used for the plain search. The numbers count the answers to that question from 0, in the order of the file. An AI assistant read and labelled the answers before the search was run on them. A person might label a few differently.
