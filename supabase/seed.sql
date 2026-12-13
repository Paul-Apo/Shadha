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
set description_en = case when p.description_en like 'SAMPLE — placeholder description%' then 'SAMPLE — ' || s.description else p.description_en end,
    description_ar = case when p.description_ar like 'عينة — وصف تجريبي%' then 'عينة — ' || s.ar_description else p.description_ar end,
    scent_notes = case when p.scent_notes[1] like 'sample note %' then s.notes else p.scent_notes end
from (values
  ('1', 'Orange blossom with a warm amber finish.', 'زهر البرتقال مع لمسة عنبر دافئة.', array['orange blossom','amber']),
  ('2', 'Soft rosewater with a touch of cardamom.', 'ماء ورد ناعم مع لمسة هيل.', array['rosewater','cardamom']),
  ('3', 'Bold oud and smoky cedar.', 'عود قوي وخشب أرز مدخّن.', array['oud','cedar']),
  ('4', 'A strong trail of sandalwood and spice.', 'عبير قوي من الصندل والبهارات.', array['sandalwood','spice']),
  ('5', 'Jasmine wrapped in gentle musk.', 'فل مع مسك هادئ.', array['jasmine','musk']),
  ('7', 'A balance of sandalwood and rose.', 'توازن بين الصندل والورد.', array['sandalwood','rose'])
) as s(suffix,description,ar_description,notes)
where p.is_sample and p.id = ('00000000-0000-4000-b000-00000000000' || s.suffix)::uuid
  and (p.description_en like 'SAMPLE — placeholder description%'
    or p.description_ar like 'عينة — وصف تجريبي%' or p.scent_notes[1] like 'sample note %');

-- The heritage behind each kind of product: where it comes from, and how and why Emiratis use it.
-- Shown as the product's story until a maker writes their own. Keep maker edits on repeat runs.
update public.products as p
set story_en = s.en, story_ar = s.ar
from (values
  ('1', E'Dehn al oud, oud oil, is distilled from agarwood, a precious resin-filled wood from South and Southeast Asia that reached Arabia for centuries by caravan and by ship across the Indian Ocean. It is one of the rarest materials in perfumery: dozens of kilograms of wood may give only a single kilogram of oil, which is why it is often called liquid gold.\n\nIn the Emirates, a touch of oud oil is a daily ritual and a mark of respect. It is worn on the wrists, neck and clothes, often layered beneath other perfumes, and put on with special care before Friday prayers, weddings and Eid.',
   E'دهن العود زيت يُقطَّر من خشب العود، وهو خشب ثمين مشبع بالراتنج يأتي من جنوب آسيا وجنوبها الشرقي، ووصل إلى جزيرة العرب قرونًا عبر القوافل والسفن في المحيط الهندي. وهو من أندر مواد العطور في العالم، فقد لا تُعطي عشرات الكيلوغرامات من الخشب إلا كيلوغرامًا واحدًا من الزيت، ولهذا يُلقَّب كثيرًا بالذهب السائل.\n\nفي الإمارات، لمسة من دهن العود عادة يومية وعلامة احترام. يوضع على المعصمين والرقبة والثياب، وكثيرًا ما يكون أساسًا تحت العطور الأخرى، ويُتطيّب به بعناية خاصة قبل صلاة الجمعة وفي الأعراس والأعياد.'),
  ('2', E'Attar takes its name from the Arabic word for fragrance, and it is perfume without alcohol: the scent of flowers, herbs or woods held in oil, a craft that grew alongside rosewater. No single person invented it, but around the year 1000 the Persian physician Ibn Sina is often credited with refining the distillation of flower oils, and rosewater soon became prized from Persia to Arabia.\n\nIn the Gulf, attar is dabbed on the wrists, behind the ears and on clothes before prayers, visits and celebrations. Because it holds no alcohol, it sits close to the skin, and a single drop can last for hours.',
   E'كلمة «عطر» عربية الأصل وانتقلت إلى لغات كثيرة، ويُقصد بها هنا العطر الزيتي الخالي من الكحول: رائحة الزهور والأعشاب والأخشاب محفوظة في الزيت، وهي صنعة نشأت إلى جانب ماء الورد. لا يُنسب هذا العطر إلى مخترع واحد، لكن الطبيب ابن سينا يُنسب إليه في الغالب، نحو عام ألف للميلاد، تطوير تقطير زيوت الزهور، فصار ماء الورد عزيزًا من بلاد فارس إلى جزيرة العرب.\n\nفي الخليج، يوضع العطر على المعصمين وخلف الأذنين وعلى الثياب قبل الصلاة والزيارات والمناسبات. ولأنه بلا كحول، يبقى قريبًا من البشرة، وقد تدوم قطرة واحدة منه ساعات.'),
  ('3', E'Long before perfume came in bottles, Arabia scented its homes with smoke, and frankincense from southern Arabia travelled by camel caravan across the peninsula for well over two thousand years. No one person invented bakhoor. It grew out of that ancient incense trade, and in the Emirates it came to mean chips of fragrant oud wood soaked in perfumed oils, warmed slowly over charcoal in a burner called a mabkhara.\n\nFor Emiratis, bakhoor is the scent of welcome. Hosts light it before guests arrive and pass the mabkhara around the majlis, so each guest can draw the smoke over their clothes and hair. It fills the house on Fridays, at Eid and at weddings, and an old Gulf saying, "after the oud, no more sitting", makes it the gentle last courtesy of a visit.',
   E'قبل أن يُعبّأ العطر في القوارير، كانت بيوت جزيرة العرب تتعطّر بالدخان، وظلّ اللبان يُحمَل من جنوب الجزيرة على ظهور قوافل الإبل لأكثر من ألفي عام. لا يُنسب البخور إلى مخترع واحد، فقد نشأ من تجارة البخور القديمة تلك، وصار في الإمارات يعني قطعًا من خشب العود العطري تُنقع في الزيوت العطرية، ثم توضع على الجمر في المبخرة لتفوح على مهل.\n\nالبخور عند الإماراتيين رائحة الترحيب. يُشعله أهل البيت قبل وصول الضيوف، وتدور المبخرة في المجلس ليُطيّب كل ضيف ثيابه وشعره بدخانها. ويملأ البيت أيام الجمعة وفي الأعياد والأعراس، ويقول المثل الخليجي القديم: "بعد العود ما في قعود"، فيكون البخور آخر لفتة كرم في الزيارة.'),
  ('4', E'Dukhoon is the Emirates'' homemade incense: fine oud powder kneaded with sugar, musk and fragrant oils, pressed into small discs and left to dry. There is no single founder. Each family kept its own recipe, passed from grandmothers and mothers to daughters, and some women became known across their neighbourhood for the quality of their dukhoon.\n\nOn charcoal, dukhoon gives a richer, sweeter smoke than plain wood. Women used it to perfume their clothes, hair and homes, and it accompanied weddings, Eid and other celebrations. Dukhoon-making is counted among the UAE''s traditional crafts, and many Emirati women still make their own at home.',
   E'الدخون هو بخور الإمارات المنزلي: مسحوق عود ناعم يُعجن بالسكر والمسك والزيوت العطرية، ثم يُشكَّل أقراصًا صغيرة ويُترك حتى يجف. لا مؤسس واحد للدخون، فلكل عائلة وصفتها الخاصة التي تنتقل من الجدّات والأمهات إلى البنات، وقد اشتهرت بعض النساء في أحيائهن بجودة دخونهن.\n\nعلى الجمر، يُعطي الدخون دخانًا أغنى وأحلى من الخشب وحده. وكانت النساء يُعطّرن به ثيابهن وشعورهن وبيوتهن، ورافق الأعراس والأعياد وسائر المناسبات. وتُعدّ صناعة الدخون من الحِرف التقليدية في الإمارات، وما زالت كثير من الإماراتيات يصنعنه في بيوتهن.'),
  ('5', E'Mukhammariyya is a rich perfumed blend that Emirati women made by hand from oud, musk, saffron, amber and rose. Unlike bakhoor, it is not burned: it is worn on the hair and body, and its scent lasts so long that a little goes a long way.\n\nGrandmothers perfumed their daughters'' hair with mukhammariyya, saffron and mahlab, and the fragrance stayed until the next wash. It was kept above all for weddings and Eid, and it is still part of preparing a bride in many Emirati families, a scent that ties each new celebration to the ones before it.',
   E'المخمرية خلطة عطرية غنية كانت الإماراتيات يصنعنها بأيديهن من العود والمسك والزعفران والعنبر والورد. وهي بخلاف البخور لا تُحرق، بل توضع على الشعر والجسم، ورائحتها تدوم طويلًا حتى إن القليل منها يكفي.\n\nكانت الجدّات يُعطّرن شعور بناتهن بالمخمرية والزعفران والمحلب، فتبقى الرائحة حتى الغسلة التالية. وكانت تُخصّ قبل كل شيء بالأعراس والأعياد، وما زالت جزءًا من تجهيز العروس في كثير من العائلات الإماراتية، عطرًا يصل كل فرحة جديدة بما سبقها.'),
  ('6', E'Dehn al oud, oud oil, is distilled from agarwood, a precious resin-filled wood from South and Southeast Asia that reached Arabia for centuries by caravan and by ship across the Indian Ocean. It is one of the rarest materials in perfumery: dozens of kilograms of wood may give only a single kilogram of oil, which is why it is often called liquid gold.\n\nIn the Emirates, a touch of oud oil is a daily ritual and a mark of respect. It is worn on the wrists, neck and clothes, often layered beneath other perfumes, and put on with special care before Friday prayers, weddings and Eid.',
   E'دهن العود زيت يُقطَّر من خشب العود، وهو خشب ثمين مشبع بالراتنج يأتي من جنوب آسيا وجنوبها الشرقي، ووصل إلى جزيرة العرب قرونًا عبر القوافل والسفن في المحيط الهندي. وهو من أندر مواد العطور في العالم، فقد لا تُعطي عشرات الكيلوغرامات من الخشب إلا كيلوغرامًا واحدًا من الزيت، ولهذا يُلقَّب كثيرًا بالذهب السائل.\n\nفي الإمارات، لمسة من دهن العود عادة يومية وعلامة احترام. يوضع على المعصمين والرقبة والثياب، وكثيرًا ما يكون أساسًا تحت العطور الأخرى، ويُتطيّب به بعناية خاصة قبل صلاة الجمعة وفي الأعراس والأعياد.'),
  ('7', E'In an Emirati home, the scent of bakhoor often reaches a guest before the host does. Bakhoor is made by soaking chips or dust of oud wood in perfume oils such as rose, jasmine and musk, then leaving them to rest until the wood has drunk the scent in. A single piece on hot charcoal releases a slow, sweet smoke.\n\nFamilies light it to freshen the majlis before visitors, to perfume clothes and abayas held over the burner, and to mark special days such as Eid and weddings. Recipes and favourite blends pass from one generation to the next, which is why every family''s bakhoor smells a little different.',
   E'في البيت الإماراتي، كثيرًا ما تصل رائحة البخور إلى الضيف قبل أن يصل إليه صاحب البيت. يُصنع البخور بنقع قطع خشب العود أو بُرادته في زيوت عطرية كالورد والياسمين والمسك، ثم يُترك حتى يتشرّب الخشب العطر. وقطعة واحدة على جمر حار تُطلق دخانًا حلوًا هادئًا.\n\nتُشعله العائلات لتطييب المجلس قبل الزوار، ولتعطير الثياب والعباءات فوق المبخرة، وللاحتفاء بالمناسبات كالأعياد والأعراس. وتتوارث الأجيال الوصفات والخلطات المفضّلة، ولهذا يختلف بخور كل عائلة قليلًا عن غيرها.'),
  ('8', E'Emirati crafts grew out of desert and coastal life, where nearly everything a family used was made by hand from what was close by: palm fronds, goat and camel hair, cotton and metal thread. Women wove Al Sadu, the bold Bedouin weaving used for tents, rugs and camel saddle bags, and stitched Al Talli, a fine braided trim of coloured and metallic threads that edges traditional dresses.\n\nPalm fronds became baskets, mats and food covers through khoos weaving. Each piece carried the skill of the hands that made it, and UNESCO has recognised Al Sadu (in 2011) and Al Talli (in 2022) as heritage of the UAE worth safeguarding.',
   E'نشأت الحِرف الإماراتية من حياة البادية والساحل، حيث كانت العائلة تصنع بيديها كل ما تحتاجه تقريبًا مما حولها: سعف النخيل، وشعر الماعز والإبل، والقطن والخيوط المعدنية. نسجت النساء السدو، وهو نسيج البادية بألوانه الجريئة الذي صُنعت منه الخيام والبُسط وأخراج الإبل، وطرّزن التلي، وهو شريط مضفور دقيق من الخيوط الملوّنة والمعدنية يزيّن أطراف الثياب التقليدية.\n\nومن سعف النخيل صُنعت السلال والحُصر وأغطية الطعام بحرفة الخوص. وحملت كل قطعة مهارة اليد التي صنعتها، وقد أدرجت اليونسكو السدو (عام 2011) والتلي (عام 2022) تراثًا إماراتيًا يستحق الصون.')
) as s(suffix, en, ar)
where p.is_sample and p.id = ('00000000-0000-4000-b000-00000000000' || s.suffix)::uuid
  and p.story_en = '' and p.story_ar = '';
