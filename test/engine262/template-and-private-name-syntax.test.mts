import { expect, test } from 'vitest';
import {
  Agent, ManagedRealm, NormalCompletion, setSurroundingAgent, Value,
} from '#self';

function run(source: string) {
  setSurroundingAgent(new Agent());
  return new ManagedRealm().evaluateScriptSkipDebugger(source);
}

function parses(source: string) {
  setSurroundingAgent(new Agent());
  return new ManagedRealm().compileScript(source) instanceof NormalCompletion;
}

test.each([
  '`${a b}`;',
  '`${a b`;',
  '`${a;}`;',
  '`${a)}`;',
  '`${a b}${c}`;',
  'tag`${a b}`;',
])('a substitution in a template ends with `}`: %s', (source) => {
  expect(parses(source)).toBe(false);
});

test.each([
  '`${a}`;',
  '`${a, b}}`;',
  '`${{ a: `${b}` }}${c}`;',
  '`${() => {}}`;',
  '`${a /* } */ }`;',
])('valid templates: %s', (source) => {
  expect(parses(source)).toBe(true);
});

// https://tc39.es/ecma262/#prod-RelationalExpression
// RelationalExpression : RelationalExpression `in` ShiftExpression
//                        PrivateIdentifier `in` ShiftExpression
test('a relational operator after `#x in y`', () => {
  const result = run(`
    class A {
      #a;
      static test(o) {
        return [#a in o in { true: 1 }, #a in o < 1, #a in o instanceof Object].join();
      }
    }
    A.test(new A()) + ' ' + A.test({});
  `);
  expect(result).toBeInstanceOf(NormalCompletion);
  expect((result as NormalCompletion<Value>).Value).toEqual(Value('true,false,false false,true,false'));
});

// https://tc39.es/ecma262/#prod-MemberExpression
test('new cannot be used with a super call', () => {
  expect(parses('class A extends Object { constructor() { new super(); } }')).toBe(false);
  expect(parses('class A extends Object { constructor() { new super.x(); } }')).toBe(true);
});

// https://tc39.es/ecma262/#sec-delete-operator-static-semantics-early-errors
test.each([
  ['delete this?.#a', false],
  ['delete this?.b.#a', false],
  ['delete this.b?.c.#a', false],
  ['delete (this?.#a)', false],
  ['delete this?.#a.b', true],
  ['delete this?.#a[0]', true],
  ['delete this?.#a()', true],
])('%s', (expression, valid) => {
  expect(parses(`class A { #a; m() { ${expression}; } }`)).toBe(valid);
});
