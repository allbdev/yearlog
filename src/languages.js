const MAP = {
  js: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', jsx: 'JavaScript',
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript',
  py: 'Python', rb: 'Ruby', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', kts: 'Kotlin',
  swift: 'Swift', m: 'Objective-C', mm: 'Objective-C', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++',
  cs: 'C#', php: 'PHP', dart: 'Dart', scala: 'Scala', ex: 'Elixir', exs: 'Elixir', erl: 'Erlang',
  clj: 'Clojure', hs: 'Haskell', lua: 'Lua', r: 'R', jl: 'Julia', zig: 'Zig', sol: 'Solidity',
  vue: 'Vue', svelte: 'Svelte', astro: 'Astro', html: 'HTML', css: 'CSS', scss: 'SCSS', sass: 'SCSS', less: 'Less',
  sql: 'SQL', sh: 'Shell', bash: 'Shell', zsh: 'Shell', ps1: 'PowerShell',
  md: 'Markdown', mdx: 'Markdown', yml: 'YAML', yaml: 'YAML', toml: 'TOML', json: 'JSON',
  tf: 'Terraform', prisma: 'Prisma', graphql: 'GraphQL', gql: 'GraphQL', gd: 'GDScript',
};

const NAMES = { Dockerfile: 'Docker', Makefile: 'Makefile' };

export function languageOf(filePath) {
  const base = filePath.split('/').pop();
  if (NAMES[base]) return NAMES[base];
  const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
  return MAP[ext] || null;
}

// Files that inflate line counts without being "your code".
const EXCLUDE = [
  /(^|\/)(node_modules|vendor|dist|build|out|coverage|\.next|\.nuxt|target|Pods|__generated__|generated)\//,
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb|Cargo\.lock|Gemfile\.lock|poetry\.lock|composer\.lock|go\.sum|Podfile\.lock)$/,
  /\.min\.(js|css)$/,
  /\.map$/,
  /\.(snap|svg|lock)$/,
];

export function isExcluded(filePath) {
  return EXCLUDE.some((re) => re.test(filePath));
}
