import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "404 - Halaman Tidak Ditemukan | TitikFokus",
};

export default function NotFoundRoutePage() {
  return <ErrorView statusCode="404" />;
}
