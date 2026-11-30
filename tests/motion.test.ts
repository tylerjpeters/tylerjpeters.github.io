import { describe, expect, it } from 'vitest'
import { actions, check, tally, type Action, type Context, type MotionStatus } from '../src/demos/motion'

const context = (overrides: Partial<Context> = {}): Context => ({
  ballots: { for: 0, against: 0, abstain: 0 },
  threshold: 'MAJORITY',
  quorum: 0,
  ...overrides,
})

const next = (status: MotionStatus, action: Action, ctx = context()) => {
  const result = check(status, action, ctx)
  return result.allowed ? result.next : null
}

describe('tally', () => {
  it('majority: more ayes than noes; ties and empty votes fail', () => {
    expect(tally({ for: 3, against: 2, abstain: 0 }, 'MAJORITY', 0)).toBe('ADOPTED')
    expect(tally({ for: 2, against: 2, abstain: 0 }, 'MAJORITY', 0)).toBe('FAILED')
    expect(tally({ for: 0, against: 0, abstain: 0 }, 'MAJORITY', 0)).toBe('FAILED')
  })

  it('abstentions do not count toward the decision', () => {
    expect(tally({ for: 1, against: 0, abstain: 9 }, 'MAJORITY', 0)).toBe('ADOPTED')
    expect(tally({ for: 2, against: 1, abstain: 6 }, 'TWO_THIRDS', 0)).toBe('ADOPTED')
  })

  it('two-thirds is exact: 2–1 carries, 3–2 does not', () => {
    expect(tally({ for: 2, against: 1, abstain: 0 }, 'TWO_THIRDS', 0)).toBe('ADOPTED')
    expect(tally({ for: 3, against: 2, abstain: 0 }, 'TWO_THIRDS', 0)).toBe('FAILED')
    expect(tally({ for: 0, against: 0, abstain: 4 }, 'TWO_THIRDS', 0)).toBe('FAILED')
  })

  it('unanimous needs at least one aye and no noes', () => {
    expect(tally({ for: 4, against: 0, abstain: 2 }, 'UNANIMOUS', 0)).toBe('ADOPTED')
    expect(tally({ for: 4, against: 1, abstain: 0 }, 'UNANIMOUS', 0)).toBe('FAILED')
    expect(tally({ for: 0, against: 0, abstain: 3 }, 'UNANIMOUS', 0)).toBe('FAILED')
  })

  it('quorum counts every ballot cast, abstentions included', () => {
    expect(tally({ for: 2, against: 0, abstain: 0 }, 'MAJORITY', 3)).toBe('NO_QUORUM')
    expect(tally({ for: 2, against: 0, abstain: 1 }, 'MAJORITY', 3)).toBe('ADOPTED')
  })
})

describe('motion lifecycle', () => {
  it('follows the ordinary path to a decision', () => {
    expect(next('PENDING_SECOND', 'second')).toBe('SECONDED')
    expect(next('SECONDED', 'openDebate')).toBe('IN_DEBATE')
    expect(next('IN_DEBATE', 'openVoting')).toBe('VOTING')
    expect(next('VOTING', 'closeVoting', context({ ballots: { for: 3, against: 1, abstain: 0 } }))).toBe('ADOPTED')
    expect(next('VOTING', 'closeVoting', context({ ballots: { for: 1, against: 3, abstain: 0 } }))).toBe('FAILED')
  })

  it('refuses steps that are out of order, with a reason', () => {
    for (const [status, action] of [
      ['PENDING_SECOND', 'openDebate'],
      ['PENDING_SECOND', 'openVoting'],
      ['IN_DEBATE', 'second'],
      ['VOTING', 'postpone'],
      ['ADOPTED', 'withdraw'],
      ['TABLED', 'openVoting'],
      ['IN_DEBATE', 'takeFromTable'],
    ] as [MotionStatus, Action][]) {
      const result = check(status, action, context())
      expect(result.allowed, `${action} from ${status}`).toBe(false)
      if (!result.allowed) expect(result.reason).not.toBe('')
    }
  })

  it('keeps the vote open when quorum is not met', () => {
    const result = check('VOTING', 'closeVoting', context({ ballots: { for: 2, against: 0, abstain: 0 }, quorum: 5 }))
    expect(result).toMatchObject({ allowed: false })
  })

  it('parks and returns motions', () => {
    expect(next('VOTING', 'table')).toBe('TABLED')
    expect(next('TABLED', 'takeFromTable')).toBe('IN_DEBATE')
    expect(next('SECONDED', 'postpone')).toBe('POSTPONED')
    expect(next('POSTPONED', 'resume')).toBe('IN_DEBATE')
    expect(next('IN_DEBATE', 'withdraw')).toBe('WITHDRAWN')
  })

  it('describes every action', () => {
    expect(Object.keys(actions)).toHaveLength(9)
  })
})
