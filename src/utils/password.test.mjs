import assert from 'node:assert/strict';
import { formatChangePasswordError } from './password.ts';

// 1. Surfaces Django password validation arrays
assert.equal(
  formatChangePasswordError({ password: ['Too short.', 'Too common.'] }),
  'Too short. Too common.',
);

// 2. Surfaces explicit API message
assert.equal(
  formatChangePasswordError({ message: 'Current password is incorrect' }),
  'Current password is incorrect',
);

// 3. Surfaces DRF detail errors (e.g. 429 throttle or 401 auth failure)
assert.equal(
  formatChangePasswordError({ detail: 'Request was throttled. Expected available in 3540 seconds.' }),
  'Request was throttled. Expected available in 3540 seconds.',
);
assert.equal(
  formatChangePasswordError({ detail: 'Invalid token.' }),
  'Invalid token.',
);

// 4. Falls back cleanly on empty or non-object errors
assert.equal(
  formatChangePasswordError({}),
  'Failed to change password. Please try again.',
);
assert.equal(
  formatChangePasswordError(null),
  'Failed to change password. Please try again.',
);

console.log('ALL PASSWORD UTIL TESTS PASSED');
