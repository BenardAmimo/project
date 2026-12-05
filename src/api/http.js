import axios from "axios";

const backendOrigin =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.VITE_API_BASE_URL || "").replace(/\/api\/?$/, "") ||
  "http://localhost:8084";

export const http = axios.create({
  baseURL: import.meta.env.DEV ? "/backend" : backendOrigin,
});

http.interceptors.request.use((cfg) => {
  const token = sessionStorage.getItem("token");
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

export const errorMessage = (e) =>
  e?.response?.data?.message || e?.response?.data?.error || e?.message || "Something went wrong";
