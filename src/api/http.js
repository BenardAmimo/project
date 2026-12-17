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
  {
    const status = e?.response?.status;
    const data = e?.response?.data;
    const serverMessage =
      (typeof data === "string" ? data : "") ||
      data?.message ||
      data?.error ||
      data?.detail ||
      data?.title;

    if (status === 404) {
      return "API endpoint not found (404). Start or update the backend service and verify that it implements this request.";
    }
    if (status === 401) return "Your session has expired. Please sign in again.";
    if (status === 403) return "You do not have permission to perform this action.";
    if (status >= 500) return "The backend service encountered an error. Please try again.";
    if (!e?.response && (e?.code === "ERR_NETWORK" || e?.message)) {
      return "Cannot reach the backend service. Verify that it is running and that VITE_API_URL points to it.";
    }

    return serverMessage || e?.message || "Something went wrong";
  };
