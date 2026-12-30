/** Текст для кода ошибки, с которым Better Auth возвращает на главную. */
export function signInErrorMessage(code: string): string {
  if (code === 'access_denied') return 'Sign-in cancelled.';
  if (code.startsWith('state_') || code === 'please_restart_the_process') {
    return 'The sign-in session was lost. Try again.';
  }
  return 'Telegram sign-in failed. Try again.';
}
