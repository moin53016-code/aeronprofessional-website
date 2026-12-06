import 'server-only';

import { z } from 'zod';

export const accountEmailSchema = z
  .string()
  .trim()
  .max(254)
  .email()
  .transform((value) =>
    value.toLowerCase()
  );

export const currentPasswordSchema = z
  .string()
  .min(1)
  .max(72)
  .refine(
    (value) =>
      Buffer.byteLength(value, 'utf8') <= 72,

    'Invalid password length.'
  );

export const newPasswordSchema =
  currentPasswordSchema.refine(
    (value) => value.length >= 15,

    'Password must contain at least 15 characters.'
  );

const nameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100);

const employeeRoleSchema = z.enum([
  'ADMIN',
  'EDITOR',
]);

const idSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

// CREATE EMPLOYEE

const createSchema = z.object({
  action: z.literal('create'),

  currentPassword: currentPasswordSchema,

  name: nameSchema,

  email: accountEmailSchema,

  role: employeeRoleSchema,

  password: newPasswordSchema,

}).strict();

// UPDATE EMPLOYEE

const updateSchema = z.object({
  action: z.literal('update'),

  currentPassword: currentPasswordSchema,

  id: idSchema,

  name: nameSchema,

  email: accountEmailSchema,

  role: employeeRoleSchema,

  isActive: z.boolean(),

  password: newPasswordSchema.optional(),

}).strict();

// REMOVE EMPLOYEE

const removeSchema = z.object({
  action: z.literal('remove'),

  currentPassword: currentPasswordSchema,

  id: idSchema,

}).strict();

// UPDATE OWNER PROFILE

const profileSchema = z.object({
  action: z.literal('profile'),

  currentPassword: currentPasswordSchema,

  name: nameSchema,

  email: accountEmailSchema,

}).strict();

// CHANGE OWN PASSWORD

const passwordSchema = z.object({
  action: z.literal('password'),

  currentPassword: currentPasswordSchema,

  password: newPasswordSchema,

}).strict();

export const accountActionSchema =
  z.discriminatedUnion('action', [
    createSchema,
    updateSchema,
    removeSchema,
    profileSchema,
    passwordSchema,
  ]);