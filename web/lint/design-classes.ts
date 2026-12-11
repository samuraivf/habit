type Node = { type: string };

type Report = { node: Node; message: string };

type Context = { report: (report: Report) => void };

type ClassRule = { pattern: RegExp; message: string };

const palette =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

const classRules = {
  'type-scale': {
    pattern: /(?:^|[\s:])text-(?:xs|sm|base|lg|xl|\dxl|\[[\d.]+(?:px|rem|em)\])(?=\s|$)/u,
    message:
      'Font sizes come from the design type scale. Use a ty-* utility such as ty-sm or ty-body.',
  },
  'no-truncate': {
    pattern: /(?:^|[\s:])(?:truncate|text-ellipsis|line-clamp-\d+)(?=\s|$)/u,
    message:
      'Text the user needs must stay readable. Let it wrap with min-w-0 and wrap-anywhere instead of cutting it.',
  },
  'design-colors': {
    pattern: new RegExp(
      String.raw`(?:^|[\s:])[a-z-]+-(?:(?:${palette})-\d{2,3}|\[#[\da-f]{3,8}\])(?=[\s/]|$)`,
      'iu',
    ),
    message:
      'Colors come from the design tokens. Use a token utility such as text-foreground-2 or bg-board.',
  },
  'focus-outline': {
    pattern: /(?:^|\s)focus(?:-visible)?:(?:ring|shadow)\S*/u,
    message:
      'Focus shows the global 2 px --focus outline. A ring or shadow focus style replaces it.',
  },
} satisfies Record<string, ClassRule>;

function classRule({ pattern, message }: ClassRule) {
  function check(context: Context, node: Node, text: unknown) {
    if (typeof text === 'string' && pattern.test(text)) {
      context.report({ node, message });
    }
  }

  return {
    create: (context: Context) => ({
      Literal: (node: Node & { value: unknown }) => {
        check(context, node, node.value);
      },
      TemplateElement: (node: Node & { value: { cooked: string | null } }) => {
        check(context, node, node.value.cooked);
      },
    }),
  };
}

const plugin = {
  meta: { name: 'design' },
  rules: Object.fromEntries(
    Object.entries(classRules).map(([name, rule]) => [name, classRule(rule)]),
  ),
};

export default plugin;
