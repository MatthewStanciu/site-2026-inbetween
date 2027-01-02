// Parse copy, then patch source ranges: never serialize Markdown or its frontmatter.
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parse } from '@astrojs/compiler-rs';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { smartquotes } from 'smartypants';
import ts from 'typescript';
import { unified } from 'unified';

const mdxParser = unified().use(remarkParse).use(remarkMdx).use(remarkFrontmatter).use(remarkGfm);
const extensions = new Set(['.astro', '.html', '.htm', '.mdx', '.jsx', '.tsx']);
const skippedTags = new Set(['script', 'style', 'pre', 'code', 'kbd', 'samp', 'textarea', 'math']);
const blockTags = new Set([
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'li',
  'dt',
  'dd',
  'figcaption',
  'blockquote',
  'div',
  'section',
  'article',
  'main',
  'header',
  'footer',
  'nav',
  'aside',
  'th',
  'td',
]);
const entities = {
  quot: '"',
  apos: "'",
  nbsp: ' ',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
};

// Adapt TypeScript's JSX nodes to the same text-only traversal used for Astro
// and the ESTree markup nested inside MDX expressions.
function jsxRoots(source, filename) {
  const file = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  if (file.parseDiagnostics.length) throw new Error('Cannot format invalid JSX/TSX');
  function roots(node) {
    if (!node) return [];
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const opening = ts.isJsxElement(node) ? node.openingElement : node;
      return [
        {
          type: 'JSXElement',
          openingElement: { name: { name: opening.tagName.getText(file) } },
          children: ts.isJsxElement(node) ? node.children.flatMap(roots) : [],
        },
      ];
    }
    if (ts.isJsxFragment(node))
      return [{ type: 'JSXFragment', children: node.children.flatMap(roots) }];
    if (ts.isJsxText(node)) return [{ type: 'JSXText', start: node.pos, end: node.end }];
    if (ts.isJsxExpression(node)) {
      const expression = node.expression;
      return [
        {
          type: 'JSXExpressionContainer',
          expression:
            expression && ts.isStringLiteral(expression)
              ? { type: 'Literal', value: expression.text }
              : { type: 'Expression', children: roots(expression) },
        },
      ];
    }
    const children = [];
    ts.forEachChild(node, (child) => {
      children.push(...roots(child));
    });
    return children;
  }
  return roots(file);
}

function copyGroups(source, filename) {
  const groups = [];
  let group;
  const newGroup = () => {
    group = [];
    groups.push(group);
  };
  const text = (value) => group.push({ text: value });
  const literal = (start, end, markdown = false) => {
    group.push({ text: source.slice(start, end), start, markdown });
  };
  function block(visit) {
    newGroup();
    visit();
    newGroup();
  }
  function expressionMarkup(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'JSXElement' || node.type === 'JSXFragment') {
      const outer = group;
      newGroup();
      markup(node);
      group = outer;
      return;
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(expressionMarkup);
      else if (value && typeof value === 'object') expressionMarkup(value);
    }
  }
  function expression(node) {
    text(
      node?.type === 'Literal' && typeof node.value === 'string' && !node.value.trim()
        ? node.value
        : 'x',
    );
    expressionMarkup(node);
  }
  function element(tag, children, visit, isBlock = false) {
    if (skippedTags.has(tag)) {
      text('x');
      return;
    }
    if (tag === 'br') text('\n');
    if (isBlock || blockTags.has(tag)) block(() => children.forEach(visit));
    else children.forEach(visit);
  }
  function markup(node) {
    if (node.type === 'JSXElement') {
      element(node.openingElement.name.name, node.children, markup);
    } else if (node.type === 'JSXFragment') {
      node.children.forEach(markup);
    } else if (node.type === 'JSXText') {
      literal(node.start, node.end);
    } else if (node.type === 'JSXExpressionContainer') {
      expression(node.expression);
    }
  }
  function markdown(node) {
    if (node.type === 'text') {
      literal(node.position.start.offset, node.position.end.offset, true);
    } else if (node.type === 'mdxJsxTextElement' || node.type === 'mdxJsxFlowElement') {
      element(node.name, node.children, markdown, node.type === 'mdxJsxFlowElement');
    } else if (node.type === 'mdxTextExpression' || node.type === 'mdxFlowExpression') {
      const body = node.data?.estree?.body;
      expression(
        body?.length === 1 && body[0].type === 'ExpressionStatement'
          ? body[0].expression
          : node.data?.estree,
      );
    } else if (node.type === 'paragraph' || node.type === 'heading' || node.type === 'tableCell') {
      block(() => node.children.forEach(markdown));
    } else if (['yaml', 'toml', 'mdxjsEsm', 'definition'].includes(node.type)) {
      // Metadata, imports/exports, URLs, and link titles are syntax, not copy.
    } else if (node.type === 'link' && source[node.position.start.offset] !== '[') {
      // Autolinks display their destination verbatim; keep those URLs intact.
      text('x');
    } else if (node.type === 'break') {
      text('\n');
    } else if (node.children) {
      node.children.forEach(markdown);
    } else {
      // Code and images occupy reading space but their contents are untouched.
      text('x');
    }
  }
  newGroup();
  const extension = extname(filename);
  if (extension === '.mdx') markdown(mdxParser.parse(source));
  else if (extension === '.tsx' || extension === '.jsx') jsxRoots(source, filename).forEach(markup);
  else {
    const { ast, diagnostics } = parse(source);
    if (diagnostics.some(({ severity }) => severity === 'error')) {
      throw new Error('Cannot format invalid Astro/HTML markup');
    }
    ast.body.forEach(markup);
  }
  return groups;
}

export function findCopyQuoteEdits(source, filename = 'copy.astro') {
  const edits = [];
  for (const group of copyGroups(source, filename)) {
    let context = '';
    const quotes = [];
    for (const token of group) {
      let previous = 0;
      // Decode entities and Markdown escapes only in reading context. Keep the
      // original offsets so even &#39; and \" can be patched without reprinting.
      const pattern = token.markdown
        ? /\\[!-/:-@[-`{-~]|&(?:#(?:x[\da-f]+|\d+)|[a-z][\da-z]*);|['"]/gi
        : /&(?:#(?:x[\da-f]+|\d+)|[a-z][\da-z]*);|['"]/gi;
      for (const match of token.text.matchAll(pattern)) {
        context += token.text.slice(previous, match.index);
        const raw = match[0];
        let character = raw;
        if (raw.startsWith('\\')) character = raw.slice(1);
        else if (raw.startsWith('&')) {
          const name = raw.slice(1, -1).toLowerCase();
          const number = name.startsWith('#x')
            ? Number.parseInt(name.slice(2), 16)
            : Number(name.slice(1));
          character =
            entities[name] ??
            ([34, 39, 160, 8216, 8217, 8220, 8221].includes(number)
              ? String.fromCodePoint(number)
              : 'x');
        }
        if ((character === "'" || character === '"') && token.start !== undefined) {
          quotes.push({
            index: context.length,
            start: token.start + match.index,
            end: token.start + match.index + raw.length,
          });
        }
        context += character;
        previous = match.index + raw.length;
      }
      context += token.text.slice(previous);
    }
    const converted = smartquotes(context).replace(/&#(8216|8217|8220|8221);/g, (_, code) =>
      String.fromCodePoint(Number(code)),
    );
    if (converted.length !== context.length) throw new Error('Unexpected quote conversion length');
    for (const quote of quotes) {
      const replacement = converted[quote.index];
      if (!'‘’“”'.includes(replacement)) throw new Error('Could not convert a copy quote');
      edits.push({ start: quote.start, end: quote.end, replacement });
    }
  }
  return edits.sort((a, b) => a.start - b.start);
}

export function fixCopyQuotes(source, filename) {
  for (const edit of findCopyQuoteEdits(source, filename).reverse()) {
    source = source.slice(0, edit.start) + edit.replacement + source.slice(edit.end);
  }
  return source;
}

function main() {
  const args = process.argv.slice(2);
  const write = args.includes('--write');
  const requested = args.filter((arg) => arg !== '--write');
  const files = requested.length
    ? requested
    : execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
        encoding: 'utf8',
      })
        .split('\0')
        .filter((file) => extensions.has(extname(file)));
  let count = 0;
  // Read and validate every file before writing, so parse errors leave copy alone.
  const updates = [];
  for (const file of files) {
    if (!extensions.has(extname(file))) throw new Error(`Unsupported copy file: ${file}`);
    if (!statSync(file, { throwIfNoEntry: false })?.isFile()) continue;
    const source = readFileSync(file, 'utf8');
    const edits = findCopyQuoteEdits(source, file);
    count += edits.length;
    if (write && edits.length) updates.push({ file, source: fixCopyQuotes(source, file) });
    if (!write)
      for (const edit of edits) {
        const lines = source.slice(0, edit.start).split('\n');
        console.error(
          `${file}:${lines.length}:${lines.at(-1).length + 1} copy/curly-quotes: use ${edit.replacement} in copy`,
        );
      }
  }
  for (const { file, source } of updates) writeFileSync(file, source);
  if (write) console.log(`Converted ${count} copy quote${count === 1 ? '' : 's'}.`);
  else if (count) {
    console.error('Run pnpm format to fix copy quotes.');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main();
