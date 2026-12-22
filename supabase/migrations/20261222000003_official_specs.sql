-- =====================================================================
-- Official specification seed — verified 2026-12-21
-- Multilevel: UZBMB "Baholash mezoni" page (gov.uz/oz/uzbmb/sections/view/49531,
--   last updated 2026-01-26), items 11 and 12 (PDFs uploaded 2025-10-13).
-- IELTS: ielts.org Academic Writing format page; IELTS Writing Band Descriptors
--   (public version, "Updated May 2023"); British Council "How is IELTS assessed".
-- Descriptor texts for Multilevel are a faithful condensed transcription of the
-- official Uzbek wording; the full official PDF must be re-checked before Phase 5.
-- IELTS descriptor texts are NOT copied here; Phase 5 loads them from the
-- public PDF after Bobur confirms (see Doc, "Open decisions").
-- =====================================================================

insert into public.exam_specs
 (exam, task, version, effective_from, is_current, title_en, title_uz, target_level,
  word_min, word_max, word_target_note, recommended_minutes, section_minutes,
  score_scale, score_min, score_max, scoring_model, criteria, descriptors, deterministic_rules,
  source_urls, source_published, verified_at, verification_note)
values
-- ---------------- Multilevel Task 1.1 ----------------
('multilevel','ml_1_1','uzbmb-2025-10','2025-10-01',true,
 'Part 1, Task 1: informal email','1-qism, 1-topshiriq: norasmiy elektron xat','b1',
 50,null,'approximately 50 words (official: "taxminan 50 ta so''z")',null,60,
 'ml_task_0_5',0,5,'holistic_task_specific',
 '{"scored":[{"code":"ML_HOLISTIC","en":"Holistic task score","uz":"Yaxlit baho"}],
   "aspects":[{"code":"ML_TASK","uz":"Topshiriq talablari","en":"Task requirements"},
              {"code":"ML_REGISTER","uz":"Uslub talablari","en":"Register"},
              {"code":"ML_GRAMMAR","uz":"Grammatik strukturalar","en":"Grammar"},
              {"code":"ML_PUNCT_SPELL","uz":"Punktuatsiya va imlo","en":"Punctuation and spelling"},
              {"code":"ML_VOCAB","uz":"So''z boyligi","en":"Vocabulary"},
              {"code":"ML_COHESION","uz":"Bog''lovchi vositalar, yaxlit matn","en":"Cohesion"}]}',
 '{"5":{"label":"B2 yoki undan yuqori","uz":"Javob B1 darajasidan yuqori saviyada."},
   "4":{"label":"Yuqori B1","uz":"Mavzu doirasida; talablarning ko''p qismi qamrab olingan; uslubdan chetga chiqishlar kuzatiladi; oddiy grammatika xatosiz, murakkab strukturalarda xatolar; punktuatsiya/imlo asosan to''g''ri, xatolar tushunishga to''sqinlik qilmaydi; so''z boyligi yetarli; oddiy bog''lovchilar bilan yaxlit matn."},
   "3":{"label":"Quyi B1","uz":"Qisman mavzu doirasida; talablarning kamida biri qamrab olingan; uslubdan ko''pincha chetga chiqiladi; oddiy grammatika xatosiz, murakkabda xatolar; punktuatsiya/imlo asosan to''g''ri, tushunmovchilikka yo''l ochmaydi; so''z boyligi yetarli; oddiy bog''lovchilar."},
   "2":{"label":"A2","uz":"Qisman mavzu doirasida; talablarning faqat bir qismi; sodda gaplarda ko''p xato, tushunishga to''sqinlik qiladi; punktuatsiya/imloda sezilarli xatolar; so''z boyligi yetarli emas; yaxlit matn bo''lmasligi mumkin; uzunligi talab etilgan hajmning 50 foizi yoki undan kam bo''lishi mumkin."},
   "1":{"label":"A1 yoki undan past","uz":"A2 saviyasidan past; ona tilidan sezilarli foydalanilgan; ma''nosiz gaplar; butunlay mavzudan tashqari (yodlangan, ko''chirilgan, taxminiy javob)."},
   "0":{"label":"0","uz":"Topshiriqqa javob yozilmagan."}}',
 '[{"rule":"blank_response","official":true,"effect":"score=0"},
   {"rule":"word_count_at_most_25","official":false,"basis":"official band 2 says length may be <=50% of required","effect":"cap=2, flag for review"}]',
 array['https://gov.uz/oz/uzbmb/sections/view/49531',
       'https://api-portal.gov.uz/uploads/165/2025/10/13/b260e792-2fc6-630d-5bfe-399a2a0e55b6_media_.pdf',
       'https://api-portal.gov.uz/uploads/165/2025/10/13/99dfbb36-0f1d-2c70-8a4e-e1382a5f255b_media_.pdf'],
 '2025-10-13','2026-12-21',
 'Part 1 (1.1 + 1.2) ~25 min recommended within 60-min writing section. Input email 50–80 words with 3 action points; each task has a 1–2 sentence rubric naming the reader and purpose.'),

-- ---------------- Multilevel Task 1.2 ----------------
('multilevel','ml_1_2','uzbmb-2025-10','2025-10-01',true,
 'Part 1, Task 2: formal email','1-qism, 2-topshiriq: rasmiy elektron xat','b2',
 120,150,'120–150 words',null,60,
 'ml_task_0_5',0,5,'holistic_task_specific',
 '{"scored":[{"code":"ML_HOLISTIC","en":"Holistic task score","uz":"Yaxlit baho"}],
   "aspects":[{"code":"ML_TASK"},{"code":"ML_REGISTER"},{"code":"ML_GRAMMAR"},{"code":"ML_PUNCT_SPELL"},{"code":"ML_VOCAB"},{"code":"ML_COHESION"}]}',
 '{"5":{"label":"C1 yoki undan yuqori","uz":"To''liq mos; barcha talablar; uslubga to''liq mos; xilma-xil murakkab grammatika, kichik xatolar tushunishga to''sqinlik qilmaydi; punktuatsiya/imlo xatosiz; keng va xilma-xil lug''at (ba''zan noo''rin so''z bo''lishi mumkin); xilma-xil va noyob bog''lovchilar ustalik bilan."},
   "4":{"label":"Yuqori B2","uz":"Mos; barcha talablar; uslubga to''liq mos; bir qancha murakkab strukturalar to''g''ri, xatolar noto''g''ri tushunishga olib kelmaydi; kam sonli punktuatsiya/imlo xatosi; lug''at mavzuni muhokama qilish uchun yetarli; bir qancha bog''lovchilar."},
   "3":{"label":"Quyi B2","uz":"Qisman mavzu doirasida; talablarning ko''p qismi; uslubga to''liq mos kelmasligi mumkin; bir qancha murakkab strukturalar to''g''ri; kam sonli punktuatsiya/imlo xatosi; lug''at yetarli, noo''rin so''zlar tushunishni buzmaydi; bir qancha bog''lovchilar."},
   "2":{"label":"B1","uz":"Qisman mavzu doirasida; talablarning faqat bir qismi; uslubdan ko''pincha chetga chiqiladi; oddiy grammatika xatosiz, murakkabda xatolar; punktuatsiya/imlo asosan to''g''ri; lug''at yetarli; oddiy bog''lovchilar; uzunligi kam bo''lishi mumkin (25–60 so''z)."},
   "1":{"label":"A2","uz":"Qisman mavzu doirasida; talablarning faqat bir qismi; uslubga rioya etilmaydi; sodda gaplarda ko''p xato; sezilarli punktuatsiya/imlo xatolari; lug''at yetarli emas; yaxlit matn bo''lmasligi mumkin; uzunligi 24 so''z yoki undan kam bo''lishi mumkin."},
   "0":{"label":"0","uz":"A2 dan past; ma''nosiz gaplar (bir nechta so''z); butunlay mavzudan tashqari (yodlangan, ko''chirilgan, taxminiy); ona tilidan sezilarli foydalanilgan; javob yozilmagan."}}',
 '[{"rule":"blank_response","official":true,"effect":"score=0"},
   {"rule":"word_count_at_most_24","official":false,"basis":"official band 1 length note","effect":"cap=1, flag for review"},
   {"rule":"word_count_25_to_60","official":false,"basis":"official band 2 length note","effect":"cap=2, flag for review"}]',
 array['https://gov.uz/oz/uzbmb/sections/view/49531',
       'https://api-portal.gov.uz/uploads/165/2025/10/13/b260e792-2fc6-630d-5bfe-399a2a0e55b6_media_.pdf',
       'https://api-portal.gov.uz/uploads/165/2025/10/13/99dfbb36-0f1d-2c70-8a4e-e1382a5f255b_media_.pdf'],
 '2025-10-13','2026-12-21',
 'Recipient is named in the rubric and may or may not be known to the writer (manager, customer service, etc.).'),

-- ---------------- Multilevel Task 2 ----------------
('multilevel','ml_2','uzbmb-2025-10','2025-10-01',true,
 'Part 2: online publication text (blog post, forum post, magazine article)','2-qism: onlayn nashr uchun matn (blog posti, forum posti, jurnal maqolasi)','c1',
 180,200,'180–200 words',35,60,
 'ml_task_0_6',0,6,'holistic_task_specific',
 '{"scored":[{"code":"ML_HOLISTIC","en":"Holistic task score","uz":"Yaxlit baho"}],
   "aspects":[{"code":"ML_TASK"},{"code":"ML_REGISTER"},{"code":"ML_GRAMMAR"},{"code":"ML_PUNCT_SPELL"},{"code":"ML_VOCAB"},{"code":"ML_COHESION"}]}',
 '{"6":{"label":"C2","uz":"Javob C1 darajasidan yuqori saviyada."},
   "5":{"label":"C1","uz":"O''z qarashlarini aniq va ravon bayon qiladi, mavzuga muvofiq argumentlar to''liq va izchil; uslubga to''liq mos (publitsistik / ilmiy-ommabop); xilma-xil murakkab grammatika; punktuatsiya/imlo xatosiz; keng va xilma-xil lug''at; izchil, paragraf va matn tuzish qoidalariga to''liq rioya, xilma-xil va noyob bog''lovchilar."},
   "4":{"label":"Yuqori B2","uz":"Qarash aniq va ravon; aniq pozitsiya va muvofiq argumentlar, ba''zan chetga chiqish; uslubga to''liq mos; bir qancha murakkab strukturalar to''g''ri; kam sonli punktuatsiya/imlo xatosi; lug''at yetarli; mantiqiy izchillik, paragraf qoidalariga rioya."},
   "3":{"label":"Quyi B2","uz":"Asosan mos, lekin qarashni ochishda kamchilik yoki chetga chiqishlar; uslubga to''liq mos kelmasligi mumkin; bir qancha murakkab strukturalar to''g''ri; kam sonli xatolar; lug''at yetarli; paragraf qoidalariga rioya, lekin bog''lovchilar noaniq yoki noto''g''ri; javob to''liq tugallanmagan bo''lishi mumkin."},
   "2":{"label":"B1","uz":"Asosan mos, lekin qarash ochilmagan va chetga chiqishlar; uslubdan ko''pincha chetga chiqiladi; oddiy grammatika xatosiz, murakkabda xatolar; punktuatsiya/imlo asosan to''g''ri; lug''at yetarli; oddiy bog''lovchilar; uzunligi kam bo''lishi mumkin (38–90 so''z)."},
   "1":{"label":"A2","uz":"Mavzuga qisman mos, fikrlar aniq emas; uslubga rioya etilmaydi; sodda gaplarda ko''p xato; sezilarli punktuatsiya/imlo xatolari; lug''at yetarli emas; yaxlit matn bo''lmasligi mumkin; uzunligi 37 so''z yoki undan kam bo''lishi mumkin."},
   "0":{"label":"0","uz":"A2 dan past; ma''nosiz gaplar; butunlay mavzudan tashqari (yodlangan, ko''chirilgan, taxminiy); ona tilidan sezilarli foydalanilgan; javob yozilmagan."}}',
 '[{"rule":"blank_response","official":true,"effect":"score=0"},
   {"rule":"word_count_at_most_37","official":false,"basis":"official band 1 length note","effect":"cap=1, flag for review"},
   {"rule":"word_count_38_to_90","official":false,"basis":"official band 2 length note","effect":"cap=2, flag for review"}]',
 array['https://gov.uz/oz/uzbmb/sections/view/49531',
       'https://api-portal.gov.uz/uploads/165/2025/10/13/b260e792-2fc6-630d-5bfe-399a2a0e55b6_media_.pdf',
       'https://api-portal.gov.uz/uploads/165/2025/10/13/99dfbb36-0f1d-2c70-8a4e-e1382a5f255b_media_.pdf'],
 '2025-10-13','2026-12-21',
 'Prompt 30–50 words, sets context and genre and contains a statement or question to discuss. Reader not specified. ~35 min recommended.'),

-- ---------------- IELTS Academic Task 1 ----------------
('ielts_academic','ielts_t1','ielts-wbd-2023-05','2023-05-03',true,
 'IELTS Academic Writing Task 1','IELTS Academic Writing 1-topshiriq',null,
 150,null,'at least 150 words',20,60,
 'ielts_band_0_9',0,9,'analytic_4_criteria',
 '{"scored":[{"code":"TA","en":"Task Achievement","uz":"Topshiriq talablarini bajarish","weight":0.25},
             {"code":"CC","en":"Coherence and Cohesion","uz":"Mantiqiy izchillik va bog''liqlik","weight":0.25},
             {"code":"LR","en":"Lexical Resource","uz":"Lug''at boyligi va undan to''g''ri foydalanish","weight":0.25},
             {"code":"GRA","en":"Grammatical Range and Accuracy","uz":"Grammatik xilma-xillik va aniqlik","weight":0.25}],
   "task_weight_in_writing":1}',
 '{"loaded":false,"source":"IELTS Writing Band Descriptors (public version), Task 1 table, Updated May 2023","note":"Load verbatim in Phase 5 after confirmation."}',
 '[{"rule":"blank_or_other_language_or_proven_memorised","official":true,"effect":"band=0"},
   {"rule":"word_count_at_most_20","official":true,"effect":"band=1"},
   {"rule":"underlength_below_150","official":true,"effect":"penalised through descriptors (no fixed deduction published)"}]',
 array['https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing',
       'https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-writing-band-descriptors.pdf',
       'https://takeielts.britishcouncil.org/results/how-is-ielts-assessed'],
 '2023-05-03','2026-12-21',
 'Graph, table, chart or diagram (incl. process and map). 60 minutes for both tasks.'),

-- ---------------- IELTS Academic Task 2 ----------------
('ielts_academic','ielts_t2','ielts-wbd-2023-05','2023-05-03',true,
 'IELTS Academic Writing Task 2','IELTS Academic Writing 2-topshiriq',null,
 250,null,'at least 250 words',40,60,
 'ielts_band_0_9',0,9,'analytic_4_criteria',
 '{"scored":[{"code":"TR","en":"Task Response","uz":"Savolga mazmunli javob berish","weight":0.25},
             {"code":"CC","en":"Coherence and Cohesion","uz":"Mantiqiy izchillik va bog''liqlik","weight":0.25},
             {"code":"LR","en":"Lexical Resource","uz":"Lug''at boyligi va undan to''g''ri foydalanish","weight":0.25},
             {"code":"GRA","en":"Grammatical Range and Accuracy","uz":"Grammatik xilma-xillik va aniqlik","weight":0.25}],
   "task_weight_in_writing":2}',
 '{"loaded":false,"source":"IELTS Writing Band Descriptors (public version), Task 2 table, Updated May 2023","note":"Load verbatim in Phase 5 after confirmation."}',
 '[{"rule":"blank_or_other_language_or_proven_memorised","official":true,"effect":"band=0"},
   {"rule":"word_count_at_most_20","official":true,"effect":"band=1"},
   {"rule":"copied_rubric_discounted","official":true,"effect":"exclude copied prompt words from count and assessment"},
   {"rule":"underlength_below_250","official":true,"effect":"penalised through descriptors (no fixed deduction published)"}]',
 array['https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-writing',
       'https://ielts.org/cdn/ielts-downloadable-assets/ielts-guidance-and-support/ielts-guides/ielts-writing-band-descriptors.pdf',
       'https://takeielts.britishcouncil.org/results/how-is-ielts-assessed'],
 '2023-05-03','2026-12-21',
 'Task 2 contributes twice as much as Task 1 to the Writing score (ielts.org; British Council).');

-- ---------------- Multilevel writing raw (0–16) -> 0–75 (official table, spec PDF p.6) ----------------
insert into public.score_conversions (exam, section, version, raw_score, scaled_score, band_label, source_url, verified_at)
select 'multilevel', 'writing', 'uzbmb-2025-10', r, s,
       case when s >= 65 then 'C1' when s >= 51 then 'B2' when s >= 38 then 'B1' else 'below_B1' end,
       'https://api-portal.gov.uz/uploads/165/2025/10/13/99dfbb36-0f1d-2c70-8a4e-e1382a5f255b_media_.pdf',
       date '2026-12-21'
from (values
  (16.0,75),(15.5,72),(15.0,69),(14.5,67),(14.0,65),(13.5,64),(13.0,63),(12.5,62),(12.0,61),
  (11.5,59),(11.0,57),(10.5,55),(10.0,53),(9.5,51),(9.0,50),(8.5,48),(8.0,47),(7.5,45),
  (7.0,43),(6.5,41),(6.0,40),(5.5,38),(5.0,37),(4.5,35),(4.0,33),(3.5,31),(3.0,28),
  (2.5,25),(2.0,21),(1.5,17),(1.0,14),(0.5,10),(0.0,0)
) as t(r, s);

-- ---------------- Starter achievements ----------------
insert into public.achievements (code, title_en, title_uz, description_en, description_uz, rule, icon) values
 ('first_submission','First draft','Birinchi qadam','Submitted your first piece of writing.','Birinchi yozma ishingizni topshirdingiz.','{"event":"submission_submitted","count":1}','pen'),
 ('rewrite_hero','Rewrite hero','Qayta yozish ustasi','Improved a response on a second attempt.','Ikkinchi urinishda natijangizni yaxshiladingiz.','{"event":"assessment_completed","improved_over_previous":true}','refresh'),
 ('streak_7','Seven days','7 kun ketma-ket','Studied 7 days in a row.','7 kun ketma-ket shug''ullandingiz.','{"streak":7}','flame'),
 ('full_ml_mock','Full Multilevel mock','To''liq Multilevel sinovi','Finished a 60-minute Multilevel writing simulation.','60 daqiqalik Multilevel yozish sinovini tugatdingiz.','{"event":"exam_session_finished","exam":"multilevel"}','clock'),
 ('vocab_50','50 words','50 ta so''z','Marked 50 vocabulary items as known.','50 ta so''zni o''zlashtirdingiz.','{"vocab_known":50}','book');
