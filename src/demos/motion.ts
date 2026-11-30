/**
 * A small, standalone model of how a main motion moves through Robert's Rules,
 * following the rules engine of the Robert's Rules project (see
 * content/projects/roberts-rules.md). It covers one main motion — no
 * amendments or other child motions — which is enough to show the idea: every
 * action is either in order or refused with a reason.
 */

export type MotionStatus =
  | 'PENDING_SECOND'
  | 'SECONDED'
  | 'IN_DEBATE'
  | 'VOTING'
  | 'ADOPTED'
  | 'FAILED'
  | 'WITHDRAWN'
  | 'TABLED'
  | 'POSTPONED'

export type Threshold = 'MAJORITY' | 'TWO_THIRDS' | 'UNANIMOUS'
export type VoteOutcome = 'ADOPTED' | 'FAILED' | 'NO_QUORUM'

export interface Tally {
  for: number
  against: number
  abstain: number
}

/**
 * Decides a vote. Abstentions count toward quorum (it is measured in ballots
 * cast) but not toward the decision. Two-thirds is checked by integer
 * cross-multiplication, so there is no rounding: 2–1 carries, 3–2 does not.
 */
export function tally({ for: ayes, against: noes, abstain }: Tally, threshold: Threshold, quorum: number): VoteOutcome {
  const cast = ayes + noes + abstain
  if (quorum > 0 && cast < quorum) return 'NO_QUORUM'

  const decisive = ayes + noes
  const adopted =
    threshold === 'MAJORITY'
      ? ayes > noes
      : threshold === 'TWO_THIRDS'
        ? decisive > 0 && ayes * 3 >= decisive * 2
        : ayes > 0 && noes === 0

  return adopted ? 'ADOPTED' : 'FAILED'
}

export type Action =
  | 'second'
  | 'openDebate'
  | 'openVoting'
  | 'closeVoting'
  | 'table'
  | 'takeFromTable'
  | 'postpone'
  | 'resume'
  | 'withdraw'

export interface ActionInfo {
  label: string
  /** Who may do it. */
  by: 'Any member' | 'Chair' | 'Mover or chair'
}

export const actions: Record<Action, ActionInfo> = {
  second: { label: 'Second', by: 'Any member' },
  openDebate: { label: 'Open debate', by: 'Chair' },
  openVoting: { label: 'Open voting', by: 'Chair' },
  closeVoting: { label: 'Close voting', by: 'Chair' },
  table: { label: 'Lay on the table', by: 'Chair' },
  takeFromTable: { label: 'Take from the table', by: 'Chair' },
  postpone: { label: 'Postpone', by: 'Chair' },
  resume: { label: 'Resume', by: 'Chair' },
  withdraw: { label: 'Withdraw', by: 'Mover or chair' },
}

export const statusLabels: Record<MotionStatus, string> = {
  PENDING_SECOND: 'Awaiting a second',
  SECONDED: 'Seconded',
  IN_DEBATE: 'In debate',
  VOTING: 'Voting',
  ADOPTED: 'Adopted',
  FAILED: 'Failed',
  WITHDRAWN: 'Withdrawn',
  TABLED: 'Laid on the table',
  POSTPONED: 'Postponed',
}

const ACTIVE: MotionStatus[] = ['PENDING_SECOND', 'SECONDED', 'IN_DEBATE', 'VOTING']
export const isActive = (status: MotionStatus) => ACTIVE.includes(status)
export const isDecided = (status: MotionStatus) => ['ADOPTED', 'FAILED', 'WITHDRAWN'].includes(status)

export interface Context {
  ballots: Tally
  threshold: Threshold
  quorum: number
}

export type Check = { allowed: true; next: MotionStatus } | { allowed: false; reason: string }

const ok = (next: MotionStatus): Check => ({ allowed: true, next })
const no = (reason: string): Check => ({ allowed: false, reason })

/** Is `action` in order for a motion in `status`? If so, where does it lead? */
export function check(status: MotionStatus, action: Action, context: Context): Check {
  const label = statusLabels[status].toLowerCase()

  switch (action) {
    case 'second':
      return status === 'PENDING_SECOND' ? ok('SECONDED') : no(`Only a motion awaiting a second can be seconded (it is ${label}).`)

    case 'openDebate':
      return status === 'SECONDED' ? ok('IN_DEBATE') : no(`Debate opens on a seconded motion (it is ${label}).`)

    case 'openVoting':
      return status === 'SECONDED' || status === 'IN_DEBATE'
        ? ok('VOTING')
        : no(`Voting opens on a motion that is seconded or in debate (it is ${label}).`)

    case 'closeVoting': {
      if (status !== 'VOTING') return no(`There is no vote to close (the motion is ${label}).`)
      const outcome = tally(context.ballots, context.threshold, context.quorum)
      return outcome === 'NO_QUORUM'
        ? no(`No quorum: ${context.quorum} ballots are needed and the vote stays open until they are cast.`)
        : ok(outcome)
    }

    case 'table':
      return isActive(status) ? ok('TABLED') : no(`Only a motion on the floor can be laid on the table (it is ${label}).`)

    case 'takeFromTable':
      return status === 'TABLED' ? ok('IN_DEBATE') : no('Only a tabled motion can be taken from the table.')

    case 'postpone':
      if (status === 'VOTING') return no('A motion cannot be postponed once voting has begun.')
      return isActive(status) ? ok('POSTPONED') : no(`Only a motion on the floor can be postponed (it is ${label}).`)

    case 'resume':
      return status === 'POSTPONED' ? ok('IN_DEBATE') : no('Only a postponed motion can be resumed.')

    case 'withdraw':
      return isActive(status) ? ok('WITHDRAWN') : no(`Only a motion on the floor can be withdrawn (it is ${label}).`)
  }
}
