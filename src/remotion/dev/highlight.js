// A small syntax colourer for the code scenes. Pure (no Remotion imports) so Node tests can load it.
// Not a parser: comments, strings, numbers, a keyword list per language family and the word before "(". Enough for
// ten lines of a tutorial to read in colour; a wrong guess only shows a word in the wrong colour, never changes the code.

const KEYWORDS = {
  js: 'const let var function return if else for while do switch case break continue new class extends import from export default async await try catch finally throw typeof instanceof this super null undefined true false of in yield static interface type enum implements public private readonly as',
  python: 'def return if elif else for while in not and or is import from as class try except finally raise with lambda pass break continue None True False async await yield global self',
  bash: 'if then else elif fi for do done while case esac function in export sudo echo cd exit return local set',
  sql: 'select from where group by order having join left right inner outer on as insert into values update set delete create table index drop alter add primary key foreign references null not and or in like limit distinct union all count sum avg max min',
  go: 'func return if else for range switch case break continue go defer chan map struct interface type var const package import nil true false select',
  java: 'public private protected static final void class interface extends implements new return if else for while switch case break continue try catch finally throw throws import package this super null true false int long double boolean String',
  rust: 'fn let mut const struct enum impl trait pub use mod match if else for while loop return break continue self Self true false async await move ref where',
  c: 'int char float double void long short unsigned signed struct union enum typedef static const extern return if else for while do switch case break continue sizeof NULL include define',
  css: 'important',
  html: '',
  docker: 'FROM RUN CMD COPY ADD WORKDIR EXPOSE ENV ARG ENTRYPOINT VOLUME USER LABEL AS HEALTHCHECK',
  yaml: 'true false null yes no',
  json: 'true false null',
  php: 'function return if else foreach for while class new public private protected static echo use namespace null true false',
  text: '',
};
const FAMILY = { ts: 'js', cpp: 'c' };
const HASH_COMMENT = ['python', 'bash', 'yaml', 'docker'];
const SLASH_COMMENT = ['js', 'ts', 'go', 'java', 'rust', 'c', 'cpp', 'css', 'php'];
const QUOTES = ['"', "'", '`'];
const BACKSLASH = String.fromCharCode(92);

const words = (lang) => new Set((KEYWORDS[FAMILY[lang] || lang] || '').split(' ').filter(Boolean));

/**
 * One line as [{ t: text, c: class }] where class is one of
 * plain, kw (keyword), str, num, com (comment), fn (a name before "("), punct.
 * The pieces joined give the line back exactly.
 */
export function tokenize(line, lang = 'text') {
  const kw = words(lang);
  const comment = HASH_COMMENT.includes(lang) ? '#' : lang === 'sql' ? '--' : SLASH_COMMENT.includes(lang) ? '//' : null;
  const out = [];
  const push = (t, c) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (last && last.c === c) last.t += t;
    else out.push({ t, c });
  };
  let i = 0;
  while (i < line.length) {
    const rest = line.slice(i);
    if (comment && rest.startsWith(comment)) {
      push(rest, 'com');
      break;
    }
    const ch = line[i];
    if (QUOTES.includes(ch)) {
      let j = i + 1;
      while (j < line.length && line[j] !== ch) j += line[j] === BACKSLASH ? 2 : 1;
      const end = Math.min(j + 1, line.length);
      push(line.slice(i, end), 'str');
      i = end;
      continue;
    }
    const num = rest.match(/^\d[\d_.]*/);
    if (num && !/[\w$]/.test(line[i - 1] || '')) {
      push(num[0], 'num');
      i += num[0].length;
      continue;
    }
    const word = rest.match(/^[A-Za-z_$][\w$]*/);
    if (word) {
      const w = word[0];
      push(w, kw.has(w) ? 'kw' : line[i + w.length] === '(' ? 'fn' : 'plain');
      i += w.length;
      continue;
    }
    push(ch, /[\s\w]/.test(ch) ? 'plain' : 'punct');
    i += 1;
  }
  return out;
}
