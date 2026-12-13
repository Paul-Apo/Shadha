import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ProductImage } from "./ProductImage.js";

it("keeps the frame and corner mark on placeholders only", () => {
  const photo = renderToStaticMarkup(
    <ProductImage src="/burner.webp" badge="Illustrative image" />,
  );
  expect(photo).toContain("<img");
  expect(photo).not.toContain("hairline");
  expect(photo).not.toContain("Illustrative image");
  const empty = renderToStaticMarkup(<ProductImage alt="Bakhoor" badge="Sample" />);
  expect(empty).toContain("hairline");
  expect(empty).toContain("Sample");
});
