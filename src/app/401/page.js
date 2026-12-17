import { ErrorView } from "@/components/ErrorView";

export const metadata = {
  title: "401 - Autentikasi Diperlukan | TitikFokus",
};

export default function UnauthorizedPage() {
  return <ErrorView statusCode="401" />;
}
