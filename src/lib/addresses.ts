export interface SavedAddress {
  id: number;
  user_email: string;
  label: string;
  full_name: string;
  phone: string;
  address: string;
  community?: string | null;
  block?: string | null;
  flat_number?: string | null;
  location_link?: string | null;
  is_default: number | boolean;
  created_at?: string;
  updated_at?: string;
}
