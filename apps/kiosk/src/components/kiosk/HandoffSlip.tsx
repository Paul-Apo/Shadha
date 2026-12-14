"use client";

import type { CheckoutResponse } from "@shada/shared";
import { Button, OrderSlip, cx } from "@shada/ui";
import type { LocalSlip } from "@/offline/checkout";
import { useT } from "@/i18n/use-t";
import { ARABIC_DIGITS } from "@/lib/price";
import { TopLine } from "./KioskHeader";
import { useKiosk, useKioskStore } from "./KioskProvider";
import { KioskPrice } from "./KioskPrice";
import { MeetTheMaker } from "./MeetTheMaker";
import { RecapQr } from "./RecapQr";

const QR_SIZES = [256, 200, 160] as const;

/**
 * The order slip after checkout: one slip per maker, one above the other, each with where to
 * pay and the maker's consented contact, and a return code beside them. Everything on it (order numbers,
 * names, prices, totals) is what the server returned. It always fits on the screen, so the
 * maker can read every line without scrolling.
 */
export function HandoffSlip({
  checkout,
  returnCode,
}: {
  checkout: CheckoutResponse | LocalSlip;
  returnCode?: string;
}) {
  const { visit } = useKiosk();
  const t = useT();
  const language = useKioskStore((s) => s.language);
  const count = checkout.orders.length;
  const several = count > 1;
  const dense = count > 2;
  // Offline, each maker's slip carries a direct link (WhatsApp) instead of the recap.
  const links =
    "links" in checkout
      ? checkout.orders.flatMap(({ maker }) => {
          const url = checkout.links[maker.id];
          return url ? [{ maker, url }] : [];
        })
      : [];

  return (
    <div className="flex size-full flex-col">
      <TopLine />
      <section
        aria-labelledby="handoff-title"
        className={cx(
          "flex min-h-0 flex-1 px-16 animate-fade",
          dense ? "gap-6 pb-4" : several ? "gap-8 pb-10" : "gap-12 pb-10",
        )}
      >
        <div
          className={cx(
            "flex min-w-0 flex-1 flex-col",
            dense ? "gap-1" : "gap-4",
            count > 3 ? "overflow-y-auto" : "justify-center-safe",
          )}
        >
          {/* Order numbers count per maker, so two makers can share one: key by maker. */}
          {checkout.orders.map((order) => (
            <OrderSlip
              key={order.maker.id}
              size={dense ? "dense" : several ? "compact" : "kiosk"}
              layout={several ? "row" : "stack"}
              title={several ? undefined : t("handoff.slip")}
              orderLabel={t("handoff.orderLabel")}
              orderNo={order.orderNo}
              items={order.items.map((item) => ({
                name: item.name,
                qty: item.quantity,
                price: item.priceAed,
                total: item.lineTotalAed,
              }))}
              totalLabel={t("handoff.total")}
              total={order.totalAed}
              payAt={t("handoff.payAt", { maker: order.maker.displayName })}
              lang={language}
              arabicDigits={ARABIC_DIGITS}
              className={several ? undefined : "mx-auto w-full max-w-130"}
            >
              <MeetTheMaker
                makerId={order.maker.id}
                name={order.maker.displayName}
                collapsible={false}
                dense={dense}
                className={several ? undefined : "hairline-t border-line pt-3"}
              />
            </OrderSlip>
          ))}
        </div>

        <aside
          className={cx(
            "flex shrink-0 flex-col justify-center-safe gap-2 overflow-y-auto",
            dense ? "w-40" : several ? "w-50" : "w-60",
          )}
        >
          <h2 id="handoff-title" className="type-h2 text-ink">
            {t("handoff.title")}
          </h2>
          {/* With three slips or more, each slip already says where to pay. */}
          {!dense && <p className="type-caption text-ink-muted">{t("handoff.thanks")}</p>}
          {several ? (
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="whitespace-nowrap type-label text-ink-muted">
                {t("handoff.grandTotal")}
              </span>
              <KioskPrice amount={checkout.totalAed} />
            </div>
          ) : null}
          <div className="flex shrink-0 flex-col items-center gap-2 hairline-t border-gold pt-2">
            {checkout.recapUrl !== null ? (
              <>
                {returnCode && (
                  <div className="text-center">
                    <p className="type-label text-bronze-ink">{t("counter.code")}</p>
                    <b data-testid="return-code" className="type-h2 lining-nums" dir="ltr">
                      {returnCode}
                    </b>
                    <p className="type-caption text-ink-muted">{t("counter.remember")}</p>
                  </div>
                )}
                <p className="type-body-strong">{t("counter.question")}</p>
                <Button
                  size="compact"
                  className="min-h-10 w-full shrink-0"
                  onClick={() => visit.confirmCollection()}
                >
                  {t("counter.confirm")}
                </Button>
              </>
            ) : (
              links.map(({ maker, url }) => (
                <div key={maker.id} className="flex flex-col items-center gap-1">
                  {links.length > 1 ? (
                    <span className="type-body-strong text-ink">{maker.displayName}</span>
                  ) : null}
                  <RecapQr url={url} size={QR_SIZES[Math.min(links.length, 3) - 1]} />
                </div>
              ))
            )}
          </div>
          <Button
            variant={checkout.recapUrl ? "secondary" : "primary"}
            size="compact"
            className="min-h-10 w-full shrink-0"
            onClick={() => visit.end()}
          >
            {t(checkout.recapUrl ? "counter.leave" : "handoff.done")}
          </Button>
        </aside>
      </section>
    </div>
  );
}
