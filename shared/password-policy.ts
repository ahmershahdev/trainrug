/** Strength feedback for the personal workspace. Longer unique passphrases are encouraged. */
export function passwordStrength(password: string) {
  if (!password) return 0;
  if (
    password.length < 12 ||
    /^(.)\1+$/.test(password) ||
    /^(password|qwerty|letmein|123456789)[\d!@#$%._-]*$/i.test(password)
  )
    return 1;
  const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z0-9]/].filter((pattern) =>
    pattern.test(password),
  ).length;
  if (password.length >= 18 && (variety >= 3 || password.length >= 24))
    return 4;
  if ((password.length >= 14 && variety >= 3) || password.length >= 20)
    return 3;
  return 2;
}
