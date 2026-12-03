---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

Before reading code, check that the branch is up to date with `origin/phase-3/mvp` (`git fetch`, then compare). If it is behind, say so and ask before continuing.

Before reading code, check that the branch is up to date with `origin/phase-3/mvp` (`git fetch`, then compare). If it is behind, say so and ask before continuing.

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Once done, call the Skill tool with "code-review" to review the work.

Commit your work to the current branch.
