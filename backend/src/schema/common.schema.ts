import { z } from "zod";

export const objectIdSchema = z
  .string("Invalid ID format")
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");
