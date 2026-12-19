import ts from 'typescript';
import { readSource } from '../source-files.mjs';

export function engineBarrel() {
  const file = 'src/engine/index.ts';
  const source = ts.createSourceFile(file, readSource(file), ts.ScriptTarget.Latest);
  const modules = new Map<string, string>();
  const names = new Set<string>();
  for (const node of source.statements) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const bindings = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : node.exportClause;
      if (!bindings || !(ts.isNamedImports(bindings) || ts.isNamedExports(bindings))) continue;
      const spec = node.moduleSpecifier;
      for (const item of bindings.elements) {
        if (ts.isExportDeclaration(node)) names.add(item.name.text);
        if (spec && ts.isStringLiteral(spec) && spec.text.startsWith('./')) modules.set(item.name.text, spec.text.slice(2));
      }
    } else if (ts.canHaveModifiers(node) && ts.getModifiers(node)?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) {
      if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node)) && node.name) names.add(node.name.text);
      if (ts.isVariableStatement(node)) {
        for (const decl of node.declarationList.declarations) if (ts.isIdentifier(decl.name)) names.add(decl.name.text);
      }
    }
  }
  return { modules, names };
}
