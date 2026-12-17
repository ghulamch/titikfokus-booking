import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "503 - Layanan Pemeliharaan | TitikFokus",
};

export default function ServiceUnavailablePage() {
  return <ErrorView statusCode="503" />;
}
