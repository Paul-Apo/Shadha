/**
 * Keeps component code on the design tokens: no hex or rgb colours, no raw font sizes,
 * no Tailwind type utilities other than the named `type-*` styles.
 */
const COLOR_ROLES =
  "canvas|surface|sunken|ink|ink-muted|line|gold|bronze|bronze-ink|on-bronze|alert|current|transparent|inherit";
const TEXT_OK = `${COLOR_ROLES}|start|end|center|left|right|justify|balance|pretty|wrap|nowrap|ellipsis|clip`;

const CHECKS = [
  {
    pattern: /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b/i,
    message: "Raw hex colour: use a colour role token.",
  },
  {
    pattern: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/i,
    message: "Raw colour function: use a colour role token.",
  },
  {
    pattern: new RegExp(`(?:^|[\\s:!])text-(?!(?:${TEXT_OK})(?:\\/\\d+)?(?:$|[\\s"'\`]))[\\w\\[(]`),
    message: "Raw text size or colour: use a type-* style and a colour role.",
  },
  {
    pattern: /(?:^|[\s:!])(?:font|leading|tracking)-[\w[(]/,
    message: "Raw font, leading or tracking utility: use a type-* style.",
  },
  {
    pattern:
      /(?:^|[\s:!])(?:bg|border|fill|stroke|outline|ring|decoration|from|via|to|shadow|accent|caret)-\[/,
    message: "Arbitrary colour or shadow value: use a token.",
  },
];

const STYLE_KEYS = new Set([
  "fontSize",
  "lineHeight",
  "fontFamily",
  "fontWeight",
  "letterSpacing",
  "color",
  "background",
  "backgroundColor",
  "borderColor",
  "fill",
  "stroke",
]);

const KEYWORDS = new Set(["currentColor", "none", "transparent", "inherit", "url"]);
const isAllowed = (value) =>
  typeof value === "string" &&
  (/^var\(--[\w-]+\)$/.test(value.trim()) || KEYWORDS.has(value) || value.startsWith("url(#"));

export default {
  meta: {
    type: "problem",
    docs: { description: "Only design tokens for colour and type in component code" },
    schema: [],
  },
  create(context) {
    const failing = (text) => CHECKS.find(({ pattern }) => pattern.test(text));
    function checkText(node, text) {
      const check = failing(text);
      if (check) context.report({ node, message: check.message });
    }
    function checkStyleValue(node, key) {
      if (!STYLE_KEYS.has(key)) return;
      if (node.type !== "Literal" || isAllowed(node.value)) return;
      // A string the text checks already catch is reported once, by them.
      if (typeof node.value === "string" && failing(node.value)) return;
      context.report({ node, message: `Raw ${key}: use a type-* style or a colour role.` });
    }
    return {
      Literal(node) {
        if (typeof node.value === "string") checkText(node, node.value);
      },
      TemplateElement(node) {
        checkText(node, node.value.cooked ?? node.value.raw);
      },
      Property(node) {
        const key = node.key.type === "Identifier" ? node.key.name : node.key.value;
        if (typeof key === "string") checkStyleValue(node.value, key);
      },
      JSXAttribute(node) {
        const name = typeof node.name.name === "string" ? node.name.name : "";
        if (!node.value) return;
        const value =
          node.value.type === "JSXExpressionContainer" ? node.value.expression : node.value;
        checkStyleValue(value, name);
      },
    };
  },
};
