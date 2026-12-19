import { typography } from '../core/typography'
import { catalogue, projectFont, fontFact } from '../core/project-font'
import { authoredBorder, authoredShadow } from '../core/authored-style'
import {
  ID_PATTERN, propsSchemas, resolveElement, validateProject,
  type ElementId, type PageId, type ProjectState,
} from '../core'

type Output = { ok: true; source: string } | { ok: false; error: string }
const tokens = { ink: '#1A1D23', paper: '#F4F4F2', gap: 16, padding: 24, radius: 8 }
const levels = new Map([[1, 40], [2, 30], [3, 24], [4, 20], [5, 17], [6, 15]])
const literal = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
// Only the renderer supplies tag names. All project values are serialized
// as data for React, never concatenated into markup or executable code.
function element(tag: string, props: object, ...children: string[]): string {
  return 'createElement(' + [literal(tag), literal(props), ...children].join(', ') + ')'
}
const size = (v: unknown) => (v as { value?: number } | undefined)?.value

class Diagnostic extends Error {}

/** DEF-012 v1. Only validated committed nodes can contribute output. */
export function exportReact(state: ProjectState): Output {
  return renderReact(state,new Map())
}

export function renderReact(state:ProjectState, images:ReadonlyMap<string,string>):Output {
  try {
    const pages = [...state.pages.values()].filter(p => p.sectionIds.length &&
      (state.pageSpecs.get(p.id)?.status ?? 'approved') === 'approved')
    if (!pages.length) throw new Diagnostic('Approve a page with content before exporting.')
    const family = projectFont(state)
    if (state.facts.has(fontFact) && !family) throw new Diagnostic('Choose an available project font before exporting.')
    const fonts = new Set<string>()
    if (family) fonts.add(family.name)
    const fontFamily = family?.name
    const included = new Set(pages.map(page => page.id))
    const seen = new Set<ElementId>()
    const entries: Array<{ id: string; page: string; kind: string; children: string[]; rules: Record<string, string> }> = []
    const render = (id: ElementId, page: PageId, parent: ElementId | null, depth: number): string => {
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
      const attr = { 'data-quil-id': id }
      const background = p.bgColor
      const font = p.fontSize as { value: number; unit: string } | undefined
      const fontSize = font && font.value + font.unit
      const children = () => node.childIds.map(child => render(child, page, id, depth + 1))
      if (node.childIds.length && !['section', 'card'].includes(node.kind)) throw new Diagnostic('Unexpected children on ' + id)
      switch (node.kind) {
        case 'section':
        case 'card': {
          const tag = node.kind === 'card' ? 'article' : 'section'
          const columns = p.layout === 'grid-2' ? 2 : p.layout === 'grid-3' ? 3 : 0
          const centered = p.layout === 'centered'
          const box = { ...authoredBorder(p), display: columns ? 'grid' : 'flex', background,
            gridTemplateColumns: columns ? 'repeat(' + columns + ', 1fr)' : undefined,
            flexDirection: columns ? undefined : p.layout === 'split' ? 'row' : 'column',
            textAlign: centered ? 'center' : undefined, alignItems: centered ? 'center' : undefined,
            gap: size(p.gap) ?? (tag === 'article' ? 8 : tokens.gap),
            padding: size(p.padding) ?? (tag === 'article' ? 16 : tokens.padding),
            borderRadius: p.radius ?? (tag === 'article' ? tokens.radius : undefined),
            ...authoredShadow(p.shadow) }
          return element(tag, { ...attr, style: box }, ...children())
        }
        case 'heading':
        case 'text': {
          const tag = node.kind === 'heading' ? 'h' + String(p.level) : 'p'
          const {runs}=typography(state,id)
          const words=runs.map(run=>{
            const value=run.values
            if(typeof value.fontFamily==='string')fonts.add(value.fontFamily)
            const size=value.fontSize as typeof font
            const style={fontFamily:value.fontFamily,fontWeight:value.fontWeight,
              fontSize:size?size.value+size.unit:undefined,lineHeight:value.lineHeight,textAlign:value.align}
            return element('span',{style},literal(String(p.text).slice(run.start,run.end)))
          })
          return element(tag, { ...attr, style: { fontFamily:p.fontFamily??fontFamily, margin: 0, color: p.color, textAlign: p.align,
            fontSize: fontSize ?? levels.get(Number(p.level)) ?? 15, fontWeight: p.fontWeight,
            lineHeight: p.lineHeight } }, ...words)
        }
        case 'button':
          return element('button', { ...attr, type: 'button', style: { fontFamily, background, color: p.textColor,
            borderRadius: p.radius ?? 6, fontWeight: p.fontWeight ?? 500, padding: '8px 16px', ...(authoredBorder(p) ?? { border: 0 }) } },
            literal(p.label))
        case 'navigation': {
          const links = (p.items as Array<{ pageId: PageId; label: string }>).map(item => {
            if (!included.has(item.pageId)) throw new Diagnostic('Approve the page linked by ' + id)
            return element('a', { href: '#' + item.pageId }, literal(item.label))
          })
          return element('nav', { ...attr, style: { background } },
            ...links.flatMap((link, index) => index ? [literal(' '), link] : [link]))
        }
        case 'form': {
          const fields = (p.fields as Array<{ label: string; type: string }>).map(field =>
            element('label', {}, literal(field.label), element('input', { type: field.type })))
          return element('fieldset', { ...attr, disabled: true, style: { background } }, ...fields,
            element('button', { type: 'button' }, literal(p.submitLabel)))
        }
        case 'image': {
          const path=images.get(String(p.assetId))
          const asset=state.assets.get(p.assetId as never)
          if(!path || !asset || path!=='assets/'+asset.digest+'.png' || !/^assets\/[a-f0-9]{64}\.png$/.test(path))
            throw new Diagnostic('Image bytes unavailable for ' + id + '. Reconnect or replace this image before exporting.')
          const properties={...attr,alt:p.alt,width:p.width??asset.width,height:p.height??asset.height,style:{objectFit:p.fit}}
          return "createElement('img', { ..."+literal(properties)+", src: new URL("+literal('./'+path)+", import.meta.url).href })"
        }
      }
    }
    const body = pages.map(page => {
      if (!ID_PATTERN.test(page.id) || state.pages.get(page.id) !== page) throw new Diagnostic('Invalid page ID.')
      return element('article', { id: page.id, 'aria-label': page.name },
        ...page.sectionIds.map(id => render(id, page.id, null, 0)))
    })
    const violation = validateProject(state).values().next()
    if (!violation.done) {
      throw new Diagnostic('Repair the design before export (' + violation.value.rule + ').')
    }
    const manifest = { version: 1, tokens, pages: pages.map(p => ({ id: p.id, sections: p.sectionIds })), nodes: entries }
    const root = element('main', { style: { fontFamily, color: tokens.ink, background: tokens.paper } }, ...body)
    const source = [
      '// Quil React export v1',
      ...catalogue.filter(f=>fonts.has(f.name)).flatMap(f=>f.weights.map(weight => "import '@fontsource/" + f.package + "/" + weight + ".css'")),
      "import { createElement } from 'react'",
      'export const manifest = ' + literal(manifest),
      'export default function Quil() {',
      '  return ' + root,
      '}',
      '',
    ].join('\n')
    if (source.length > 2_000_000) throw new Diagnostic('Design too large. Export a smaller project.')
    return { ok: true, source }
  } catch (error) {
    return { ok: false, error: error instanceof Diagnostic ? error.message : 'Check the project structure before exporting.' }
  }
}
