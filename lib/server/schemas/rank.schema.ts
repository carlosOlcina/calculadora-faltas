import 'server-only';
import { z } from 'zod';
import {
  requiredTextSchema,
  updateObjectSchema,
  uuidSchema,
} from './common.schema';

const id = uuidSchema('El id del rango');
const userId = uuidSchema('El id del usuario');
const name = requiredTextSchema('El nombre del rango');
const minAbsencePercentage = z
  .number({
    error: 'El porcentaje de ausencia debe ser un numero valido.',
  })
  .finite({
    error: 'El porcentaje de ausencia debe ser un numero valido.',
  })
  .min(0, {
    error: 'El porcentaje de ausencia debe ser mayor o igual a 0.',
  })
  .max(100, {
    error: 'El porcentaje de ausencia no puede superar el 100 %.',
  })
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9, {
    error:
      'El porcentaje de ausencia solo puede tener como maximo dos decimales.',
  });

export const rankSchemas = {
  id,
  userId,
  name,
  minAbsencePercentage,
  create: z.object({
    name,
    minAbsencePercentage,
  }),
  update: updateObjectSchema({
    name: name.optional(),
    minAbsencePercentage: minAbsencePercentage.optional(),
  }),
} as const;
