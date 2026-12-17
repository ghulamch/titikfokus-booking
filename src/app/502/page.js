import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "502 - Bad Gateway | TitikFokus",
};

export default function BadGatewayPage() {
  return <ErrorView statusCode="502" />;
}
