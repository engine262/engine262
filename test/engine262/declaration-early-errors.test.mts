import { expect, test } from 'vitest';
import {
  Agent, ManagedRealm, NormalCompletion, setSurroundingAgent,
} from '#self';

function createRealm() {
  setSurroundingAgent(new Agent());
  return new ManagedRealm();
}

function parses(source: string) {
  return createRealm().compileScript(source) instanceof NormalCompletion;
}

// https://tc39.es/ecma262/#prod-LexicalBinding
// LexicalBinding : BindingPattern Initializer
test.each([
  'let [];',
  'let { a };',
  'let { a }, b = 1;',
  'for (let [a];;);',
  'for (var { a };;);',
  'for (var a, [b];;);',
])('a pattern needs an initializer: %s', (source) => {
  expect(parses(source)).toBe(false);
});

test.each([
  'let [] = a, { b } = c;',
  'for (let [a] of b);',
  'for (var { a } in b);',
  'for (var a, [b] = c;;);',
])('valid declarations: %s', (source) => {
  expect(parses(source)).toBe(true);
});

// https://tc39.es/ecma262/#sec-block-static-semantics-early-errors
// The names declared by `for (var ...)` are part of VarDeclaredNames.
test.each([
  'let a; for (var a;;);',
  '{ let a; for (var a of b); }',
  '{ let a; { for (var [a] in b); } }',
  'function f() { let a; for (var a = 1;;); }',
  'async function f() { let a; for await (var a of b); }',
  'for (let a of b) { for (var a of c); }',
  'try {} catch ([a]) { for (var a of b); }',
])('var in the head of a for statement conflicts with a lexical declaration: %s', (source) => {
  expect(parses(source)).toBe(false);
});

test('var in the head of a for statement can be exported', () => {
  expect(createRealm().compileModule('for (var a of []); export { a };')).toBeInstanceOf(NormalCompletion);
});

// https://tc39.es/ecma262/#prod-ForStatement
// `for (var` VariableDeclarationList[~In] and `for (` LexicalDeclaration[~In]
test.each([
  'for (let a = 0 in b;;);',
  'for (const a = b in c;;);',
  'for (var a = 0 in b;;);',
  'for (let a = 1, b = c in d;;);',
  'for (let a = () => b in c;;);',
])('`in` in the head of a for statement: %s', (source) => {
  expect(parses(source)).toBe(false);
});

test.each([
  'for (let a = (0 in b);;);',
  'for (let a = [b in c], d = e[f in g];;);',
  'for (let a = `${b in c}`;;);',
  'for (let [a = b in c] = d;;);',
  'for (let { [a in b]: c = d in e } of f);',
  'for (let a = function (b = c in d) { return b in c; };;);',
  'for (let a = () => { b in c; };;);',
  'for (a = () => { b in c; };;);',
])('`in` inside another construct in the head of a for statement: %s', (source) => {
  expect(parses(source)).toBe(true);
});

// https://tc39.es/ecma262/#prod-ForInOfStatement
test('for-of cannot start with let', () => {
  expect(parses('for (let.a of b);')).toBe(false);
  expect(parses('for (let.a in b);')).toBe(true);
  expect(parses('for (l\\u0065t.a of b);')).toBe(true);
});

test('parameters of a setter conflict with lexical declarations in its body', () => {
  expect(parses('({ set a(b) { let b; } });')).toBe(false);
  expect(parses('class A { set a([b]) { const b = 1; } }')).toBe(false);
  expect(parses('({ set a(b) { var b; { let b; } } });')).toBe(true);
});

test('eval and arguments in a shorthand binding property', () => {
  expect(parses('"use strict"; let { eval } = a;')).toBe(false);
  expect(parses('"use strict"; try {} catch ({ arguments }) {}')).toBe(false);
  expect(parses('"use strict"; let { eval: a } = b;')).toBe(true);
  expect(parses('let { eval } = a;')).toBe(true);
});
