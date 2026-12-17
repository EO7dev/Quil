import {
  ID_PATTERN, propsSchemas, resolveElement, validateProject,
  type ElementId, type PageId, type ProjectState,
} from '../core'

type Output = { ok: true; source: string } | { ok: false; error: string }
const tokens = { ink: '#1A1D23', paper: '#F4F4F2', gap: 16, padding: 24, radius: 8 }
const levels = [0, 40, 30, 24, 20, 17, 15]
const literal = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
const text = (v: unknown) => '{' + literal(v) + '}'
const size = (v: unknown) => (v as { value?: number } | undefined)?.value
const style = (v: object) => ' style=' + text(v)

class Diagnostic extends Error {}

/** DEF-012 v1. Only validated committed nodes can contribute output. */
export function exportReact(state: ProjectState): Output {
  try {
    const pages = [...state.pages.values()].filter(p => p.sectionIds.length &&
      (state.pageSpecs.get(p.id)?.status ?? 'approved') === 'approved')
    if (!pages.length) throw new Diagnostic('Approve a page with content before exporting.')
    const included = new Set(pages.map(page => page.id))
    const seen = new Set<ElementId>()
    const entries: Array<{ id: string; page: string; kind: string; children: string[]; rules: Record<string, string> }> = []
    function render(id: ElementId, page: PageId, parent: ElementId | null, depth: number): string {
      const node = state.nodes.get(id)
      if (!ID_PATTERN.test(id) || !node || node.id !== id || node.pageId !== page || node.parentId !== parent ||
          seen.has(id) || depth > 32 || seen.size >= 5000 || !Object.prototype.hasOwnProperty.call(propsSchemas, node.kind)) {
        throw new Diagnostic('Invalid, repeated or unsupported node. Check the page hierarchy.')
      }
      seen.add(id)
      const result = resolveElement(state, id)
      if (!result.ok) throw new Diagnostic('Cannot resolve ' + id)
      const parsed = propsSchemas[node.kind].safeParse(result.result.props)
      if (!parsed.success) throw new Diagnostic('Fix unsupported properties on ' + id)
      const p = parsed.data as Record<string, unknown>
      entries.push({ id, page, kind: node.kind, children: node.childIds,
        rules: Object.fromEntries([...result.result.provenance].sort(([a], [b]) => a < b ? -1 : a === b ? 0 : 1)) })
      const attr = ' data-quil-id=' + text(id)
      const background = p.bgColor
      const font = p.fontSize as { value: number; unit: string } | undefined
      const fontSize = font && font.value + font.unit
      const children = () => node.childIds.map(child => render(child, page, id, depth + 1)).join('\n')
      if (node.childIds.length && !['section', 'card'].includes(node.kind)) throw new Diagnostic('Unexpected children on ' + id)
      switch (node.kind) {
        case 'section':
        case 'card': {
          const tag = node.kind === 'card' ? 'article' : 'section'
          const columns = p.layout === 'grid-2' ? 2 : p.layout === 'grid-3' ? 3 : 0
          const centered = p.layout === 'centered'
          const box = { display: columns ? 'grid' : 'flex', background,
            gridTemplateColumns: columns ? 'repeat(' + columns + ', 1fr)' : undefined,
            flexDirection: columns ? undefined : p.layout === 'split' ? 'row' : 'column',
            textAlign: centered ? 'center' : undefined, alignItems: centered ? 'center' : undefined,
            gap: size(p.gap) ?? (tag === 'article' ? 8 : tokens.gap),
            padding: size(p.padding) ?? (tag === 'article' ? 16 : tokens.padding),
            borderRadius: p.radius ?? (tag === 'article' ? tokens.radius : undefined),
            boxShadow: p.shadow && ['0 1px 3px #0002', '0 4px 10px #0002', '0 8px 24px #0003'][Number(String(p.shadow).slice(-1)) - 1] }
          return '<' + tag + attr + style(box) + '>\n' + children() + '\n</' + tag + '>'
        }
        case 'heading':
        case 'text': {
          const tag = node.kind === 'heading' ? 'h' + p.level : 'p'
          return '<' + tag + attr + style({ margin: 0, color: p.color, textAlign: p.align,
            fontSize: fontSize ?? levels[Number(p.level)] ?? 15, fontWeight: p.fontWeight,
            lineHeight: p.lineHeight }) + '>' + text(p.text) + '</' + tag + '>'
        }
        case 'button':
          return '<button type="button"' + attr + style({ background, color: p.textColor,
            borderRadius: p.radius ?? 6, fontWeight: p.fontWeight ?? 500, padding: '8px 16px', border: 0 }) +
            '>' + text(p.label) + '</button>'
        case 'navigation':
          return '<nav' + attr + style({ background }) +
            '>' + (p.items as Array<{ pageId: PageId; label: string }>).map(item => {
              if (!included.has(item.pageId)) throw new Diagnostic('Approve the page linked by ' + id)
              return '<a href=' + text('#' + item.pageId) + '>' + text(item.label) + '</a>'
            }).join(' ') + '</nav>'
        case 'form':
          return '<fieldset disabled' + attr + style({ background }) + '>' +
            (p.fields as Array<{ label: string; type: string }>).map(field =>
              '<label>' + text(field.label) + '<input type=' + text(field.type) + ' /></label>').join('\n') +
            '<button type="button">' + text(p.submitLabel) + '</button></fieldset>'
        case 'image':
          throw new Diagnostic('Image bytes unavailable for ' + id + '. Remove or replace this image before exporting.')
      }
    }
    const body = pages.map(page => {
      if (!ID_PATTERN.test(page.id) || state.pages.get(page.id) !== page) throw new Diagnostic('Invalid page ID.')
      return '<article id=' + text(page.id) + ' aria-label=' + text(page.name) + '>\n' +
        page.sectionIds.map(id => render(id, page.id, null, 0)).join('\n') + '\n</article>'
    }).join('\n')
    const violation = validateProject(state)[0]
    if (violation) throw new Diagnostic('Repair the design before export (' + violation.rule + ').')
    const manifest = { version: 1, tokens, pages: pages.map(p => ({ id: p.id, sections: p.sectionIds })), nodes: entries }
    const source = '// Quil React export v1. Use the React automatic JSX runtime.\nexport const manifest = ' +
      literal(manifest) + '\nexport default function Quil() {\n  return <main' +
      style({ color: tokens.ink, background: tokens.paper }) + '>\n' + body + '\n</main>\n}\n'
    if (source.length > 2_000_000) throw new Diagnostic('Design too large. Export a smaller project.')
    return { ok: true, source }
  } catch (error) {
    return { ok: false, error: error instanceof Diagnostic ? error.message : 'Check the project structure before exporting.' }
  }
}
