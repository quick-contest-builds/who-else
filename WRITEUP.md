# Who Else?

**One student asks about a mark, and the teacher puts it right. Who Else? finds everyone who made the same point and never asked.**

Track: app and software. Theme: Understand and Diagnose.

[Try it](https://quick-contest-builds.github.io/who-else/) · [Code](https://github.com/quick-contest-builds/who-else) · [90-second video](https://github.com/quick-contest-builds/who-else/blob/main/docs/demo.mp4)

## The educational problem

A class writes an answer to "Why does a steel nail sink, but a steel ship float?" Meera writes that the ship is hollow and full of air, and gets 1 out of 3. She asks. The teacher reads it again, agrees, and makes it 2.

**Seven classmates made the same point in other words. They also got 1. They didn't ask, so nothing changes for them.**

This happens after every test, and it isn't random who loses:

- **Asking pays, and not everyone asks.** At a large US university, men were 18.6% more likely than women to have a grade changed in their favour, and men asked more often ([Li and Zafar, NBER 26703](https://www.nber.org/papers/w26703)).
- **A wrong mark is rarely alone.** We looked at 2,273 real answers that two people had marked. When one mark was at least a point too low by the second marker's view, someone else with the same mark or lower was too, 98 times in 100.

A fair teacher would read the whole pile again. With 120 answers and one free period, who has the time?

It is for any teacher who marks written answers, and for the students who don't speak up.

## The solution

1. **The teacher corrects one mark**, as they do now, and writes what the student got right in one sentence.
2. **Who Else? brings up the closest answer in the class**, with the name hidden. The teacher taps "Yes", "Yes, already counted" or "No". Then comes the next one.
3. **After three in a row that don't fit, it says so**, and says how many are left unread. The teacher can stop or keep going.
4. **The names appear at the end**, with the new marks as a file and a short note for each student.

In the sample class, the teacher reads 12 answers out of 30 and finds all seven. One of them wrote "the ship is like a bowl, there is nothing in the middle". It never uses the words air, hollow or dense, and it is the same idea.

It works with a spreadsheet, a CSV or a Google Forms quiz download. There is no account, and the answers never leave the page: the language model runs inside the browser.

## What is original about it

**It starts from the correction.** Other tools look through a whole class for marks that seem out of line. That can't work when everyone who made the point got the same low mark, because then nothing looks out of line. The one sign that something is wrong is the student who asked. Who Else? takes that single correction, which a person has already made, and carries it to everyone it belongs to.

**It spreads the point, not the wording.** It compares meaning, clause by clause, so a right idea in the middle of a clumsy answer still counts.

**The AI never marks.** It only chooses what the teacher reads next, and it learns from each yes and no. It doesn't see the marks. Marks can only go up, by the same amount, and never past the maximum.

## Does it work?

We took 12 points from 8 real questions and wrote them down from the question and its model answer alone. Then every answer was read and labelled by the AI assistant we worked with, and only then was the search run. Each student who made a point took a turn as the one who asked.

| | Others found | Nobody missed |
|---|---|---|
| Search for one key word | 53% | 17% of the time |
| Match the words of the sentence | 82% | 28% |
| **Who Else?** | **97%** | **76%** |

The teacher read about 4 answers for nothing each time. These points were common ones, so reading stopped after 64 in every 100 answers. The rarer the point, the fewer there are to read.

**Where it falls short.** It needs typed answers, so handwritten papers have to wait. And about 1 time in 4 it still misses someone, so for a big exam it is worth reading past the stop. Next we would like to try it with a few teachers on their own classes.

## How it was made

Made together with Claude, an AI assistant, which was used for the planning, code, tests, video and text. The app uses all-MiniLM-L6-v2, a small open language model, run by ONNX Runtime Web. The test answers were collected by Mohler, Bunescu and Mihalcea (ACL 2011).
