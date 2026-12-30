import { expect, test } from 'vitest';
import {
  Agent, ManagedRealm, NormalCompletion, setSurroundingAgent,
} from '#self';

function parses(source: string) {
  setSurroundingAgent(new Agent());
  return new ManagedRealm().compileScript(source) instanceof NormalCompletion;
}

// https://tc39.es/ecma262/#sec-assignment-operators-static-semantics-early-errors
// https://tc39.es/ecma262/#sec-update-expressions-static-semantics-early-errors
// Only `=` can have a pattern on its left side.
test.each([
  '[a] += b;',
  '[] ||= b;',
  '({ a } &&= b);',
  '({} ??= b);',
  '++[a];',
  '--{ a };',
  '[a]++;',
  '({}--);',
])('a pattern is not a simple assignment target: %s', (source) => {
  expect(parses(source)).toBe(false);
});

// https://tc39.es/ecma262/#sec-destructuring-assignment-static-semantics-early-errors
test.each([
  '[a += 1] = b;',
  '[a ??= 1] = b;',
  '({ a: b ||= 1 } = c);',
  '({ a: [b **= 1] } = c);',
  'for ([a += 1] of b);',
  'for ({ a: b += 1 } of c);',
])('a default value needs `=`: %s', (source) => {
  expect(parses(source)).toBe(false);
});

test.each([
  '({ ...a = 1 } = b);',
  '({ ...{ a } } = b);',
  '({ ...[a] } = b);',
  'for ({ ...a = 1 } of b);',
])('the target of a rest property is not a pattern and has no default value: %s', (source) => {
  expect(parses(source)).toBe(false);
});

test.each([
  '[a = 1, [b] = [], { c } = {}, ...[d]] = e;',
  '({ a = 1, b: c = 2, d: [e] = [], ...f } = g);',
  '({ ...a.b } = c);',
  '({ ...(a) } = b);',
  '[(a), (a.b), (c) = 1] = d;',
  '(a) += 1;',
  'a.b ??= 1;',
  'for ({ a = 1 } of b);',
])('valid assignment targets: %s', (source) => {
  expect(parses(source)).toBe(true);
});

// https://tc39.es/ecma262/#sec-arrow-function-definitions-static-semantics-early-errors
// CoverParenthesizedExpressionAndArrowParameterList must cover an ArrowFormalParameters.
test.each([
  '(1) => a;',
  '(this) => a;',
  '(a.b) => a;',
  '(a.b = 1) => a;',
  '((a)) => a;',
  '([(a)]) => a;',
  '({ a: b.c }) => a;',
  '({ a: 1 }) => a;',
  '({ a() {} }) => a;',
  '(function () {}) => a;',
  '(a += 1) => a;',
  '([a ||= 1]) => a;',
  '({ a: b += 1 }) => a;',
  '([...a,]) => a;',
  '({ ...a, b }) => a;',
  '({ ...a, }) => a;',
  '({ ...a = 1 }) => a;',
  '({ ...{ a } }) => a;',
  'async (1) => a;',
  'async ((a)) => a;',
  'async (...a, b) => a;',
])('invalid arrow function parameters: %s', (source) => {
  expect(parses(source)).toBe(false);
});

test.each([
  '(a, b = 1, [c, , d = 2, ...e], { f, g: h = 3, ...i }, ...j) => a;',
  '([...[a]]) => a;',
  'async (a, { b: [c] } = {}, ...d) => a;',
])('valid arrow function parameters: %s', (source) => {
  expect(parses(source)).toBe(true);
});
