import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "500 - Gangguan Server | TitikFokus",
};

export default function ServerErrorPage() {
  return <ErrorView statusCode="500" />;
}
