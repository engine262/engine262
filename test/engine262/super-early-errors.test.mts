import { expect, test } from 'vitest';
import {
  Agent, JSStringValue, ManagedRealm, NormalCompletion, setSurroundingAgent,
} from '#self';

/** Runs the source as a Script and returns "SyntaxError" if it does not parse, or String(completion value). */
function run(source: string): string {
  const agent = new Agent();
  setSurroundingAgent(agent);
  const realm = new ManagedRealm();
  const result = realm.evaluateScriptSkipDebugger(`
    try {
      String((0, eval)(${JSON.stringify(source)}));
    } catch (e) {
      e.name;
    }
  `);
  if (!(result instanceof NormalCompletion) || !(result.Value instanceof JSStringValue)) {
    throw new Error(`Expected a string, got ${String(result)}`);
  }
  return result.Value.stringValue();
}

// https://tc39.es/ecma262/#sec-class-definitions-static-semantics-early-errors
// FieldDefinition : ClassElementName Initializer?
//   It is a Syntax Error if Initializer is present and Initializer Contains SuperCall is true.
test.each([
  'class A extends Object { x = super(); }',
  'class A extends Object { static x = super(); }',
  'class A extends Object { #x = super(); }',
  'class A extends Object { "x" = super(); }',
  'class A extends Object { x = () => super(); }',
  'class A extends Object { x = { y: super() }; }',
  'class A extends Object { constructor() { super(); class B { x = super(); } } }',
])('super() in a field initializer is an early error: %s', (source) => {
  expect(run(source)).toBe('SyntaxError');
});

// ClassElement : MethodDefinition
//   It is a Syntax Error if PropName of MethodDefinition is not "constructor" and HasDirectSuper of MethodDefinition is true.
// PropertyDefinition : MethodDefinition
//   It is a Syntax Error if HasDirectSuper of MethodDefinition is true.
test.each([
  'class A extends Object { m(x = super()) {} }',
  'class A extends Object { set m(x = super()) {} }',
  'class A extends Object { async m(x = super()) {} }',
  'class A extends Object { static constructor(x = super()) {} }',
  'class A extends Object { constructor() { super(); ({ m(x = super()) {} }); } }',
  'class A extends Object { constructor() { super(); ({ constructor() { super(); } }); } }',
])('super() in a method that is not a derived constructor is an early error: %s', (source) => {
  expect(run(source)).toBe('SyntaxError');
});

// https://tc39.es/ecma262/#sec-function-definitions-static-semantics-early-errors
//   It is a Syntax Error if FunctionBody or FormalParameters Contains SuperProperty or SuperCall is true.
test.each([
  'class A extends Object { constructor() { super(); function f() { super(); } } }',
  'class A extends Object { constructor() { super(); async function* f(x = super()) {} } }',
  'class A extends Object { x = function () { super(); }; }',
  'class A { m() { function f() { super.a; } } }',
  'class A { m() { return function* (x = super.a) {}; } }',
  'class A { static { (function () { super.a; }); } }',
  '({ m() { function f() { super.a; } } })',
])('super in a function inside a class or a method is an early error: %s', (source) => {
  expect(run(source)).toBe('SyntaxError');
});

// A computed name belongs to the code around the class, not to the class.
test('super() in a computed class element name', () => {
  expect(run('class A extends Object { [super()] = 1; }')).toBe('SyntaxError');
  expect(run('class A extends Object { [super()]() {} }')).toBe('SyntaxError');
  expect(run('class A extends Object { constructor() { class B { [super()] = 1; } } } typeof new A()')).toBe('object');
  expect(run('class A extends Object { constructor() { class B { [super()]() {} } } } typeof new A()')).toBe('object');
});

test('valid uses of super and new.target', () => {
  expect(run('class A extends Object { constructor(x = super()) {} } typeof new A()')).toBe('object');
  expect(run('class A extends Object { "constructor"() { (() => super())(); } } typeof new A()')).toBe('object');
  expect(run('class A extends Object { x = class extends Object { constructor() { super(); } }; } typeof new (new A().x)()')).toBe('object');
  expect(run('class A { x = () => super.toString; } typeof new A().x()')).toBe('function');
  expect(run('class A { m() { return function () { return { f() { return super.toString; } }; }; } } typeof new A().m()().f()')).toBe('function');
  // new.target is undefined in a field initializer.
  expect(run('class A { x = new.target; } new A().x')).toBe('undefined');
  expect(run('class A { static x = () => new.target; } A.x()')).toBe('undefined');
});
