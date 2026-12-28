import { expect, test } from 'vitest';
import {
  Agent, JSStringValue, ManagedRealm, NormalCompletion, setSurroundingAgent,
} from '#self';

function evaluate(expressions: string[]) {
  const agent = new Agent();
  setSurroundingAgent(agent);
  const realm = new ManagedRealm();
  const result = realm.evaluateScriptSkipDebugger(`JSON.stringify([${expressions.join(',')}].map(String))`);
  if (!(result instanceof NormalCompletion) || !(result.Value instanceof JSStringValue)) {
    throw new Error(`Expected a string, got ${String(result)}`);
  }
  return JSON.parse(result.Value.stringValue()).map(Number);
}

// https://tc39.es/ecma262/#sec-utc-t
test('finite local times far out of range give NaN', () => {
  expect(evaluate([
    'new Date(1e20, 0).getTime()',
    'new Date(-1e20, 0).getTime()',
    'new Date(0).setFullYear(1e20)',
    'new Date(0).setMonth(1e25)',
    'new Date(0).setDate(-1e25)',
    'new Date(0).setHours(1e40)',
    'new Date(0).setMilliseconds(1e300)',
  ])).toEqual(Array(7).fill(NaN));
});

test('local times at the edge of the range are kept', () => {
  expect(evaluate([
    'new Date(8.64e15).setMilliseconds(0)',
    'new Date(-8.64e15).setMilliseconds(0)',
    'new Date(8.64e15).setMilliseconds(1)',
    'new Date(-8.64e15).setMilliseconds(-1)',
  ])).toEqual([8.64e15, -8.64e15, NaN, NaN]);
});
