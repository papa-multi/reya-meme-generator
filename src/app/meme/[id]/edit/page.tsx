import { redirect } from "next/navigation";

interface MemeEditPageProps {
  params: Promise<{ id: string }>;
}

export default async function MemeEditRedirect({ params }: MemeEditPageProps) {
  const { id } = await params;
  redirect(`/?remix=${id}`);
}
