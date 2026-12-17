import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "403 - Akses Ditolak | TitikFokus",
};

export default function Forbidden() {
  return <ErrorView statusCode="403" />;
}
