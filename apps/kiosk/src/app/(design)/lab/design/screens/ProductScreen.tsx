import { Button, MakerCard, ProductDetail, type Lang } from "@shada/ui";
import { CamelFrame } from "../CamelFrame";
import { StillLife as SampleArt } from "@/components/kiosk/ProductArt";
import { COPY, MAKER, PRODUCTS } from "../sample-data";
import { KioskTopLine } from "./KioskCanvas";

function BackArrow() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
      <path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function ProductScreen({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  const product = PRODUCTS[1]!;
  const other = lang === "en" ? "ar" : "en";
  return (
    <>
      <KioskTopLine
        sample={copy.sample}
        start={
          <Button variant="ghost" icon={<BackArrow />}>
            {copy.back}
          </Button>
        }
      />
      <div className="h-121 px-16 pb-10">
        <div className="grid h-full grid-cols-[35fr_9fr] gap-10">
          <ProductDetail
            lang={lang}
            name={product.name[lang]}
            altName={{ text: product.name[other], lang: other }}
            category={product.category[lang]}
            price={product.price}
            description={copy.description}
            details={copy.details.slice(0, 2)}
            image={{ placeholder: <SampleArt kind={product.art} /> }}
            maker={<MakerCard name={MAKER.name[lang]} place={MAKER.place[lang]} />}
            actions={
              <>
                <Button>{copy.add}</Button>
                <Button variant="secondary">{copy.ask}</Button>
              </>
            }
          />
          <CamelFrame label={copy.camel} />
        </div>
      </div>
    </>
  );
}
