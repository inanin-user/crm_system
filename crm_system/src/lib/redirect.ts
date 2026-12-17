export function getLoginRedirect(): string {
  const redirect = new URLSearchParams(window.location.search).get("redirect");
  return redirect?.startsWith("/scan-checkin?") ? redirect : "/";
}