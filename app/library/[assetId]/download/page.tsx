import { redirect } from "next/navigation";

export default function LegacyDownloadPage({
  params
}: {
  params: { assetId: string };
}) {
  redirect(`/library/${params.assetId}`);
}
