# Who Else?

**One student asks about a mark, and the teacher puts it right. Who Else? finds everyone who wrote the same thing and never asked, even in handwriting.**

Track: app and software. Theme: Understand and Diagnose.

[Try it](https://quick-contest-builds.github.io/who-else/) · [Code](https://github.com/quick-contest-builds/who-else) · [Video, 1 min 42 s](https://github.com/quick-contest-builds/who-else/blob/main/docs/demo.mp4)

## The educational problem

A class answers "Why does a steel nail sink, but a steel ship float?" Meera writes that the ship is hollow and full of air, and gets 1 out of 3. Meera asks. The teacher reads it again, agrees, and makes it 2.

**Seven classmates made the same point in other words. They also got 1. They didn't ask, so nothing changes for them.**

- **Asking pays, and not everyone asks.** At a large US university, men were 18.6% more likely than women to have a grade changed in their favour, and men asked more often ([Li and Zafar, NBER 26703](https://www.nber.org/papers/w26703)).
- **A wrong mark is rarely alone.** We looked at 2,273 real answers that two people had marked. When one mark was at least a point too low by the second marker's view, someone else with the same mark or lower was too, 98 times in 100.

Even a teacher who wants to put it right usually can't. Students ask after they get their papers back, and **by then the other papers have gone home.**

It is for any teacher who marks written answers, and for the students who don't speak up.

## The solution

1. **Before handing the papers back**, the teacher takes a photo of each one, or scans the stack into a PDF. The page reads the handwriting. Typed answers from a spreadsheet or a Google Forms quiz work too.
2. **When a student asks**, the teacher writes what that student got right, in one sentence.
3. **The closest answers come up first**, as the real handwriting with the lines that matter lit. The teacher taps "Yes", "Yes, already counted" or "No".
4. **Then everyone left, at a glance.** The teacher ticks any that make the point, so the whole class gets checked.
5. **The teacher copies the new marks** and a short note for each student.

In the sample class it takes 11 answers and one glance to find all seven. Kiran wrote "the ship is like a bowl, there is nothing in the middle". It never uses the words air, hollow or dense, and it is the same idea.

There is no account, and nothing is uploaded. The AI runs inside the browser, and a class is kept only on the teacher's own device.

## What is original about it

**It starts from the correction.** Other tools look through a class for marks that seem out of line. When everyone who made a point got the same low mark, nothing looks out of line. The one sign that something is wrong is the student who asked. Who Else? carries that single correction, which a person has already made, to everyone it belongs to.

**It doesn't need to read handwriting perfectly.** The reading only decides which paper comes up next, and the teacher sees the paper itself. So a misread word changes the order, never a mark.

**It says what it can't read.** Ranking messy papers last would quietly leave out students with untidy writing. Here those papers go to the front of the glance, for the teacher's own eyes.

**The AI never marks.** Marks only go up, by the amount the teacher chose, and any correction can be taken back.

## Does it work?

We took 12 points from 8 real questions and wrote them down from the question and its model answer. Then every answer was read and labelled by the AI assistant we worked with, and only then was the search run. Each student who made a point took a turn as the one who asked, and reading stopped after three answers in a row that didn't fit.

| Before the final glance | Others found |
|---|---|
| Search for one key word (typed) | 53% |
| **Who Else?, handwritten pages** | **91%** |
| **Who Else?, typed answers** | **97%** |

The glance is there for the rest.

**Where it can still improve.** The handwriting in this test was drawn by computer in 30 styles, as tilted, shaded photos. Real writing is harder. On two real pages it misread about 1 word in 8 on one and 3 in 10 on the other, so with a messy class the glance does more of the work. It reads English for now. Next we would like a few teachers to try it on their own papers.

## How it was made

Made together with Claude, an AI assistant, which was used for the planning, code, tests, video and text. The app uses two small open models: PP-OCRv6 for handwriting and all-MiniLM-L6-v2 for meaning, run by ONNX Runtime Web. The test answers were collected by Mohler, Bunescu and Mihalcea (ACL 2011).
