<script setup lang="ts">
import { nextTick, ref } from 'vue'
import { useForm } from '@tanstack/vue-form'
import { useMutation } from '@tanstack/vue-query'
import { useSearch } from '@tanstack/vue-router'
import { usePageMeta } from '@/lib/head'
import { MESSAGE_MAX, contactEndpoint, rules, sendInquiry, type Inquiry } from '@/lib/contact'
import { site } from '../../site.config'

const description = 'Questions about a project, work inquiries, or anything else — send a message.'
usePageMeta('Contact', description)

const search = useSearch({ from: '/contact' })
const topics: string[] = [...site.contact.topics]
const connected = Boolean(contactEndpoint)
const linkedIn = site.socials.find((social) => social.label === 'LinkedIn')

const mutation = useMutation({ mutationFn: (inquiry: Inquiry) => sendInquiry(inquiry) })
const formEl = ref<HTMLFormElement>()
const sentTo = ref('')

const defaultValues: Inquiry = {
  name: '',
  email: '',
  // /contact?about=sqlforge preselects the project topic and starts the message.
  topic: search.value.about ? topics[1] : topics[0],
  message: search.value.about ? `About ${search.value.about}: ` : '',
  website: '',
}

const form = useForm({
  defaultValues,
  onSubmit: async ({ value }) => {
    try {
      await mutation.mutateAsync(value)
      sentTo.value = value.email.trim()
    } catch {
      // Shown through `mutation.error`; the fields keep what was typed.
    }
  },
  onSubmitInvalid: () => {
    void nextTick(() => formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
  },
})

// Rules run on every change (and all of them on submit), but a field's error is
// only shown once the field has been left or a submit was attempted — so nobody
// is told off mid-keystroke, and a shown error clears as soon as it is fixed.
const validators = (rule: (value: string) => string | undefined) => ({
  onChange: ({ value }: { value: string }) => rule(value),
})
const attempts = form.useSelector((state) => state.submissionAttempts)
const shownError = (meta: { isBlurred: boolean; errors: unknown[] }) =>
  meta.isBlurred || attempts.value > 0 ? (meta.errors[0] as string | undefined) : undefined

function startOver() {
  mutation.reset()
  form.reset()
  sentTo.value = ''
}
</script>

<template>
  <UContainer class="py-12 sm:py-16">
    <div class="mx-auto max-w-2xl">
      <header class="mb-8">
        <h1 class="text-3xl sm:text-4xl font-semibold tracking-tight text-highlighted">Contact</h1>
        <p class="mt-4 text-lg text-muted">{{ description }}</p>
      </header>

      <div
        v-if="mutation.isSuccess.value"
        class="rounded-lg border border-default p-6 sm:p-8"
        role="status"
        data-testid="contact-success"
      >
        <UIcon name="i-lucide-circle-check" class="size-8 text-success" />
        <h2 class="mt-3 text-xl font-semibold text-highlighted">Message sent</h2>
        <p class="mt-2 text-muted">
          Thanks for writing. I'll reply to <span class="font-medium text-highlighted">{{ sentTo }}</span
          >.
        </p>
        <UButton class="mt-6" color="neutral" variant="subtle" @click="startOver">Send another message</UButton>
      </div>

      <form
        v-else
        ref="formEl"
        novalidate
        class="space-y-6"
        @submit.prevent.stop="form.handleSubmit()"
      >
        <UAlert
          v-if="!connected"
          color="warning"
          variant="subtle"
          icon="i-lucide-plug-zap"
          title="This form isn't connected yet"
          data-testid="contact-disconnected"
        >
          <template #description>
            Messages can't be sent from here for now.
            <template v-if="linkedIn">
              Reach me on
              <a :href="linkedIn.to" target="_blank" rel="noopener noreferrer" class="font-medium underline">LinkedIn</a>
              instead.
            </template>
          </template>
        </UAlert>

        <UAlert
          v-if="mutation.isError.value"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          title="Your message wasn't sent"
          :description="mutation.error.value?.message"
          role="alert"
          data-testid="contact-error"
        />

        <div class="grid gap-6 sm:grid-cols-2">
          <form.Field name="name" :validators="validators(rules.name)">
            <template #default="{ field, state }">
              <UFormField label="Name" required :error="shownError(state.meta)">
                <UInput
                  :model-value="state.value"
                  name="name"
                  autocomplete="name"
                  size="lg"
                  class="w-full"
                  @update:model-value="field.handleChange(String($event))"
                  @blur="field.handleBlur()"
                />
              </UFormField>
            </template>
          </form.Field>

          <form.Field name="email" :validators="validators(rules.email)">
            <template #default="{ field, state }">
              <UFormField label="Email" required :error="shownError(state.meta)">
                <UInput
                  :model-value="state.value"
                  name="email"
                  type="email"
                  inputmode="email"
                  autocomplete="email"
                  size="lg"
                  class="w-full"
                  @update:model-value="field.handleChange(String($event))"
                  @blur="field.handleBlur()"
                />
              </UFormField>
            </template>
          </form.Field>
        </div>

        <form.Field name="topic">
          <template #default="{ field, state }">
            <UFormField label="What is this about?">
              <USelect
                :model-value="state.value"
                :items="topics"
                name="topic"
                size="lg"
                class="w-full"
                @update:model-value="field.handleChange(String($event))"
              />
            </UFormField>
          </template>
        </form.Field>

        <form.Field name="message" :validators="validators(rules.message)">
          <template #default="{ field, state }">
            <UFormField label="Message" required :error="shownError(state.meta)">
              <UTextarea
                :model-value="state.value"
                name="message"
                :rows="7"
                autoresize
                :maxrows="16"
                size="lg"
                class="w-full"
                @update:model-value="field.handleChange(String($event))"
                @blur="field.handleBlur()"
              />
              <template #hint>
                <span :class="state.value.length > MESSAGE_MAX ? 'text-error' : 'text-dimmed'" class="tabular-nums">
                  {{ state.value.length.toLocaleString('en-US') }} / {{ MESSAGE_MAX.toLocaleString('en-US') }}
                </span>
              </template>
            </UFormField>
          </template>
        </form.Field>

        <!-- Honeypot: off-screen and skipped by keyboard and screen readers. -->
        <form.Field name="website">
          <template #default="{ field, state }">
            <div class="absolute -left-[9999px]" aria-hidden="true">
              <label>
                Leave this field empty
                <input
                  :value="state.value"
                  type="text"
                  name="website"
                  tabindex="-1"
                  autocomplete="off"
                  @input="field.handleChange(($event.target as HTMLInputElement).value)"
                />
              </label>
            </div>
          </template>
        </form.Field>

        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <UButton
            type="submit"
            size="lg"
            icon="i-lucide-send"
            :loading="mutation.isPending.value"
            :disabled="!connected || mutation.isPending.value"
          >
            {{ mutation.isPending.value ? 'Sending…' : 'Send message' }}
          </UButton>
          <p class="text-sm text-muted">Your email address is used only to reply to you.</p>
        </div>
      </form>
    </div>
  </UContainer>
</template>
