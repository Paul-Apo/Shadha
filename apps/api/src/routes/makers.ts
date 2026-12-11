import { idParamsSchema, langQuerySchema, type MakerProfile } from "@shada/shared";
import { Router } from "express";
import type { Db } from "../db/client.js";
import { getMaker, getPublicContacts } from "../db/repositories/index.js";
import { notFound } from "../http/errors.js";

export function makersRouter(db: Db): Router {
  const router = Router();

  router.get("/makers/:id", async (req, res) => {
    const params = idParamsSchema.safeParse(req.params);
    if (!params.success) throw notFound("Maker not found");
    const { lang } = langQuerySchema.parse(req.query);

    const maker = await getMaker(db, params.data.id, lang);
    if (!maker) throw notFound("Maker not found");

    // The kiosk screen only ever gets contacts the maker switched on for it.
    const contacts = await getPublicContacts(db, maker.id, "screen");
    const profile: MakerProfile = { ...maker, contacts };
    res.json(profile);
  });

  return router;
}
