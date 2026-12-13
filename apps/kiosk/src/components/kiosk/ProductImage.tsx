import { ProductPlaceholder } from "@shada/ui";

/** The image prop for the kiosk cards and product details. */
export function productImage(product: { image_url: string | null; name: string }) {
  return {
    src: product.image_url ?? undefined,
    alt: product.name,
    placeholder: <ProductPlaceholder name={product.name} />,
  };
}
