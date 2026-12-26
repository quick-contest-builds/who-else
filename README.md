<p align="center"><img src="docs/social.png" alt="Who Else? One student asked about a mark. Seven more deserved it too." width="100%"></p>

<h1 align="center">Who Else?</h1>

<p align="center"><b>One student asks about a mark, and the teacher puts it right.<br>Who Else? finds everyone who made the same point and never asked.</b></p>

<p align="center"><a href="https://quick-contest-builds.github.io/who-else/"><b>Open the app</b></a> &nbsp;·&nbsp; <a href="docs/demo.mp4"><b>Watch the video</b></a> &nbsp;·&nbsp; <a href="#does-it-work"><b>See the test</b></a></p>

- **It finds 97 of every 100 classmates who made the point.** Searching for a key word finds 53.
- **The teacher decides every mark.** The AI only chooses which answer to read next.
- **Student work never leaves the page.** The AI runs in the browser, with no account and no key.

![A teacher reads one answer after another, says yes or no, and the names appear at the end](docs/demo.gif)

## Try it in 30 seconds

1. Open the app. A sample class of 36 is already there. Meera asked why "the ship is hollow and full of air" got 1 out of 3, and her mark went up to 2.
2. Press **Find who else**. The first time, it fetches the reader (38 MB).
3. Say **Yes** or **No** to each answer. "Like a bowl, there is nothing in the middle" is the same point, with none of the same words.

Then press **Use my class** and paste your own: a spreadsheet, a CSV, or a Google Forms quiz download as it is.

## The problem

Marks get corrected for the students who ask. Not everyone does.

- At a large US university, men were **18.6% more likely** than women to have a grade changed in their favour, and men asked more often ([Li and Zafar, NBER 26703](https://www.nber.org/papers/w26703)).
- A wrong mark is rarely alone. In 2,273 real answers marked by two people, when one mark was at least a point too low by the second marker's view, someone else with the same mark or lower was too, **98 times in 100**.

A fair teacher would read the whole pile again. With 120 answers and one free period, who has the time?

## How it works

```mermaid
flowchart LR
    A["The teacher corrects<br/>one mark and writes<br/>the point in a sentence"] --> B["A language model turns<br/>every answer, and every<br/>clause in it, into meaning"]
    B --> C["The closest answer<br/>comes up next,<br/>name hidden"]
    C --> D{"Same<br/>point?"}
    D -- yes --> E["Mark goes up<br/>by the same amount"]
    D -- no --> F["Mark stays"]
    E --> C
    F --> C
```

- **It reads clauses, not only whole answers.** A right point can sit in the middle of a wrong answer.
- **It learns as you go.** Each yes and no changes what comes next.
- **It says when to stop.** After three answers in a row that don't make the point, it tells you how many are left unread.
- **It can't make things worse.** Marks never go down and never pass the maximum. "Yes, already counted" stops a point being paid twice. Undo takes back any step.
- **It hides names** until the end.

At the end you get the new marks as a spreadsheet, and a short note for each student whose mark changed.

## Does it work?

Twelve points in 8 real questions were written down from the question and its model answer alone. Then every answer was read and labelled by the AI assistant that helped build this, and only then was the search run. Each student who made a point took a turn as the one who asked, and reading stopped after three in a row that didn't fit.

| | Others found | Nobody missed | Answers read for nothing |
|---|---|---|---|
| Search for one key word | 53% | 17% of the time | under 1 |
| Match the words of the sentence | 82% | 28% | 4 |
| **Who Else?** | **97%** | **76%** | **4** |

These points were common ones, so the teacher read 64 in every 100 answers before stopping. In the sample class, where the point is rarer, it is 12 of 30.

`npm test` runs the 10 checks, and [`test/README.md`](test/README.md) says how to repeat this table.

**What it can't do yet.** It needs typed answers, so handwritten papers have to wait. And about 1 time in 4 it still misses someone, so for a big exam keep reading past the stop.

## What's inside

| Part | Where |
|---|---|
| Search: words, meaning, and learning from yes and no | [`src/rank.js`](src/rank.js) |
| The rules for marks | [`src/case.js`](src/case.js) |
| Reading spreadsheets and Google Forms downloads | [`src/read.js`](src/read.js) |
| The page | [`src/app.js`](src/app.js), [`index.html`](index.html), [`style.css`](style.css) |

No build step and no server: open the folder with any static web server. The model is [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2) (Apache 2.0), shrunk to 23 MB and run by [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) (MIT). The fonts are Figtree and Kalam (OFL).

## How it was made

Made together with Claude, an AI assistant, which was used for the planning, code, tests, video and text.
