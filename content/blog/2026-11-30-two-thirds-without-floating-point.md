---
title: Two-thirds, without floating point
description: How Robert's Rules decides a vote in a dozen lines — what counts toward quorum, what an abstention does, and why the threshold is checked by multiplying rather than dividing.
tags: [roberts-rules, java]
---

When I started on [Robert's Rules](/projects/roberts-rules), I assumed deciding a vote would be the easy part. Count the ayes, count the noes, compare. It turned out to be the place where the most questions hide in the fewest lines. This is the whole function:

```java
public static VoteOutcome tally(int votesFor, int votesAgainst, int votesAbstain,
                                VotingThreshold threshold, int quorum) {
    int cast = votesFor + votesAgainst + votesAbstain;
    if (quorum > 0 && cast < quorum) {
        return VoteOutcome.NO_QUORUM;
    }
    int decisive = votesFor + votesAgainst;
    boolean adopted = switch (threshold) {
        case MAJORITY -> votesFor > votesAgainst;
        case TWO_THIRDS -> decisive > 0 && votesFor * 3 >= decisive * 2;
        case UNANIMOUS -> votesFor > 0 && votesAgainst == 0;
    };
    return adopted ? VoteOutcome.ADOPTED : VoteOutcome.FAILED;
}
```

Every line is an answer to a question somebody will eventually argue about in a meeting.

## Two different denominators

There are two counts in play, and they are not the same:

$$
\text{cast} = f + a + s \qquad\qquad \text{decisive} = f + a
$$

where $f$ is the votes for, $a$ the votes against, and $s$ the abstentions.

**Quorum is measured against ballots cast.** An abstention is a ballot: the member showed up to the question and declined to take a side. So abstentions count toward quorum.

**The decision is measured against decisive votes.** An abstention is not a no. With one vote for, none against and nine abstentions, a majority motion carries, 1–0. That surprises people, but it is what "a majority of the votes cast" means when abstentions are not votes — and it is what the specification says:

```java
tally(1, 0, 9, MAJORITY, 0)   == ADOPTED
tally(2, 1, 6, TWO_THIRDS, 0) == ADOPTED
```

(One caveat I should be honest about: the book defines quorum by who is *present*. This application decides many things asynchronously, where "present" has no clear meaning, so it counts ballots instead. That is a deliberate departure.)

## The majority that isn't "half"

A majority is *more than half*, not *half or more*. Writing it as $f > a$ gets the edge cases right without mentioning half at all:

- A tie fails. $2 > 2$ is false.
- A vote nobody takes part in fails. $0 > 0$ is false.

Had it been written as "at least 50% of decisive votes", both of those would have needed special cases — and the second would have divided by zero.

## Two-thirds by cross-multiplication

The interesting line is this one:

```java
case TWO_THIRDS -> decisive > 0 && votesFor * 3 >= decisive * 2;
```

The rule is that the votes for must be at least two-thirds of the decisive votes:

$$
\frac{f}{f + a} \ge \frac{2}{3}
$$

The obvious translation divides, and division is where this goes wrong. Two-thirds has no exact binary representation, so `votesFor / (double) decisive >= 2.0 / 3.0` compares two rounded numbers and trusts that they were rounded the same way. On the boundary — 2 of 3, 4 of 6, 200 of 300, exactly the cases a close vote lands on — that is a bet, not a guarantee.

Multiplying both sides by $3(f + a)$, which is positive, gives an equivalent inequality with no division in it:

$$
3f \ge 2(f + a)
$$

Everything is an integer, so the comparison is exact. Two votes to one: $6 \ge 6$, carries. Three to two: $9 \ge 10$ is false, fails. No epsilon, no rounding mode, nothing to explain to the member who lost by one.

The `decisive > 0` guard is not there to avoid a division — there isn't one any more — but because $0 \ge 0$ is true. Without it, a vote in which everyone abstained would pass by two-thirds.

Simplified, the condition is just $f \ge 2a$: at least twice as many for as against. I kept the longer form in the code because it reads as the rule it implements.

## Unanimous means somebody said yes

```java
case UNANIMOUS -> votesFor > 0 && votesAgainst == 0;
```

"No one objected" and "everyone agreed" come apart when no one votes. Requiring at least one aye means silence is not consent.

## Why it is a pure function

`tally` takes five integers and returns one of three values. It does not know what a motion is, or a database, or a user. That is on purpose, and it is true of the whole rules engine: it is a set of pure functions with no dependencies beyond the JDK, and each of its checks returns either *allowed* or *refused, with a reason*.

That buys two things. The specification for the rules is a plain file of assertions that runs in a couple of seconds, so every odd case above is pinned down by a line you can read. And the same function decides the vote everywhere — when the chair closes it, when it closes itself because the last member voted, and when the application shows what the outcome *would* be if voting ended now.

You can try that last part on the [project page](/projects/roberts-rules): set the ballots, change the threshold and the quorum, and watch 3–2 fail a two-thirds vote that 2–1 carries.
