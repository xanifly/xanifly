export const USAGE_TYPES = [
  "db_read",
  "db_write",
  "ai_input_token",
  "ai_output_token",
  "ai_voice_second",
] as const;

export type UsageType = (typeof USAGE_TYPES)[number];
