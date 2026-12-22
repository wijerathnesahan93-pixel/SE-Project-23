import { z } from 'zod';

export const loginBodySchema = z.object({
  email: z
    .string('Email address is required.')
    .trim()
    .email('Please provide a valid email address.'),
  password: z
    .string('Password is required.')
    .min(1, 'Password is required.'),
});

export const forgotPasswordBodySchema = z.object({
  email: z
    .string('Email address is required.')
    .trim()
    .email('Please provide a valid email address.'),
});

export const resetPasswordBodySchema = z.object({
  email: z
    .string('Email address is required.')
    .trim()
    .email('Please provide a valid email address.'),
  code: z
    .string('6-digit verification code is required.')
    .trim()
    .regex(/^\d{6}$/, 'Verification code must be a 6-digit number.'),
  newPassword: z
    .string('New password is required.')
    .min(8, 'New password must be at least 8 characters long.'),
});
