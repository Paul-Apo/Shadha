import { OrderSlip, QrFrame, type Lang } from "@shada/ui";
import { CamelFrame } from "../CamelFrame";
import { SampleQr } from "../SampleQr";
import { COPY, MAKER, ORDER, RECAP_URL } from "../sample-data";
import { KioskTopLine } from "./KioskCanvas";

export function SlipScreen({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  const items = ORDER.items.map((product) => ({
    name: product.name[lang],
    qty: 1,
    price: product.price,
  }));
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  return (
    <>
      <KioskTopLine souq={copy.souq} sample={copy.sample} />
      <div className="grid h-121 grid-cols-[6fr_10fr] gap-16 px-16 pb-10">
        <div className="flex flex-col gap-6">
          <CamelFrame label={copy.camel} className="flex-1" />
          <p className="type-h3 text-ink">{copy.thanks}</p>
        </div>
        <div className="flex flex-col justify-center gap-6">
          <OrderSlip
            lang={lang}
            title={copy.slipTitle}
            orderLabel={copy.orderLabel}
            orderNo={ORDER.number}
            items={items}
            totalLabel={copy.total}
            total={total}
            payAt={copy.payAt.replace("{maker}", MAKER.name[lang])}
            qr={
              <QrFrame caption={copy.scan}>
                <SampleQr value={RECAP_URL} />
              </QrFrame>
            }
          />
        </div>
      </div>
    </>
  );
}
