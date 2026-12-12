/** Shape of the error object returned by the Better Auth client. */
export type AuthError = {
  status?: number;
  code?: string;
  message?: string;
};

/** Turns an API error into a short message for the user. Never shows raw server text. */
export function signInErrorMessage(error: AuthError): string {
  if (error.code === "EMAIL_NOT_VERIFIED") {
    return "Verify your email first. Open the link we sent you, then sign in.";
  }
  if (error.status === 401) {
    return "Email or password is incorrect.";
  }
  if (error.status === 429) {
    return "Too many attempts. Wait a few minutes and try again.";
  }
  return "We could not sign you in. Try again.";
}

export function signUpErrorMessage(error: AuthError): string {
  if (error.status === 422) {
    return "An account with this email may already exist. Try signing in instead.";
  }
  if (error.status === 429) {
    return "Too many attempts. Wait a few minutes and try again.";
  }
  return "We could not create your account. Try again.";
}
