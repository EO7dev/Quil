// Only display locally authored copy. Provider messages can contain prompts,
// credentials or entire response bodies.
export function providerMessage(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
  switch (code) {
    case 'CONFIG': return 'Check the model and endpoint in Settings, then retry.'
    case 'AUTH': return 'The provider rejected the API key. Update it in Settings and retry.'
    case 'NOT_FOUND': return 'Model or endpoint unavailable. Check Settings and retry.'
    case 'RATE_LIMITED': return 'Provider rate limit reached. Wait a moment and retry.'
    case 'PROVIDER': return 'The model service is unavailable. Retry in a moment.'
    case 'NETWORK': return 'Could not reach the provider. Check your connection and retry.'
    case 'TIMEOUT': return 'The provider timed out. Retry with a shorter instruction.'
    case 'CANCELLED': return 'Generation cancelled. Retry when ready.'
    case 'INVALID_RESPONSE': return 'The model returned an invalid response. Adjust the instruction and retry.'
    case 'TOO_LARGE': return 'The model response was too large. Request fewer changes and retry.'
    default: return 'Generation failed. Check your provider in Settings and retry.'
  }
}
