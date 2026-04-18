const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

export function apiUrl(path) {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

export async function apiFetch(path, options = {}) {
  const res = await fetch(apiUrl(path), options);
  const text = await res.text();
  let json = null;
  try {
    if (text) json = JSON.parse(text);
  } catch (e) {}

  if (!res.ok || json?.status === "error") {
    const error = new Error(json?.message || text || "API request failed");
    error.status = res.status;
    error.text = text;
    throw error;
  }

  const data =
    json?.status === "success" && json.data !== undefined ? json.data : json;

  return { status: res.status, text, data, message: json?.message };
}
