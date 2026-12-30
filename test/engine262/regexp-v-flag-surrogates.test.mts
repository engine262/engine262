import { expect, test } from 'vitest';
import {
  Agent, JSStringValue, ManagedRealm, NormalCompletion, setSurroundingAgent,
} from '#self';

function evaluate(source: string) {
  setSurroundingAgent(new Agent());
  const result = new ManagedRealm().evaluateScriptSkipDebugger(`JSON.stringify(${source})`);
  if (!(result instanceof NormalCompletion) || !(result.Value instanceof JSStringValue)) {
    throw new Error(`Expected a string, got ${String(result)}`);
  }
  return JSON.parse(result.Value.stringValue());
}

// https://tc39.es/ecma262/#sec-regexp.prototype-%symbol.match%
// https://tc39.es/ecma262/#sec-regexp.prototype-%symbol.split%
// If flags contains "u" or flags contains "v", the index moves forward by whole code points.
test.each(['u', 'v'])('an empty match next to a surrogate pair with the %s flag', (flag) => {
  expect(evaluate(`'a😀b'.match(/x*/g${flag})`)).toEqual(['', '', '', '']);
  expect(evaluate(`'a😀b'.split(/(?:)/${flag})`)).toEqual(['a', '😀', 'b']);
  expect(evaluate(`'😀😀'.split(/x*/${flag})`)).toEqual(['😀', '😀']);
  expect(evaluate(`'a😀b'.replace(/(?:)/g${flag}, '-')`)).toBe('-a-😀-b-');
  expect(evaluate(`[...'a😀b'.matchAll(/(?:)/g${flag})].map((m) => m.index)`)).toEqual([0, 1, 3, 4]);
});
