/**
 * Contact form: field rules and submission.
 *
 * The site is static, so messages go to a hosted form endpoint configured in
 * site.config.ts (`contact.endpoint`). Validation lives here, apart from the
 * component, so it can be unit-tested.
 */
import { site } from '../../site.config'

export interface Inquiry {
  name: string
  email: string
  topic: string
  message: string
  /** Honeypot: hidden from people, so anything in it means a bot filled the form. */
  website: string
}

export const MESSAGE_MIN = 20
export const MESSAGE_MAX = 5000

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Each rule returns an error message, or undefined when the value is fine. */
export const rules = {
  name: (value: string) => (value.trim() ? undefined : 'Enter your name.'),
  email: (value: string) => {
    const email = value.trim()
    if (!email) return 'Enter your email address so I can reply.'
    return EMAIL.test(email) ? undefined : 'Enter an email address like name@example.com.'
  },
  message: (value: string) => {
    const length = value.trim().length
    if (length === 0) return 'Write a message.'
    if (length < MESSAGE_MIN) return `Add a little more detail (at least ${MESSAGE_MIN} characters).`
    if (length > MESSAGE_MAX) return `Shorten the message to ${MESSAGE_MAX.toLocaleString('en-US')} characters or fewer.`
    return undefined
  },
}

/** `VITE_CONTACT_ENDPOINT` (build-time env) overrides site.config.ts, e.g. for a staging form. */
export const contactEndpoint: string = import.meta.env?.VITE_CONTACT_ENDPOINT || site.contact.endpoint

export class InquiryError extends Error {}

export async function sendInquiry(inquiry: Inquiry, endpoint = contactEndpoint, fetcher: typeof fetch = fetch) {
  // Pretend success to bots without sending anything.
  if (inquiry.website) return

  if (!endpoint) throw new InquiryError('The contact form is not connected yet.')

  let response: Response
  try {
    response = await fetcher(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        name: inquiry.name.trim(),
        email: inquiry.email.trim(),
        topic: inquiry.topic,
        message: inquiry.message.trim(),
        _subject: `[${site.title}] ${inquiry.topic} — ${inquiry.name.trim()}`,
      }),
    })
  } catch {
    throw new InquiryError("Couldn't reach the server. Check your connection and try again.")
  }

  if (!response.ok) {
    throw new InquiryError(
      response.status === 429
        ? 'Too many messages were sent in a short time. Wait a minute and try again.'
        : `The message couldn't be sent (error ${response.status}). Try again in a moment.`,
    )
  }
}
