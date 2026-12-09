import { z } from 'zod';

/**
 * One schema, two runtimes: React Hook Form validates with it in the browser,
 * the API route validates again on the server.
 *
 * Kept free of transforms so `z.infer` stays the exact form value type, and
 * every message is a key the interface translates — no copy in the schema.
 */
export const contactSchema = z.object({
  name: z.string().min(2, 'name-short').max(80, 'name-long'),
  email: z.string().min(1, 'email-required').email('email-invalid').max(160, 'email-long'),
  subject: z.string().max(120, 'subject-long').optional(),
  message: z.string().min(20, 'message-short').max(4000, 'message-long'),
  locale: z.enum(['fa', 'en']).default('fa'),
  /** Honeypot: hidden from humans, irresistible to bots. */
  company: z.string().max(200).optional(),
});

export type ContactInput = z.infer<typeof contactSchema>;

export interface ContactResponse {
  readonly ok: boolean;
  readonly message: string;
  readonly fieldErrors?: Record<string, string[] | undefined>;
}
