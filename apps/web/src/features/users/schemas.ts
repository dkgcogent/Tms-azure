import { z } from 'zod';

export const userDetailsSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name'),
  email: z.string().trim().email('Enter a valid email'),
  username: z
    .string()
    .trim()
    .regex(/^$|^[A-Za-z0-9._@/-]{3,100}$/, '3+ characters: letters, numbers and . _ @ / -')
    .optional(),
  mobile: z.string().trim().regex(/^$|^[0-9+\- ]{7,20}$/, 'Enter a valid mobile number').optional(),
});
export type UserDetails = z.infer<typeof userDetailsSchema>;
