---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

Before reading code, check that `phase-3/mvp` is up to date with `origin/phase-3/mvp` (`git fetch`, then compare). If it is behind, say so and ask before continuing.

Create the ticket branch `mvp/<NN>-<slug>` off `phase-3/mvp`. `<NN>` is the number in the ticket title, not the issue number ("MVP 04: Edit and delete tasks" → `mvp/04-edit-delete-tasks`).

Call the Skill tool with "tdd" and test at the ticket's **Seams** section: those seams are already agreed with the user. If the ticket has no Seams section, propose seams and wait for the user's yes before writing a test.

Run typechecking regularly, single test files regularly, and `npm run check` once at the end.

If the ticket changes what the UI shows, start the `dev` preview from `.claude/launch.json`, walk the changed flow in the browser, and take a screenshot. The steps you walked become the PR's "How to verify".

Once done, commit your work to the ticket branch, then call the Skill tool with "code-review" against `phase-3/mvp`: it reviews committed work only. Fix the findings you agree with and commit again.
