-- SAMPLE data for local development and tests. Every maker, product and
-- contact here is fictional. Never add real maker data to this file.
--
-- Occasions use the SAMPLE values "gift" and "home" so the kiosk's suggestion
-- chips have something to find.
--
-- Contacts use the placeholder number +971500000000 and the handle
-- @sample_maker, with a mix of consent states so the filtering can be tested:
--   Maker A: WhatsApp on screen + recap (consented); Instagram on recap only (consented)
--   Maker B: WhatsApp switched on for both places but NO consent -> must stay hidden
--   Maker C: Instagram consented but switched off; WhatsApp off with no consent -> both hidden

insert into public.makers
  (id, slug, display_name_en, display_name_ar, bio_en, bio_ar, story_en, story_ar, stall_label, is_sample)
values
  ('00000000-0000-4000-a000-00000000000a', 'sample-maker-a', 'Sample Maker A', 'صانع تجريبي أ',
   'SAMPLE — placeholder bio for Sample Maker A.', 'عينة — نبذة تجريبية للصانع أ.',
   'SAMPLE — placeholder story for Sample Maker A.', 'عينة — قصة تجريبية للصانع أ.',
   'Stall A (sample)', true),
  ('00000000-0000-4000-a000-00000000000b', 'sample-maker-b', 'Sample Maker B', 'صانع تجريبي ب',
   'SAMPLE — placeholder bio for Sample Maker B.', 'عينة — نبذة تجريبية للصانع ب.',
   'SAMPLE — placeholder story for Sample Maker B.', 'عينة — قصة تجريبية للصانع ب.',
   'Stall B (sample)', true),
  ('00000000-0000-4000-a000-00000000000c', 'sample-maker-c', 'Sample Maker C', 'صانع تجريبي ج',
   'SAMPLE — placeholder bio for Sample Maker C.', 'عينة — نبذة تجريبية للصانع ج.',
   'SAMPLE — placeholder story for Sample Maker C.', 'عينة — قصة تجريبية للصانع ج.',
   'Stall C (sample)', true);

insert into public.maker_contacts
  (maker_id, channel, value, label, show_on_screen, show_on_recap, consent_at)
values
  ('00000000-0000-4000-a000-00000000000a', 'whatsapp', '+971500000000', 'WhatsApp (sample)', true, true, '2026-12-11T09:00:00+00'),
  ('00000000-0000-4000-a000-00000000000a', 'instagram', '@sample_maker', 'Instagram (sample)', false, true, '2026-12-11T09:00:00+00'),
  ('00000000-0000-4000-a000-00000000000b', 'whatsapp', '+971500000000', 'WhatsApp (sample)', true, true, null),
  ('00000000-0000-4000-a000-00000000000c', 'instagram', '@sample_maker', 'Instagram (sample)', false, false, '2026-12-11T09:00:00+00'),
  ('00000000-0000-4000-a000-00000000000c', 'whatsapp', '+971500000000', 'WhatsApp (sample)', false, false, null);

insert into public.products
  (id, maker_id, name_en, name_ar, category, description_en, description_ar,
   how_to_use_en, how_to_use_ar, scent_notes, strength, occasions, price_aed, size_label,
   in_stock, story_en, story_ar, approved_at, is_sample)
values
  -- Maker A
  ('00000000-0000-4000-b000-000000000001', '00000000-0000-4000-a000-00000000000a',
   'Sample Perfume Oil 1', 'دهن عطر تجريبي ١', 'perfume_oil',
   'SAMPLE — placeholder description of a perfume oil.', 'عينة — وصف تجريبي لدهن عطر.',
   'SAMPLE — placeholder usage instructions.', 'عينة — طريقة استخدام تجريبية.',
   '{"sample note 1","sample note 2"}', 'medium', '{"gift"}', 120.00, '12 ml',
   true, '', '', '2026-12-11T09:00:00+00', true),
  ('00000000-0000-4000-b000-000000000002', '00000000-0000-4000-a000-00000000000a',
   'Sample Attar', 'عطر تجريبي', 'attar',
   'SAMPLE — placeholder description of an attar.', 'عينة — وصف تجريبي لعطر.',
   'SAMPLE — placeholder usage instructions.', 'عينة — طريقة استخدام تجريبية.',
   '{"sample note 1"}', 'soft', '{"gift"}', 85.00, '6 ml',
   true, '', '', '2026-12-11T09:00:00+00', true),
  ('00000000-0000-4000-b000-000000000003', '00000000-0000-4000-a000-00000000000a',
   'Sample Bakhoor 1', 'بخور تجريبي ١', 'bakhoor',
   'SAMPLE — placeholder description of bakhoor.', 'عينة — وصف تجريبي لبخور.',
   'SAMPLE — placeholder usage instructions.', 'عينة — طريقة استخدام تجريبية.',
   '{"sample note 1","sample note 3"}', 'strong', '{"home"}', 60.00, '50 g',
   true, '', '', '2026-12-11T09:00:00+00', true),
  -- Maker B
  ('00000000-0000-4000-b000-000000000004', '00000000-0000-4000-a000-00000000000b',
   'Sample Dukhoon', 'دخون تجريبي', 'dukhoon',
   'SAMPLE — placeholder description of dukhoon.', 'عينة — وصف تجريبي لدخون.',
   'SAMPLE — placeholder usage instructions.', 'عينة — طريقة استخدام تجريبية.',
   '{"sample note 2"}', 'strong', '{"home"}', 95.00, '100 g',
   true, '', '', '2026-12-11T09:00:00+00', true),
  ('00000000-0000-4000-b000-000000000005', '00000000-0000-4000-a000-00000000000b',
   'Sample Mukhammariyya', 'مخمرية تجريبية', 'mukhammariyya',
   'SAMPLE — placeholder description of mukhammariyya.', 'عينة — وصف تجريبي لمخمرية.',
   'SAMPLE — placeholder usage instructions.', 'عينة — طريقة استخدام تجريبية.',
   '{"sample note 1","sample note 2"}', 'medium', '{"gift","home"}', 150.00, '30 g',
   true, '', '', '2026-12-11T09:00:00+00', true),
  ('00000000-0000-4000-b000-000000000006', '00000000-0000-4000-a000-00000000000b',
   'Sample Perfume Oil 2', 'دهن عطر تجريبي ٢', 'perfume_oil',
   'SAMPLE — placeholder description of a perfume oil.', 'عينة — وصف تجريبي لدهن عطر.',
   'SAMPLE — placeholder usage instructions.', 'عينة — طريقة استخدام تجريبية.',
   '{"sample note 3"}', 'soft', '{}', 180.00, '12 ml',
   false, '', '', null, true),
  -- Maker C
  ('00000000-0000-4000-b000-000000000007', '00000000-0000-4000-a000-00000000000c',
   'Sample Bakhoor 2', 'بخور تجريبي ٢', 'bakhoor',
   'SAMPLE — placeholder description of bakhoor.', 'عينة — وصف تجريبي لبخور.',
   'SAMPLE — placeholder usage instructions.', 'عينة — طريقة استخدام تجريبية.',
   '{"sample note 2","sample note 3"}', 'medium', '{"home"}', 70.00, '50 g',
   true, '', '', '2026-12-11T09:00:00+00', true),
  ('00000000-0000-4000-b000-000000000008', '00000000-0000-4000-a000-00000000000c',
   'Sample Craft Item', 'قطعة حرفية تجريبية', 'craft',
   'SAMPLE — placeholder description of a craft item.', 'عينة — وصف تجريبي لقطعة حرفية.',
   'SAMPLE — placeholder care instructions.', 'عينة — طريقة عناية تجريبية.',
   '{}', null, '{"gift"}', 45.00, 'One size',
   true, '', '', '2026-12-11T09:00:00+00', true);

insert into public.product_faq
  (product_id, question_en, question_ar, answer_en, answer_ar, approved_at)
values
  ('00000000-0000-4000-b000-000000000001',
   'SAMPLE — placeholder question?', 'عينة — سؤال تجريبي؟',
   'SAMPLE — placeholder answer.', 'عينة — إجابة تجريبية.', '2026-12-11T09:00:00+00'),
  ('00000000-0000-4000-b000-000000000004',
   'SAMPLE — placeholder question?', 'عينة — سؤال تجريبي؟',
   'SAMPLE — placeholder answer (not yet approved).', 'عينة — إجابة تجريبية (غير معتمدة).', null);

-- SAMPLE highlights only. Keep existing maker edits on repeat runs.
update public.products p
set featured = true, featured_note_en = sample.en, featured_note_ar = sample.ar
from (values
 ('00000000-0000-4000-b000-000000000002'::uuid, 'SAMPLE — A soft scent for gifting', 'عينة — عطر ناعم للإهداء'),
 ('00000000-0000-4000-b000-000000000003'::uuid, 'SAMPLE — Strong bakhoor for the home', 'عينة — بخور قوي للبيت')
) as sample(id, en, ar)
where p.id = sample.id and p.is_sample and p.featured_note_en is null and p.featured_note_ar is null;
-- Fictional SAMPLE copy only. Keep maker edits, including notes, intact on repeat runs.
update public.products as p
set story_en = case when p.story_en = '' then s.en else p.story_en end,
    story_ar = case when p.story_ar = '' then s.ar else p.story_ar end,
    description_en = case when p.description_en like 'SAMPLE — placeholder description%' then 'SAMPLE — ' || s.description else p.description_en end,
    description_ar = case when p.description_ar like 'عينة — وصف تجريبي%' then 'عينة — ' || s.ar_description else p.description_ar end,
    scent_notes = case when p.scent_notes[1] like 'sample note %' then s.notes else p.scent_notes end
from (values
  ('1', 'The maker imagined an orange tree in a courtyard, its white blossoms lit by the last sun of the day.', 'تخيّل الصانع شجرة برتقال في حوش البيت، وآخر شعاع للشمس ينور زهرها الأبيض.', 'Orange blossom with a warm amber finish.', 'زهر البرتقال مع لمسة عنبر دافئة.', array['orange blossom','amber']),
  ('2', 'The maker wanted to bottle that little cloud of rosewater when you open a box of Eid sweets.', 'حاول الصانع يحبس في هالزجاجة نفحة ماء الورد يوم تفتح علبة حلاوة العيد.', 'Soft rosewater with a touch of cardamom.', 'ماء ورد ناعم مع لمسة هيل.', array['rosewater','cardamom']),
  ('3', 'The maker pictured a guest arriving at the door and catching the scent of oud before the first hello.', 'تخيّل الصانع ضيف عند الباب توصله ريحة العود قبل أول هلا.', 'Bold oud and smoky cedar.', 'عود قوي وخشب أرز مدخّن.', array['oud','cedar']),
  ('4', 'The maker took inspiration from the last glowing embers after an evening of stories under the stars.', 'استلهم الصانع هالدخون من آخر جمرة تلمع بعد ليلة سوالف تحت النجوم.', 'A strong trail of sandalwood and spice.', 'عبير قوي من الصندل والبهارات.', array['sandalwood','spice']),
  ('5', 'A sprig of jasmine tucked into a ribbon gave the maker the idea for this scent.', 'غصن فل صغير مربوط بشريطة ألهم الصانع بهالعطر.', 'Jasmine wrapped in gentle musk.', 'فل مع مسك هادئ.', array['jasmine','musk']),
  ('7', 'The maker imagined a breeze carrying the scent of the garden through an open majlis window.', 'تخيّل الصانع نسمة تحمل ريحة الحديقة من دريشة المجلس المفتوحة.', 'A balance of sandalwood and rose.', 'توازن بين الصندل والورد.', array['sandalwood','rose'])
) as s(suffix,en,ar,description,ar_description,notes)
where p.is_sample and p.id = ('00000000-0000-4000-b000-00000000000' || s.suffix)::uuid
  and (p.story_en = '' or p.story_ar = '' or p.description_en like 'SAMPLE — placeholder description%'
    or p.description_ar like 'عينة — وصف تجريبي%' or p.scent_notes[1] like 'sample note %');
