import type { CommandError } from './commands'

export class DomainError extends Error {
  constructor(public readonly error: CommandError) {
    super(error.message)
    this.name = 'DomainError'
  }
}

export function fail(code: CommandError['code'], rule: string, target: string, message: string): never {
  throw new DomainError({ code, rule, target, message })
}

export function pushBounded<T>(arr: T[], item: T, max: number): void {
  arr.push(item)
  if (arr.length > max) {
    arr.shift()
  }
}
