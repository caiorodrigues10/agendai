import { readdirSync, readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const rules = [
  [/^src\/infra\//, /^src\/(components|contexts|features|hooks|pages|layouts)\//],
  [/^src\/components\//, /^src\/(features|pages)\//],
  [/^src\/components\/(ui|patterns)\//, /^src\/infra\//],
  [/^src\/features\//, /^src\/pages\//],
];

function targetOf(file, name) {
  if (name.startsWith('@/')) return posix.join('src', name.slice(2));
  if (name.startsWith('.')) return posix.join(posix.dirname(file), name);
  return name;
}

export function checkFile(file, source) {
  const targets = rules.filter(([from]) => from.test(file)).map(([, to]) => to);
  if (!targets.length || /\.(test|spec|stories|d)\.tsx?$/.test(file)) return [];

  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  const violations = [];
  function visit(node) {
    let specifier;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      specifier = node.moduleSpecifier;
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      specifier = node.arguments[0];
    }
    if (specifier && ts.isStringLiteralLike(specifier)) {
      const target = targetOf(file, specifier.text);
      if (targets.some(pattern => pattern.test(target))) {
        const { line } = tree.getLineAndCharacterOfPosition(specifier.getStart(tree));
        violations.push(`${file}:${line + 1} → ${target}`);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  return violations;
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = readdirSync('src', { recursive: true })
    .filter(name => /\.tsx?$/.test(name))
    .map(name => 'src/' + name.replaceAll('\\', '/'))
    .sort();
  const violations = files.flatMap(file => checkFile(file, readFileSync(file, 'utf8')));
  if (violations.length) {
    console.error('Dependências entre camadas a corrigir\n' + violations.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Dependências entre camadas verificadas.');
  }
}
