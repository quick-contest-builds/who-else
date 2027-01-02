<p align="center"><img src="docs/social.png" alt="One student asked about a mark. Who else deserved it?" width="100%"></p>

<h1 align="center">Who Else?</h1>

<p align="center"><b>One student asks about a mark, and the teacher puts it right.<br>Who Else? finds everyone who wrote the same thing and never asked, even in handwriting.</b></p>

<p align="center"><a href="https://quick-contest-builds.github.io/who-else/"><b>Open the app</b></a> &nbsp;·&nbsp; <a href="docs/demo.mp4"><b>Watch the video</b></a> &nbsp;·&nbsp; <a href="docs/slides.pdf"><b>See the slides</b></a> &nbsp;·&nbsp; <a href="#does-it-work"><b>See the test</b></a></p>

- **It reads real papers.** Photos from a phone or a scanned PDF, as well as typed answers.
- **Nobody is skipped.** The closest answers come first, then everyone left at a glance. Papers it can't read well come up first, so untidy writing costs no one a mark.
- **The teacher decides every mark.** The AI only chooses what to show next.
- **Nothing is uploaded.** The AI runs inside the page, with no account and no key.

![A teacher says yes or no to each handwritten answer, glances at the rest, and gets the list](docs/demo.gif)

## Try it in 30 seconds

1. Open the app. A made-up class of 36 is already there, on handwritten papers. Meera asked why "the ship is hollow and full of air" got 1 out of 3.
2. Press **Find who else**. For this class it starts straight away.
3. Say **Yes** or **No** to each answer, then press **Glance at the other 24**. Caio's writing was too hard to read, and Kiran wrote "like a bowl, there is nothing in the middle". Both deserve the mark.

Then press **Use my class** and add your own papers. No papers to hand? The same window has 8 sample photos, so you can watch it read handwriting from scratch.

## The problem

Marks get corrected for the students who ask. Not everyone does.

- At a large US university, men were **18.6% more likely** than women to have a grade changed in their favour, and men asked more often ([Li and Zafar, NBER 26703](https://www.nber.org/papers/w26703)).
- A wrong mark is rarely alone. In 2,273 real answers marked by two people, when one mark was at least a point too low by the second marker's view, someone else with the same mark or lower was too, **98 times in 100**.

A teacher who wants to be fair would read everyone's answer again. But students ask after they get their papers back, and by then the other papers have gone home.

## How it works

```mermaid
flowchart LR
    P["Photos or a scan,<br/>before the papers<br/>go back"] --> R["The page reads<br/>the handwriting"]
    A["Later, one student asks.<br/>The teacher writes the<br/>point in a sentence"] --> C
    R --> C["The closest answers<br/>come up, with the lines<br/>that matter lit"]
    C --> D{"Same<br/>point?"}
    D -- yes --> E["Mark goes up"]
    D -- no --> F["Mark stays"]
    E --> G["Everyone left,<br/>at a glance"]
    F --> G
```

- **The teacher always sees the real handwriting.** The reading only decides the order, so a misread word can't cost anyone a mark.
- **It knows what it can't read.** Those papers are never ranked low and forgotten. They go to the front of the glance.
- **It compares meaning.** "Like a bowl" and "full of air" are the same point with none of the same words.
- **Corrections add up.** The next student who asks starts from the marks as they are now, and any correction can be taken back.
- **It can't make things worse.** Marks never go down. With typed answers they never pass the full mark.
- **It keeps the class for next time**, on that device only, until you delete it.

At the end you copy the new marks, in the order of your own sheet, and a short note for each student.

## Does it work?

Twelve points in 8 real questions were written down from the question and its model answer. Then every answer was read and labelled by the AI assistant that helped build this, and only then was the search run. Each student who made a point took a turn as the one who asked, and reading stopped after three answers in a row that didn't fit.

| Before the final glance | Others found |
|---|---|
| Search for one key word (typed) | 53% |
| **Who Else?, handwritten pages** | **91%** |
| **Who Else?, typed answers** | **97%** |

The glance is for the rest. `npm test` runs 20 checks, and [`test/README.md`](test/README.md) says how to repeat this table.

**Where it can still improve.** The handwriting in this test was drawn by computer in 30 styles, as tilted, shaded photos. Real writing is harder: on two real pages it misread about 1 word in 8 on one and 3 in 10 on the other. So the messier the class, the more the glance has to do. It reads English for now.

## What's inside

| Part | Where |
|---|---|
| Reading handwriting: finds the lines, then the words | [`src/hand.js`](src/hand.js) |
| Search: words, meaning, and learning from yes and no | [`src/rank.js`](src/rank.js) |
| The rules for marks | [`src/case.js`](src/case.js) |
| Photos, PDFs, spreadsheets and Google Forms downloads | [`src/photos.js`](src/photos.js), [`src/read.js`](src/read.js) |
| The page | [`src/app.js`](src/app.js), [`index.html`](index.html), [`style.css`](style.css) |

No build step and no server: open the folder with any static web server. For your own papers it fetches 49 MB once: [PP-OCRv6 small](https://github.com/PaddlePaddle/PaddleOCR), cut down here from 31 MB to 11 MB, and [all-MiniLM-L6-v2](https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2), both run by [ONNX Runtime Web](https://github.com/microsoft/onnxruntime). All licences are in [`vendor/LICENSES.txt`](vendor/LICENSES.txt).

## How it was made

Made together with Claude, an AI assistant, which was used for the planning, code, tests, video and text.
