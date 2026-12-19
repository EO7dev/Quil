// Count encoded bytes including JSON escapes. Never truncate a rule or split a character.
const encoder = new TextEncoder()
export function fitsPrompt(value: unknown, limit = 32768) {
  return encoder.encode(JSON.stringify(value)).length <= limit
}

export function checkPrompt(system: string, user: string) {
  if (!fitsPrompt({ system, user }, 49152)) {
    throw Object.assign(new Error('Required context exceeds the model input budget.'), {
      code: 'CONTEXT_LIMIT',
    })
  }
}
