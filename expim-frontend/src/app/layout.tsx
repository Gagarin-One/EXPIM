import { Access } from "@/core/auth/Access";
import "./globals.css";
export const dynamic = "force-dynamic";

export const metadata = { title: "EXPIM · Управленческий учёт" };

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ready = await fetch(process.env.API_URL + "/api/v1/health/", {
    signal: AbortSignal.timeout(3000),
    cache: "no-store",
  })
    .then((r) => r.ok)
    .catch(() => false);
  return (
    <html lang="ru">
      <body>
        <main>
          <Access>{children}</Access>
          <footer>
            {ready
              ? "API, PostgreSQL и Redis доступны"
              : "Нет связи с одним из сервисов"}
          </footer>
        </main>
      </body>
    </html>
  );
}
