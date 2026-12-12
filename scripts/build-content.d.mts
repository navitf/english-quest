/** Throws `<file>: <field> <message>` when a level file is invalid. */
export function validateLevel(file: string, level: unknown): void;
/** Throws when a template uses `{X.prep}` and a word fitting slot X has no `prep`. */
export function validatePreps(levels: unknown[]): void;
