import { ErrorView } from "@/components/ErrorView";
import { ERROR_CATALOG } from "@/lib/error-catalog";

export function generateStaticParams() {
  return Object.keys(ERROR_CATALOG).map((code) => ({ code }));
}

export async function generateMetadata({ params }) {
  const { code } = await params;
  const entry = ERROR_CATALOG[String(code || "404")] || ERROR_CATALOG["404"];
  return {
    title: `${entry.code} - ${entry.title} | TitikFokus`,
  };
}

export default async function ErrorCodePage({ params }) {
  const { code } = await params;
  const normalized = String(code || "404");
  const resolved = ERROR_CATALOG[normalized] ? normalized : "404";
  return <ErrorView statusCode={resolved} />;
}
