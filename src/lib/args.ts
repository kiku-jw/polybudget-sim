export function getFlag(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  if (index === -1) {
    return undefined;
  }
  return args[index + 1];
}

export function getStringFlag(
  args: string[],
  flag: string,
  fallback?: string,
): string | undefined {
  return getFlag(args, flag) ?? fallback;
}

export function getNumberFlag(
  args: string[],
  flag: string,
  fallback: number,
): number {
  const value = getFlag(args, flag);
  if (!value) {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`${flag} must be a number`);
  }
  return parsed;
}

export function hasFlag(args: string[], flag: string): boolean {
  return args.includes(flag);
}

export function getPositionalArgs(args: string[]): string[] {
  const positional: string[] = [];

  for (let index = 0; index < args.length; index += 1) {
    const current = args[index];
    if (current.startsWith("--")) {
      index += 1;
      continue;
    }
    positional.push(current);
  }

  return positional;
}
