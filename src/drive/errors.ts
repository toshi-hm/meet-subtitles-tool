import {
  CHROME_DRIVE_AUTH_ERROR,
  OAUTH_CONFIGURATION_ERROR,
} from "./google-oauth";

export function toDriveErrorMessage(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : "";
  if (
    message === CHROME_DRIVE_AUTH_ERROR ||
    message === OAUTH_CONFIGURATION_ERROR
  )
    return message;
  if (
    /oauth2? client id|bad client id|invalid_client|oauth2 request failed: service/i.test(
      message,
    )
  ) {
    return OAUTH_CONFIGURATION_ERROR;
  }
  return fallback;
}
