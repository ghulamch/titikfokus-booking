import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "400 - Permintaan Tidak Valid | TitikFokus",
};

export default function BadRequestPage() {
  return <ErrorView statusCode="400" />;
}
