"use client";

import type { LocalSlip } from "@/offline/checkout";
import type { CheckoutResponse } from "@shada/shared";
import { Button, Masthead, Price, Rule, SaduBorder } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import { useKiosk } from "./KioskProvider";
import { MeetTheMaker } from "./MeetTheMaker";
import { RecapQr } from "./RecapQr";

/**
 * The order slip after checkout, styled as a newspaper notice. Everything on it
 * (order numbers, names, prices, totals) is what the server returned.
 */
export function HandoffSlip({ checkout }: { checkout: CheckoutResponse | LocalSlip }) {
  const { visit } = useKiosk();
  const t = useT();
  const several = checkout.orders.length > 1;

  return (
    <div className="flex size-full flex-col">
      <Masthead size="compact" />
      <div className="flex min-h-0 flex-1 gap-12 px-16 py-10">
        {/* Read at arm's length by the maker, so Arabic can run a little smaller here. */}
        <section
          // It scrolls when several makers are on the slip, so it must take keyboard focus.
          tabIndex={0}
          aria-labelledby="handoff-title"
          className="flex min-w-0 flex-1 animate-rise flex-col gap-8 overflow-y-auto border-4 border-double border-ink bg-aged-paper p-10 rtl:gap-5 rtl:py-7 rtl:[--text-body--line-height:1.6] rtl:[--text-body:28px] rtl:[--text-h3:40px] rtl:[--text-lead--line-height:1.6] rtl:[--text-lead:32px]"
        >
          <h2
            id="handoff-title"
            className="text-center font-headline text-h1 font-bold tracking-wide uppercase rtl:text-h3"
          >
            {t("handoff.title")}
          </h2>
          <Rule />
          <div className={several ? "grid grid-cols-2 gap-10" : "flex flex-col"}>
            {/* Order numbers count per maker, so two makers can share one: key by maker. */}
            {checkout.orders.map((order) => (
              <article key={order.maker.id} className="flex flex-col gap-4">
                <p className="text-h2 font-bold text-sadu-red tabular-nums rtl:text-h3">
                  {t("handoff.order", { orderNo: order.orderNo })}
                </p>
                <p className="text-h3 rtl:text-lead">
                  {t("handoff.payAt", { maker: order.maker.displayName })}
                </p>
                <ul className="flex flex-col gap-2">
                  {order.items.map((item) => (
                    <li
                      key={item.productId}
                      className="flex items-baseline justify-between gap-6 text-lead rtl:text-body"
                    >
                      <span>{t("handoff.line", { qty: item.quantity, name: item.name })}</span>
                      <Price amount={item.lineTotalAed} />
                    </li>
                  ))}
                </ul>
                <div className="flex items-baseline justify-between border-t-2 border-ink pt-3">
                  <span className="text-lead font-bold">{t("handoff.total")}</span>
                  <Price amount={order.totalAed} className="text-h3" />
                </div>
                <MeetTheMaker makerId={order.maker.id} collapsible={false} />
              </article>
            ))}
          </div>
          {several ? (
            <div className="mt-auto flex items-baseline justify-between border-t-[5px] border-double border-ink pt-4">
              <span className="text-h3 font-bold">{t("handoff.grandTotal")}</span>
              <Price amount={checkout.totalAed} className="text-h2" />
            </div>
          ) : null}
        </section>

        <aside className="flex w-[480px] shrink-0 flex-col items-center justify-safe-center gap-10 overflow-y-auto">
          {checkout.recapUrl !== null ? (
            <RecapQr url={checkout.recapUrl} />
          ) : (
            checkout.orders.map(({ maker }) => {
              const url = checkout.links[maker.id];
              return url ? (
                <div key={maker.id} className="text-center text-lead">
                  {maker.displayName}
                  <RecapQr url={url} size={several ? 260 : 360} />
                </div>
              ) : null;
            })
          )}
          <Button className="min-h-24 w-full text-h3" onClick={() => visit.end()}>
            {t("handoff.done")}
          </Button>
        </aside>
      </div>
      <SaduBorder />
    </div>
  );
}
