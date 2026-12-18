import { Orders } from "./Orders";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  CONTACT_CHANNELS,
  PRODUCT_CATEGORIES,
  newProduct,
  productEdit,
  productSchema,
  profileEdit,
  faqEdit,
  type AdminCatalog,
  type MakerContact,
  type Product,
  contactChannelSchema,
} from "@shada/shared";
import { z } from "zod";
import { ProductForm } from "./ProductForm";
import { Bilingual, Photo } from "./Fields";
import { Preview } from "./Preview";
import type { Send } from "./Admin";

const tabs = ["Profile", "Products", "FAQ", "Contacts", "Orders"] as const;
type Props = { initial: AdminCatalog; send: Send };
export function Studio({ initial, send }: Props) {
  const maker = initial.makers[0];
  if (!maker || initial.makers.length !== 1)
    return <main role="alert">Check your stall assignment with the operator.</main>;
  return (
    <main className="studio-main">
      <Workspace initial={initial} makerId={maker.id} key={maker.id} send={send} />
    </main>
  );
}

function Workspace({ initial, makerId, send }: Props & { makerId: string }) {
  const [maker, setMaker] = useState(initial.makers.find((m) => m.id === makerId));
  const [products, setProducts] = useState(initial.products.filter((p) => p.maker_id === makerId));
  const [contacts, setContacts] = useState(initial.contacts.filter((c) => c.maker_id === makerId));
  const [faq, setFaq] = useState(initial.faq);
  const [productId, selectProduct] = useState(products[0]?.id);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(() => emptyProduct(makerId));
  const [draftKey, setDraftKey] = useState(0);
  const [tab, setTab] = useState<(typeof tabs)[number]>(() =>
    typeof window !== "undefined" && new URLSearchParams(location.search).has("orders")
      ? "Orders"
      : "Profile",
  );
  const [audio, setAudio] = useState<AudioContext | null>(null);
  useEffect(
    () => () => {
      void audio?.close();
    },
    [audio],
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const product = products.find((p) => p.id === productId);
  if (!maker) return null;

  async function save(action: () => Promise<unknown>, done = "Changes saved.") {
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(done);
    } catch (error) {
      setMessage(
        error instanceof z.ZodError
          ? "Check the required fields."
          : error instanceof Error
            ? error.message
            : "Could not save.",
      );
    } finally {
      setBusy(false);
    }
  }
  function approval(path: string, current: string | null, apply: (value: string | null) => void) {
    return (
      <label className="studio-check">
        <input
          type="checkbox"
          checked={!!current}
          onChange={() => {
            if (
              !window.confirm(
                current
                  ? "Remove this from the camel’s catalog?"
                  : "Publish the saved version for the camel?",
              )
            )
              return;
            void save(async () => {
              await send(path + "/approval", { approved: !current });
              apply(current ? null : new Date().toISOString());
            });
          }}
        />
        Approve for the camel
      </label>
    );
  }
  function changeProduct(patch: Partial<Product>) {
    setProducts((all) => all.map((p) => (p.id === productId ? { ...p, ...patch } : p)));
  }
  function changeContact(c: MakerContact) {
    setContacts((all) => all.map((item) => (item.id === c.id ? c : item)));
  }
  function persistContact(c: MakerContact) {
    const { label, value, show_on_screen, show_on_recap, consent_at } = c;
    return save(async () => {
      await send("/contacts/" + c.id, {
        label,
        value,
        show_on_screen,
        show_on_recap,
        consented: !!consent_at,
      });
      changeContact(c);
    });
  }
  return (
    <>
      <h1>{maker.display_name_en}</h1>
      <nav aria-label="Edit stall">
        {tabs.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => {
              if (t === "Orders" && window.AudioContext) {
                const sound = audio ?? new AudioContext();
                void sound.resume();
                setAudio(sound);
              }
              setTab(t);
              setMessage("");
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      <div className={tab === "Orders" ? "studio-orders" : "studio-grid"}>
        <fieldset disabled={busy}>
          <legend>{tab}</legend>
          {!editing && (
            <div className="studio-status" role="status">
              {busy ? "Saving…" : message}
            </div>
          )}
          {tab === "Orders" && (
            <>
              {!audio && (
                <button
                  onClick={() => {
                    const sound = new AudioContext();
                    void sound.resume();
                    setAudio(sound);
                  }}
                >
                  Enable sound
                </button>
              )}
              <Orders audio={audio} products={products} makerId={makerId} send={send} />
            </>
          )}
          {tab === "Profile" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void save(() => send("/makers/" + maker.id, profileEdit.strip().parse(maker)));
              }}
            >
              <Bilingual
                short
                title="Display name"
                en={maker.display_name_en}
                ar={maker.display_name_ar}
                change={(display_name_en, display_name_ar) =>
                  setMaker({ ...maker, display_name_en, display_name_ar })
                }
              />
              <label>
                Stall label
                <input
                  value={maker.stall_label}
                  onChange={(e) => setMaker({ ...maker, stall_label: e.target.value })}
                />
              </label>
              <Bilingual
                title="Bio"
                en={maker.bio_en}
                ar={maker.bio_ar}
                change={(bio_en, bio_ar) => setMaker({ ...maker, bio_en, bio_ar })}
              />
              <Bilingual
                title="Maker story"
                en={maker.story_en}
                ar={maker.story_ar}
                change={(story_en, story_ar) => setMaker({ ...maker, story_en, story_ar })}
              />
              <Photo
                send={send}
                maker={makerId}
                url={maker.photo_url}
                set={(photo_url) => setMaker((m) => m && { ...m, photo_url, recap_photo: false })}
              />
              {maker.photo_url && (
                <label className="studio-check">
                  <input
                    type="checkbox"
                    checked={maker.recap_photo ?? false}
                    onChange={(e) => setMaker({ ...maker, recap_photo: e.target.checked })}
                  />
                  I agree to show this photo on visitor recaps
                </label>
              )}
              <button>Save profile</button>
            </form>
          )}
          {tab === "FAQ" && (
            <label>
              Product
              <select
                value={productId}
                onChange={(e) => {
                  selectProduct(e.target.value);
                  setMessage("");
                }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name_en}
                  </option>
                ))}
              </select>
              {!product && " No products yet. Add one in the Products tab."}
            </label>
          )}
          {tab === "Products" && (
            <>
              <section aria-labelledby="your-products">
                <h3 id="your-products">Your products</h3>
                {products.length ? (
                  <ul className="studio-products">
                    {products.map((p) => (
                      <li key={p.id}>
                        <span>{p.name_en}</span>
                        <span className={p.approved_at ? "studio-live" : "studio-draft"}>
                          {p.approved_at ? "Published" : "Draft"}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>No products yet. Add your first one below.</p>
                )}
                <button
                  type="button"
                  disabled={!products.length}
                  onClick={() => {
                    setMessage("");
                    setEditing(true);
                  }}
                >
                  Edit a product
                </button>
              </section>
              {editing && (
                <EditDialog
                  close={() => {
                    setEditing(false);
                    setMessage("");
                  }}
                  message={busy ? "Saving…" : message}
                >
                  <label>
                    Product
                    <select
                      value={productId}
                      onChange={(e) => {
                        selectProduct(e.target.value);
                        setMessage("");
                      }}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name_en}
                          {p.approved_at ? "" : " (draft)"}
                        </option>
                      ))}
                    </select>
                  </label>
                  {product && (
                    <>
                      {approval("/products/" + product.id, product.approved_at, (approved_at) =>
                        changeProduct({ approved_at }),
                      )}
                      <ProductForm
                        key={product.id}
                        send={send}
                        product={product}
                        change={changeProduct}
                        submit={() => {
                          void save(() =>
                            send("/products/" + product.id, productEdit.strip().parse(product)),
                          );
                        }}
                      />
                    </>
                  )}
                </EditDialog>
              )}
              <section aria-labelledby="add-product" className="studio-add">
                <h3 id="add-product">Add a product</h3>
                <p>
                  Fields marked * are required. The more you add, the more the camel can tell
                  visitors. A new product stays a hidden draft until you approve it for the camel.
                </p>
                <ProductForm
                  key={draftKey}
                  adding
                  send={send}
                  product={draft}
                  change={(patch) => setDraft((d) => ({ ...d, ...patch }))}
                  submit={() => {
                    void save(async () => {
                      const body = newProduct.strip().parse({ ...draft, maker_id: makerId });
                      const created = productSchema.parse(await send("/products", body, "POST"));
                      setProducts((all) => [...all, created]);
                      selectProduct(created.id);
                      setDraft(emptyProduct(makerId));
                      setDraftKey((k) => k + 1);
                      setEditing(true);
                    }, "Product added as a draft. Check it, then approve it for the camel.");
                  }}
                />
              </section>
            </>
          )}
          {tab === "FAQ" && product && (
            <>
              {faq
                .filter((f) => f.product_id === productId)
                .map((f) => {
                  const update = (patch: Partial<typeof f>) =>
                    setFaq((all) => all.map((q) => (q.id === f.id ? { ...q, ...patch } : q)));
                  return (
                    <form
                      key={f.id}
                      onSubmit={(e) => {
                        e.preventDefault();
                        void save(() => send("/faq/" + f.id, faqEdit.strip().parse(f)));
                      }}
                    >
                      {approval("/faq/" + f.id, f.approved_at, (approved_at) =>
                        update({ approved_at }),
                      )}
                      <Bilingual
                        short
                        title="Question"
                        en={f.question_en}
                        ar={f.question_ar}
                        change={(question_en, question_ar) => update({ question_en, question_ar })}
                      />
                      <Bilingual
                        title="Answer"
                        en={f.answer_en}
                        ar={f.answer_ar}
                        change={(answer_en, answer_ar) => update({ answer_en, answer_ar })}
                      />
                      <button>Save answer</button>
                    </form>
                  );
                })}
              <form
                action={(data) =>
                  save(async () => {
                    const body = { ...Object.fromEntries(data), product_id: product.id };
                    const { id } = z
                      .object({ id: z.uuid() })
                      .parse(await send("/faq", body, "POST"));
                    setFaq((all) => [
                      ...all,
                      {
                        id,
                        approved_at: null,
                        product_id: product.id,
                        question_en: String(data.get("question_en")),
                        question_ar: String(data.get("question_ar")),
                        answer_en: String(data.get("answer_en")),
                        answer_ar: String(data.get("answer_ar")),
                      },
                    ]);
                  })
                }
              >
                <h3>New question</h3>
                {["question_en", "question_ar", "answer_en", "answer_ar"].map((field) => (
                  <label key={field}>
                    {field.replace("_", " · ")}
                    <textarea dir={field.endsWith("ar") ? "rtl" : "ltr"} required name={field} />
                  </label>
                ))}
                <button>Add draft FAQ</button>
              </form>
            </>
          )}
          {tab === "Contacts" && (
            <>
              <p>
                Consent is required for each channel. Clearing it hides that channel immediately.
                Changing a value requires fresh consent.
              </p>
              {contacts.map((c) => (
                <form
                  key={c.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void persistContact(c);
                  }}
                >
                  <h3>{c.channel}</h3>
                  <div className="studio-pair">
                    <label>
                      Label
                      <input
                        value={c.label}
                        onChange={(e) => changeContact({ ...c, label: e.target.value })}
                      />
                    </label>
                    <label>
                      Contact value
                      <input
                        required
                        value={c.value}
                        onChange={(e) =>
                          changeContact({
                            ...c,
                            value: e.target.value,
                            consent_at: null,
                            show_on_screen: false,
                            show_on_recap: false,
                          })
                        }
                      />
                    </label>
                  </div>
                  <label className="studio-check">
                    <input
                      type="checkbox"
                      checked={!!c.consent_at}
                      onChange={(e) => {
                        if (e.target.checked)
                          changeContact({ ...c, consent_at: new Date().toISOString() });
                        else
                          void persistContact({
                            ...c,
                            consent_at: null,
                            show_on_screen: false,
                            show_on_recap: false,
                          });
                      }}
                    />
                    Consent to share {c.channel}
                  </label>
                  {(["show_on_screen", "show_on_recap"] as const).map((key) => (
                    <label className="studio-check" key={key}>
                      <input
                        type="checkbox"
                        disabled={!c.consent_at}
                        checked={c[key]}
                        onChange={(e) => changeContact({ ...c, [key]: e.target.checked })}
                      />
                      {key === "show_on_screen" ? "Show on screen" : "Show on recap"}
                    </label>
                  ))}
                  <button>Save {c.channel}</button>
                </form>
              ))}
              {contacts.length < CONTACT_CHANNELS.length && (
                <form
                  action={(data) =>
                    save(async () => {
                      const body = {
                        channel: contactChannelSchema.parse(data.get("channel")),
                        label: String(data.get("label")),
                        value: String(data.get("value")),
                        maker_id: makerId,
                      };
                      const { id } = z
                        .object({ id: z.uuid() })
                        .parse(await send("/contacts", body, "POST"));
                      setContacts((all) => [
                        ...all,
                        {
                          ...body,
                          id,
                          consent_at: null,
                          show_on_screen: false,
                          show_on_recap: false,
                        },
                      ]);
                    })
                  }
                >
                  <h3>Add a private channel</h3>
                  <label>
                    Channel
                    <select name="channel">
                      {CONTACT_CHANNELS.filter((ch) => !contacts.some((c) => c.channel === ch)).map(
                        (ch) => (
                          <option key={ch}>{ch}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label>
                    Label
                    <input name="label" />
                  </label>
                  <label>
                    Contact value
                    <input name="value" required />
                  </label>
                  <button>Add channel</button>
                </form>
              )}
            </>
          )}
        </fieldset>
        {tab !== "Orders" && <Preview maker={maker} product={product} contacts={contacts} />}
      </div>
    </>
  );
}

function emptyProduct(makerId: string): Product {
  return {
    id: "",
    maker_id: makerId,
    name_en: "",
    name_ar: "",
    category: PRODUCT_CATEGORIES[0],
    description_en: "",
    description_ar: "",
    how_to_use_en: "",
    how_to_use_ar: "",
    scent_notes: [],
    strength: null,
    occasions: [],
    price_aed: 0,
    featured: false,
    featured_note_en: null,
    featured_note_ar: null,
    size_label: "",
    in_stock: true,
    image_url: null,
    image_credit_author: null,
    image_credit_source: null,
    image_credit_url: null,
    image_license: null,
    story_en: "",
    story_ar: "",
    approved_at: null,
    is_sample: false,
  };
}

/** The product editor, as a pop-up over the studio. Escape or Close returns to the list. */
function EditDialog({
  close,
  message,
  children,
}: {
  close: () => void;
  message: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className="studio-dialog" aria-labelledby="edit-product" onClose={close}>
      <div className="studio-dialog-head">
        <h2 id="edit-product">Edit a product</h2>
        <button type="button" className="muted" onClick={close}>
          Close
        </button>
      </div>
      <div className="studio-status" role="status">
        {message}
      </div>
      {children}
    </dialog>
  );
}
