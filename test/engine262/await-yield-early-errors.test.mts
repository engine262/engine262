import { expect, test } from 'vitest';
import {
  Agent, ManagedRealm, NormalCompletion, setSurroundingAgent, SourceTextModuleRecord,
} from '#self';

function createRealm() {
  setSurroundingAgent(new Agent());
  return new ManagedRealm();
}

function parses(source: string) {
  return createRealm().compileScript(source) instanceof NormalCompletion;
}

// https://tc39.es/ecma262/#sec-static-semantics-contains
// Contains does not look into the functions, methods and arrow function bodies in the parameters.
test.each([
  'async function f(a = async () => await 1) {}',
  'async function f(a = async () => { await 1 }) {}',
  'async function f(a = { async m() { await 1 } }) {}',
  'async function f(a = class { async m() { await 1 } }) {}',
  'function* f(a = { *m() { yield 1 } }) {}',
  '({ async m(a = async () => await 1) {} })',
  '({ *m(a = { *n() { yield } }) {} })',
  '(a = async () => await 1) => {}',
  '(a = async () => { await 1 }) => {}',
  '(a = { async m() { await 1 } }) => {}',
  '(a = { *m() { yield 1 } }) => {}',
  '(a = class { static async m() { await 1 } }) => {}',
  '(a = class { x = async () => await 1 }) => {}',
  'async (a = async () => await 1) => {}',
  'async (a = { m() { var await; } }) => {}',
  'async (a = () => await) => {}',
  'async function f() { (a = async () => await 1) => {} }',
  'function* f() { (a = { *m() { yield } }) => {} }',
])('await and yield in a function in a default value: %s', (source) => {
  expect(parses(source)).toBe(true);
});

test.each([
  'async function f(a = await 1) {}',
  'async function f(a = { [await 1]() {} }) {}',
  'function* f(a = yield) {}',
  '({ async m(a = await 1) {} })',
  'async (a = await 1) => {}',
  'async (a = await) => {}',
  'async function f() { (a = await 1) => {} }',
  'async function f() { (a = class { [await 1] }) => {} }',
  'async function f() { (a = async(await 1)) => {} }',
  'async () => async (a = await 1) => {}',
  'function* f() { (a = yield) => {} }',
])('await and yield in parameters are early errors: %s', (source) => {
  expect(parses(source)).toBe(false);
});

// https://tc39.es/ecma262/#sec-class-definitions-static-semantics-early-errors
// ClassStaticBlockBody : ClassStaticBlockStatementList
//   It is a Syntax Error if ContainsAwait of ClassStaticBlockStatementList is true.
test.each([
  'class A { static { async () => await 1; } }',
  'class A { static { async () => { await 1; } } }',
  'class A { static { async () => { for await (const x of []); } } }',
  'class A { static { class B { static x = async () => await 1; } } }',
])('await in a function in a class static block: %s', (source) => {
  expect(parses(source)).toBe(true);
});

test.each([
  'class A { static { await 1; } }',
  'class A { static { for await (const x of []); } }',
  'class A { static { await using x = null; } }',
  'class A { static { for (await using x of []); } }',
  'async () => { class A { static { await 1; } } }',
])('await in a class static block is an early error: %s', (source) => {
  expect(parses(source)).toBe(false);
});

// https://tc39.es/ecma262/#prod-ExpressionBody
// ExpressionBody[In, Await] : AssignmentExpression[?In, ~Yield, ?Await]
test('yield is an identifier in the body of an arrow function', () => {
  expect(parses('function* f() { () => yield; }')).toBe(true);
  expect(parses('function* f() { () => yield 1; }')).toBe(false);
  expect(parses('"use strict"; function* f() { () => yield; }')).toBe(false);
  expect(parses('async yield => yield;')).toBe(true);
});

test.each([
  ['export const f = async () => await 1;', false],
  ['export const f = async () => { await 1; };', false],
  ['export const f = (a = async () => await 1) => a;', false],
  ['export const x = await 1;', true],
])('[[HasTLA]] of %s', (source, expected) => {
  const completion = createRealm().compileModule(source);
  if (!(completion instanceof NormalCompletion)) {
    throw new Error('Expected the module to parse');
  }
  expect((completion.Value as SourceTextModuleRecord).HasTLA).toBe(expected);
});
