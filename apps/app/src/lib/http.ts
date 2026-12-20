/** JSON GET for client queries: a 401 (expired session) goes to the login page; any other failure throws instead of returning an error body as data. */
export async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (res.status === 401) {
    window.location.assign(`/login?callbackUrl=${encodeURIComponent(location.pathname + location.search)}`);
    throw new Error("Session expired");
  }
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
}
