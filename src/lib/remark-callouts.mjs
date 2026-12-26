/**
 * Remark plugin that turns GitHub-style alerts into styled callout blocks.
 *
 * Markdown:
 *   > [!INSIGHT] Text of the callout.
 *
 * Renders as:
 *   <aside class="callout callout-insight" role="note">
 *     <p class="callout-label">Insight</p>
 *     <div class="callout-body"><p>Text of the callout.</p></div>
 *   </aside>
 */
const LABELS = {
  NOTE: 'Note',
  INSIGHT: 'Insight',
  WARNING: 'Watch out',
  LESSON: 'Lesson',
  TIP: 'Tip',
};

const MARKER = /^\[!(NOTE|INSIGHT|WARNING|LESSON|TIP)\]\s*/i;

function convertBlockquote(node) {
  const first = node.children?.[0];
  if (!first || first.type !== 'paragraph') return null;
  const lead = first.children?.[0];
  if (!lead || lead.type !== 'text') return null;

  const match = lead.value.match(MARKER);
  if (!match) return null;

  const kind = match[1].toUpperCase();
  const remainder = lead.value.slice(match[0].length);
  const children = [...node.children];

  if (remainder.length > 0) {
    first.children[0] = { ...lead, value: remainder };
  } else if (first.children.length > 1) {
    first.children = first.children.slice(1);
  } else {
    children.shift();
  }

  const label = LABELS[kind] ?? 'Note';
  return [
    {
      type: 'html',
      value: `<aside class="callout callout-${kind.toLowerCase()}" role="note"><p class="callout-label">${label}</p><div class="callout-body">`,
    },
    ...children,
    { type: 'html', value: '</div></aside>' },
  ];
}

function walk(node) {
  if (!Array.isArray(node.children)) return;
  const next = [];
  for (const child of node.children) {
    if (child.type === 'blockquote') {
      const converted = convertBlockquote(child);
      if (converted) {
        next.push(...converted);
        continue;
      }
    }
    walk(child);
    next.push(child);
  }
  node.children = next;
}

export function remarkCallouts() {
  return (tree) => {
    walk(tree);
  };
}
