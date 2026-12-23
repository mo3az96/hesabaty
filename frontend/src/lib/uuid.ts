/** A version 4 UUID, made here so that sending the same entry twice saves it once. */
export function newUuid(): string {
  return crypto.randomUUID();
}
