import { describe, expect, it } from 'vitest';
import { signInErrorMessage } from './sign-in-error.ts';

describe('signInErrorMessage', () => {
  it.each([
    ['access_denied', 'Sign-in cancelled.'],
    ['state_mismatch', 'The sign-in session was lost. Try again.'],
    ['please_restart_the_process', 'The sign-in session was lost. Try again.'],
    ['unable_to_get_user_info', 'Telegram sign-in failed. Try again.'],
  ])('explains %s', (code, message) => {
    expect(signInErrorMessage(code)).toBe(message);
  });
});
