import { redirect } from 'next/navigation';

export default async function CheckoutAliasPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/pay/${encodeURIComponent(id)}`);
}
