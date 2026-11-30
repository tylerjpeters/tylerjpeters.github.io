---
title: Robert's Rules
description: A web application for running meetings under Robert's Rules of Order — motions, seconds, debate, amendments and votes, with out-of-order steps refused.
icon: i-lucide-gavel
status: active
order: 2
tags: [java, spring-boot, vue, postgresql]
demo: motion-simulator
---

Robert's Rules of Order is a protocol: who may speak, what may be proposed while something else is pending, how many votes it takes. Boards and committees mostly run it from memory, and mostly get it roughly right. This application runs it exactly. A member moves a motion, someone seconds it, it is debated, amended and voted on — and a step that is out of order is refused, with the reason.

It is built for small assemblies — boards, committees, working groups — that decide things either in a live meeting or asynchronously over a few days.

## What it does

- **Motions with a full lifecycle.** Seconds, debate with for/against/question/comment entries, first- and second-degree amendments, calling the question, laying on the table, postponing, withdrawing, reconsidering.
- **A flow per team.** Each team chooses its own procedure: whether a second is required, which procedural motions are allowed, quorum, secret ballot, and a voting threshold (majority, two-thirds or unanimous) for each kind of question.
- **Voting that closes itself.** A vote ends as soon as every present voting member has cast a ballot, unless the team prefers the chair to close it or quorum has not been reached.
- **A record.** Every transition is written to an audit log, and a meeting's minutes are generated from it.
- **Live updates and email.** Open pages update as things happen; members get notifications and digests, and can vote from a link in an email.

## How it is built

The backend is Spring Boot on Java 21 with PostgreSQL; the frontend is Vue 3 with PrimeVue; sign-in is handled by Keycloak; live updates go over STOMP on a WebSocket, one topic per team.

The part I care most about is the **rules engine**. It is a single class of pure functions over a handful of enums — no framework, no database, nothing but the JDK. Each function answers one question ("may this motion be seconded?") with either *yes* or *no, because…*, and that reason is exactly what the person sees when the application refuses them. Because the engine depends on nothing, its specification is a plain Java file that CI compiles and runs in seconds, separately from the slower tests that need a database.

Two modelling decisions keep it small:

- **Amendments and "calling the question" are not special states.** They are motions in their own right — children of the motion they apply to — and go through the same lifecycle, with their own second and their own vote. A rank decides what is in order: a new motion is allowed only if it outranks everything already pending.
- **A team's flow is data.** The engine takes the team's settings as an immutable value, so "does this team require a second?" is a parameter, not a branch scattered through the code.

Around the engine, every change to a motion follows the same four steps: lock the row, check the person's role, ask the engine, then apply the transition — which records the event, notifies members and broadcasts the update.

The rule that a team has **one motion on the floor at a time** is checked in the service layer and also enforced by the database, as a partial unique index:

```sql
-- Only one active top-level motion per team at any time.
create unique index one_active_motion_per_team on motion (team_id)
    where status in ('PENDING_SECOND', 'SECONDED', 'IN_DEBATE', 'VOTING')
      and parent_motion_id is null;
```

## Where it departs from the book

Deliberately, in a few places: quorum counts ballots cast rather than members present; a motion referred to committee does not come back; withdrawing a motion does not need the assembly's consent; and there are no time limits on reconsidering or taking a motion from the table. It runs as a single instance.
