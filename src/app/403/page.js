import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "403 - Akses Ditolak | TitikFokus",
};

export default function ForbiddenPage() {
  return <ErrorView statusCode="403" />;
}
