export type ProductStatus = "draft" | "published" | "archived";
export interface PreviewImage { url: string; path: string }
export interface Product {
  id: string; name: string; description: string; category: string; price: number; original_price: number | null;
  image_url: string | null; image_path: string | null; preview_images: PreviewImage[] | null; digital_file_path: string | null; file_format: string | null;
  status: ProductStatus; created_at: string; updated_at: string;
}
export interface BrandSettings {
  id: 1; brand_name: string; brand_description: string; brand_email: string; phone_number: string;
  brand_logo_url: string | null; brand_logo_path: string | null; updated_at: string;
  tagline: string; support_email: string; business_address: string; instagram_url: string; website_url: string;
}
export type Role = "guest" | "customer" | "owner";
export interface StoreSettings {
  id: 1; store_name: string; store_description: string; currency: "INR"; store_open: boolean; closed_message: string; updated_at: string;
  support_info: string; refund_policy: string; terms: string; download_limit: number; signed_url_seconds: number; auto_dm_enabled: boolean;
}
export type OrderStatus = "Paid" | "Pending" | "Refunded" | "Failed";
export interface OrderRow { id: string; customer: string; product: string; amount: number; date: string; status: OrderStatus; }
export interface Msg { id: string; title: string; body: string; created_at: string; is_read: boolean; }
