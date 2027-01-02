function addNoopener(value = '') {
  const tokens = Array.isArray(value) ? value : String(value).split(/\s+/);
  return [...new Set([...tokens.filter(Boolean), 'noopener'])];
}

export default function rehypeNewTabLinks() {
  return (tree) => {
    function visit(node) {
      if (node.type === 'element' && node.tagName === 'a') {
        node.properties ??= {};
        node.properties.target = '_blank';
        node.properties.rel = addNoopener(node.properties.rel);
      }

      if (
        (node.type === 'mdxJsxTextElement' || node.type === 'mdxJsxFlowElement') &&
        node.name === 'a'
      ) {
        const attributes = node.attributes ?? [];
        const rel = attributes.find((attribute) => attribute.name === 'rel');
        node.attributes = [
          ...attributes.filter((attribute) => !['target', 'rel'].includes(attribute.name)),
          { type: 'mdxJsxAttribute', name: 'target', value: '_blank' },
          {
            type: 'mdxJsxAttribute',
            name: 'rel',
            value: addNoopener(typeof rel?.value === 'string' ? rel.value : '').join(' '),
          },
        ];
      }

      for (const child of node.children ?? []) visit(child);
    }

    visit(tree);
  };
}
