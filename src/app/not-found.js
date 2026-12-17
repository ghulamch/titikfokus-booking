import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "404 - Halaman Tidak Ditemukan | TitikFokus",
};

export default function NotFound() {
  return <ErrorView statusCode="404" />;
}
