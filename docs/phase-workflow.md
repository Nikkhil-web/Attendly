# Phase workflow

Implement one phase at a time using its checklist in `phases/`. Mark tasks complete only when the code or document is present. Record decisions in that phase and in an ADR when they affect architecture. Keep later-phase product features out of foundation work.

Before closing a phase, review its acceptance criteria, run the documented lint, typecheck, unit, build, and relevant end-to-end commands, and update setup documentation. A phase is done when its criteria pass and its remaining open decisions are explicitly recorded.
