import { expect, test } from 'vitest';
import {
  Agent, JSStringValue, ManagedRealm, NormalCompletion, setSurroundingAgent,
} from '#self';

function evaluate(source: string) {
  const agent = new Agent();
  setSurroundingAgent(agent);
  const realm = new ManagedRealm();
  const result = realm.evaluateScriptSkipDebugger(`
    try {
      String(${source});
    } catch (error) {
      String(error instanceof RangeError) + ' ' + error;
    }
  `);
  if (!(result instanceof NormalCompletion) || !(result.Value instanceof JSStringValue)) {
    throw new Error(`Expected a string, got ${String(result)}`);
  }
  return result.Value.stringValue();
}

const invalidLength = 'true RangeError: Invalid string length';

// The host has a limit on the length of a string. Script code must be able to catch the error.
test.each([
  '"a".padStart(Infinity)',
  '"a".padEnd(Infinity)',
])('%s throws a RangeError that script code can catch', (source) => {
  expect(evaluate(source)).toBe(invalidLength);
});

test('String.prototype.repeat throws a RangeError when the result is too long', () => {
  expect(evaluate('"ab".repeat(2 ** 53)')).toBe(invalidLength);
});

test('String.prototype.repeat with an empty string does not depend on the count', () => {
  expect(evaluate('"".repeat(2 ** 53) === ""')).toBe('true');
});
