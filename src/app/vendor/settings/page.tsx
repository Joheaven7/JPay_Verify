import { redirect } from 'next/navigation';

export default function VendorSettingsRedirectPage() {
  redirect('/vendor/profile');
}
