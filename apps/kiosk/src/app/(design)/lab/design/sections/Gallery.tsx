"use client";

import {
  Banner,
  Button,
  CaptionStrip,
  ChatBubble,
  Chip,
  Divider,
  FormRow,
  Input,
  MakerCard,
  Modal,
  OrderSlip,
  ProductCard,
  ProductDetail,
  QrFrame,
  Skeleton,
  Table,
  Toast,
  Toggle,
  dirFor,
  type Lang,
} from "@shada/ui";
import { useState } from "react";
import { StillLife as SampleArt } from "@/components/kiosk/ProductArt";
import { COPY, MAKER, ORDER, PRODUCTS, RECAP_URL } from "../sample-data";
import { SampleQr } from "../SampleQr";
import { Specimen } from "./Section";

function KioskComponents({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  const [selected, setSelected] = useState(0);
  const [voice, setVoice] = useState(true);
  return (
    <div
      data-preset="kiosk"
      lang={lang}
      dir={dirFor(lang)}
      className="grid grid-cols-2 gap-x-16 gap-y-12"
    >
      <Specimen name="Button · primary, secondary, ghost, disabled">
        <div className="flex flex-wrap items-center gap-4">
          <Button>{copy.add}</Button>
          <Button variant="secondary">{copy.ask}</Button>
          <Button variant="ghost">{copy.back}</Button>
          <Button disabled>{copy.add}</Button>
        </div>
      </Specimen>
      <Specimen name="Chip · suggestion, selected · Toggle">
        <div className="flex flex-wrap items-center gap-2">
          {copy.suggestions.slice(0, 2).map((text, index) => (
            <Chip key={text} selected={selected === index} onClick={() => setSelected(index)}>
              {text}
            </Chip>
          ))}
          <Toggle
            size="kiosk"
            checked={voice}
            onChange={setVoice}
            label={lang === "ar" ? "الصوت" : "Voice"}
          />
        </div>
      </Specimen>
      <Specimen name="Divider · hairline, sadu, mashrabiya" wide>
        <div className="flex flex-col gap-6">
          <Divider draw />
          <Divider variant="sadu" draw />
          <Divider variant="mashrabiya" />
        </div>
      </Specimen>
      <Specimen name="ProductCard · editorial, image-led" wide>
        <div className="grid grid-cols-4 gap-8">
          {PRODUCTS.map((product) => (
            <ProductCard
              key={product.id}
              lang={lang}
              name={product.name[lang]}
              category={product.category[lang]}
              price={product.price}
              maker={MAKER.name[lang]}
              image={{ placeholder: <SampleArt kind={product.art} /> }}
              onSelect={() => undefined}
            />
          ))}
        </div>
      </Specimen>
      <Specimen name="ChatBubble · camel, visitor, thinking (same body size)">
        <div className="flex flex-col gap-3">
          <ChatBubble from="visitor" label={copy.you}>
            {copy.chat[2]!.text}
          </ChatBubble>
          <ChatBubble from="camel" label={copy.shada}>
            {copy.chat[3]!.text}
          </ChatBubble>
          <ChatBubble from="camel" label={copy.shada} pending />
        </div>
      </Specimen>
      <Specimen name="CaptionStrip · listening, heard · MakerCard">
        <div className="flex flex-col gap-6">
          <CaptionStrip state="listening" label={copy.listening} />
          <CaptionStrip
            state="heard"
            label={copy.heard}
            text={copy.heardText}
            action={<Chip>{copy.notWhatISaid}</Chip>}
          />
          <MakerCard name={MAKER.name[lang]} place={MAKER.place[lang]} story={MAKER.story[lang]} />
        </div>
      </Specimen>
      <Specimen name="Toast · Banner (offline) · Skeleton" wide>
        <div className="grid grid-cols-[3fr_2fr] gap-8">
          <div className="flex flex-col gap-6">
            <Banner title={lang === "ar" ? "بدون اتصال الآن" : "Offline for now"}>
              {lang === "ar"
                ? "ما زلت أعرض القطع والأسعار. الصانعة هنا للمساعدة."
                : "I can still show the pieces and prices. The maker is here to help."}
            </Banner>
            <Toast
              action={
                <Button variant="ghost" size="compact">
                  {copy.undo}
                </Button>
              }
            >
              {copy.added}
            </Toast>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Skeleton shape="card" />
            <div className="flex flex-col gap-3">
              <Skeleton />
              <Skeleton className="w-2/3" />
              <Skeleton shape="block" />
            </div>
          </div>
        </div>
      </Specimen>
    </div>
  );
}

const SAMPLE_ROWS = PRODUCTS.map((product, index) => ({
  ...product,
  stock: [6, 12, 0, 3][index] ?? 0,
}));

function AdminComponents({ lang }: { lang: Lang }) {
  const copy = COPY[lang];
  const [open, setOpen] = useState(false);
  const [listed, setListed] = useState(true);
  const items = ORDER.items.map((product) => ({
    name: product.name[lang],
    qty: 1,
    price: product.price,
  }));
  return (
    <div
      data-preset="desktop"
      lang={lang}
      dir={dirFor(lang)}
      className="grid grid-cols-2 gap-x-16 gap-y-12"
    >
      <Specimen name="FormRow · Input · Toggle (admin)">
        <div className="flex flex-col">
          <FormRow
            label={lang === "ar" ? "اسم القطعة" : "Product name"}
            htmlFor="lab-name"
            hint={lang === "ar" ? "كما يظهر على الشاشة" : "As shown on the kiosk"}
          >
            <Input id="lab-name" defaultValue={PRODUCTS[1]!.name[lang]} />
          </FormRow>
          <FormRow
            label={lang === "ar" ? "السعر بالدرهم" : "Price in AED"}
            htmlFor="lab-price"
            error={lang === "ar" ? "أدخل/ي سعرًا أكبر من صفر" : "Enter a price above zero"}
          >
            <Input id="lab-price" invalid defaultValue="0" inputMode="decimal" />
          </FormRow>
          <FormRow label={lang === "ar" ? "معروض" : "Listed"} htmlFor="lab-listed">
            <Toggle
              checked={listed}
              onChange={setListed}
              label={
                listed
                  ? lang === "ar"
                    ? "يظهر على الشاشة"
                    : "Shown on the kiosk"
                  : lang === "ar"
                    ? "مخفي"
                    : "Hidden"
              }
            />
          </FormRow>
        </div>
      </Specimen>
      <Specimen name="Table (admin) · Modal">
        <div className="flex flex-col gap-4">
          <Table
            rows={SAMPLE_ROWS}
            rowKey={(row) => row.id}
            columns={[
              {
                key: "name",
                label: lang === "ar" ? "القطعة" : "Piece",
                render: (row) => row.name[lang],
              },
              {
                key: "category",
                label: lang === "ar" ? "الفئة" : "Category",
                render: (row) => row.category[lang],
              },
              {
                key: "stock",
                label: lang === "ar" ? "المخزون" : "Stock",
                align: "end",
                render: (row) => row.stock,
              },
              {
                key: "price",
                label: lang === "ar" ? "السعر" : "Price",
                align: "end",
                render: (row) => row.price,
              },
            ]}
          />
          <div>
            <Button size="compact" variant="secondary" onClick={() => setOpen(true)}>
              {lang === "ar" ? "افتح النافذة" : "Open modal"}
            </Button>
          </div>
          <Modal
            open={open}
            title={lang === "ar" ? "إعادة تعيين الزيارة؟" : "Reset this visit?"}
            onClose={() => setOpen(false)}
            actions={
              <>
                <Button size="compact" variant="ghost" onClick={() => setOpen(false)}>
                  {lang === "ar" ? "إلغاء" : "Cancel"}
                </Button>
                <Button size="compact" onClick={() => setOpen(false)}>
                  {lang === "ar" ? "إعادة التعيين" : "Reset"}
                </Button>
              </>
            }
          >
            {lang === "ar"
              ? "ستُفرغ السلة ويعود الجمل إلى البداية."
              : "The basket empties and the camel returns to the start."}
          </Modal>
        </div>
      </Specimen>
      <Specimen name="ProductDetail (desktop preview)" wide>
        <ProductDetail
          lang={lang}
          name={PRODUCTS[0]!.name[lang]}
          altName={{
            text: PRODUCTS[0]!.name[lang === "en" ? "ar" : "en"],
            lang: lang === "en" ? "ar" : "en",
          }}
          category={PRODUCTS[0]!.category[lang]}
          price={PRODUCTS[0]!.price}
          description={copy.description}
          details={[...copy.details]}
          image={{ placeholder: <SampleArt kind="perfume" /> }}
          maker={<MakerCard name={MAKER.name[lang]} place={MAKER.place[lang]} />}
          actions={<Button size="compact">{copy.add}</Button>}
        />
      </Specimen>
      <Specimen name="OrderSlip with QrFrame" wide>
        <OrderSlip
          lang={lang}
          title={copy.slipTitle}
          orderLabel={copy.orderLabel}
          orderNo={ORDER.number}
          items={items}
          totalLabel={copy.total}
          total={items.reduce((sum, item) => sum + item.price, 0)}
          payAt={copy.payAt.replace("{maker}", MAKER.name[lang])}
          qr={
            <QrFrame caption={copy.scan}>
              <SampleQr value={RECAP_URL} size="phone" />
            </QrFrame>
          }
        />
      </Specimen>
    </div>
  );
}

export function Gallery({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-16">
      <p className="type-h3 text-bronze-ink">Kiosk preset, real size</p>
      <KioskComponents lang={lang} />
      <p className="type-h3 text-bronze-ink">Desktop preset (admin), real size</p>
      <AdminComponents lang={lang} />
    </div>
  );
}
