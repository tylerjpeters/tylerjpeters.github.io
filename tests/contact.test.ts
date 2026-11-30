import { describe, expect, it, vi } from 'vitest'
import { InquiryError, MESSAGE_MAX, rules, sendInquiry, type Inquiry } from '../src/lib/contact'

const inquiry: Inquiry = {
  name: ' Ada Lovelace ',
  email: ' ada@example.com ',
  topic: 'General',
  message: '  I have a question about the lineage engine.  ',
  website: '',
}

const respond = (status: number) => vi.fn(async () => new Response('{}', { status })) as unknown as typeof fetch

describe('contact form rules', () => {
  it('requires a name', () => {
    expect(rules.name('  ')).toBeTruthy()
    expect(rules.name('Ada')).toBeUndefined()
  })

  it('requires a plausible email address', () => {
    for (const bad of ['', 'ada', 'ada@', 'ada@example', '@example.com', 'a b@example.com']) {
      expect(rules.email(bad), bad).toBeTruthy()
    }
    expect(rules.email(' ada@example.com ')).toBeUndefined()
  })

  it('bounds the message length', () => {
    expect(rules.message('')).toBeTruthy()
    expect(rules.message('too short')).toBeTruthy()
    expect(rules.message('x'.repeat(MESSAGE_MAX + 1))).toBeTruthy()
    expect(rules.message('This is long enough to send.')).toBeUndefined()
  })
})

describe('sendInquiry', () => {
  it('posts trimmed fields as JSON', async () => {
    const fetcher = respond(200)
    await sendInquiry(inquiry, 'https://forms.example/f/abc', fetcher)

    const [url, init] = vi.mocked(fetcher).mock.calls[0]
    expect(url).toBe('https://forms.example/f/abc')
    expect(init?.method).toBe('POST')
    expect(JSON.parse(String(init?.body))).toMatchObject({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      topic: 'General',
      message: 'I have a question about the lineage engine.',
    })
    expect(JSON.parse(String(init?.body))).not.toHaveProperty('website')
  })

  it('drops submissions that filled the honeypot, without sending', async () => {
    const fetcher = respond(200)
    await expect(sendInquiry({ ...inquiry, website: 'http://spam.example' }, 'https://forms.example/f/abc', fetcher)).resolves.toBeUndefined()
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('fails clearly when no endpoint is configured', async () => {
    await expect(sendInquiry(inquiry, '', respond(200))).rejects.toBeInstanceOf(InquiryError)
  })

  it('reports server and network failures in plain words', async () => {
    await expect(sendInquiry(inquiry, 'https://forms.example/f/abc', respond(500))).rejects.toThrow(/error 500/)
    await expect(sendInquiry(inquiry, 'https://forms.example/f/abc', respond(429))).rejects.toThrow(/Too many/)
    const offline = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    await expect(sendInquiry(inquiry, 'https://forms.example/f/abc', offline)).rejects.toThrow(/connection/)
  })
})
