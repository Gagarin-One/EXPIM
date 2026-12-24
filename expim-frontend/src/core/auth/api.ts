import { api } from "@/api/client";
import type { components } from "@/api/schema";
type Schema = components["schemas"];
export async function loadSession() {
  const { data: token } = await api.GET("/api/v1/auth/csrf/");
  if (!token) throw Error("Сервис входа недоступен.");
  const user = token.authenticated
    ? ((await api.GET("/api/v1/auth/me/")).data ?? null)
    : null;
  return { demo: token.demo, csrf: user?.csrf ?? token.csrf, user };
}

export const logout = () => api.POST("/api/v1/auth/logout/");
export const login = (username: string, password: string) =>
  api.POST("/api/v1/auth/login/", { body: { username, password } });
export const loginDemo = (role: Schema["DemoRole"]) =>
  api.POST("/api/v1/auth/demo/", { body: { role } });
