import { notifySaveBlocked } from '../../lib/firebase';

/** Explains on screen why a wellbeing save was skipped. */
export function notifyBlocked(isEmailVerified: boolean, ageBand: string | undefined): void {
  const reason = !isEmailVerified
    ? 'your email isn’t verified yet. open the verification email, then sign out and back in.'
    : ageBand !== '18+'
      ? 'your account hasn’t confirmed 18+ yet, so wellbeing tools are locked. sign out and back in to see the age check.'
      : 'your account is still loading. wait a few seconds and try again.';
  notifySaveBlocked('wellbeing', reason);
}
