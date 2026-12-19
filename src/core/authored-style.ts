// Shared page presentation for the canvas and static export. Only validated
// project props enter here. These values never style the editor itself.
export function authoredBorder(props: Record<string, unknown>) {
  if (props.borderWidth === undefined && props.borderColor === undefined) return undefined
  return {
    borderStyle: 'solid' as const,
    borderWidth: typeof props.borderWidth === 'number' ? props.borderWidth : 1,
    borderColor: typeof props.borderColor === 'string' ? props.borderColor : 'currentColor',
  }
}

export function authoredShadow(value: unknown) {
  switch (value) {
    case 'shadow-1': return { boxShadow: '0 1px 3px #0002' }
    case 'shadow-2': return { boxShadow: '0 4px 10px #0002' }
    case 'shadow-3': return { boxShadow: '0 8px 24px #0003' }
    default: return undefined
  }
}
