\set ON_ERROR_STOP 0
\pset footer off
-- users
insert into auth.users values
 ('11111111-1111-1111-1111-111111111111','a@x.uz','{"full_name":"Aziza","target_exam":"multilevel"}'),
 ('22222222-2222-2222-2222-222222222222','b@x.uz','{"full_name":"Bekzod"}'),
 ('33333333-3333-3333-3333-333333333333','t@x.uz','{"full_name":"Teacher"}');
update public.profiles set role='teacher' where id='33333333-3333-3333-3333-333333333333';
select 'profiles auto-created' as t, count(*) from public.profiles;
-- content
insert into public.questions (id, exam, task, spec_version, question_type, topic, instruction_en, instruction_uz, status)
values ('aaaaaaaa-0000-0000-0000-000000000001','multilevel','ml_1_2','uzbmb-2025-10','complaint','travel','Write to the club manager.','Klub menejeriga yozing.','published'),
       ('aaaaaaaa-0000-0000-0000-000000000002','multilevel','ml_2','uzbmb-2025-10','blog_post','work','Draft q','Qoralama','draft');
insert into public.exercises (id, type, tier, title_en, title_uz, instructions_en, instructions_uz, learning_objective_en, learning_objective_uz, status)
values ('eeeeeeee-0000-0000-0000-000000000001','gap_fill','foundation','Articles','Artikllar','Fill','To''ldiring','Use a/an/the','a/an/the','published');
insert into public.exercise_items (id, exercise_id, position, prompt) values ('ffffffff-0000-0000-0000-000000000001','eeeeeeee-0000-0000-0000-000000000001',1,'{"stem":"She is ___ engineer."}');
insert into public.exercise_item_keys values ('ffffffff-0000-0000-0000-000000000001','{"accept":["an"]}','an before vowel sound','unli tovush oldidan an','exact');

-- ===== as learner A =====
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false), set_config('request.jwt.claim.role','authenticated',false);
select 'A sees published questions only' as t, count(*) from public.questions;
select 'A sees exercise item' as t, count(*) from public.exercise_items;
select 'A sees keys (expect error or 0)' as t, count(*) from public.exercise_item_keys;
update public.profiles set role='admin' where id=auth.uid();  -- expect error
insert into public.writing_submissions (id,user_id,question_id,exam,task,mode,text,word_count)
 values ('bbbbbbbb-0000-0000-0000-000000000001',auth.uid(),'aaaaaaaa-0000-0000-0000-000000000001','multilevel','ml_1_2','examiner','Dear Sir, I am writing to complain.',7);
update public.writing_submissions set text = text || ' More.', status='submitted' where id='bbbbbbbb-0000-0000-0000-000000000001';
select 'A submitted' as t, status, submitted_at is not null as has_time from public.writing_submissions;
update public.writing_submissions set text='changed' where id='bbbbbbbb-0000-0000-0000-000000000001';
select 'A text after edit attempt' as t, text from public.writing_submissions;
insert into public.assessment_results (submission_id,user_id,engine,spec_version,engine_version,model_id,score_scale,overall_score)
 values ('bbbbbbbb-0000-0000-0000-000000000001',auth.uid(),'ml_1_2','uzbmb-2025-10','x','m','ml_task_0_5',5); -- expect RLS error
insert into public.writing_submissions (user_id,exam,task,mode,status) values ('22222222-2222-2222-2222-222222222222','multilevel','ml_2','examiner','draft'); -- expect error
reset role;

-- ===== server (service_role) writes assessment =====
set role service_role; select set_config('request.jwt.claim.role','service_role',false), set_config('request.jwt.claim.sub','',false);
update public.writing_submissions set status='assessed' where id='bbbbbbbb-0000-0000-0000-000000000001';
insert into public.assessment_results (id,submission_id,user_id,engine,spec_version,engine_version,model_id,status,score_scale,overall_score,rater_scores)
 values ('cccccccc-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','ml_1_2','uzbmb-2025-10','ml_1_2@0.1.0','claude-opus-5-5','completed','ml_task_0_5',3.5,'{3,4}');
insert into public.criterion_scores (assessment_id,user_id,engine,criterion,is_scored,score,max_score,justification_en,justification_uz)
 values ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','ml_1_2','ML_HOLISTIC',true,3.5,5,'j','j'),
        ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','ml_1_2','ML_REGISTER',false,null,null,'j','j');
insert into public.criterion_scores (assessment_id,user_id,engine,criterion,is_scored,score,max_score,justification_en,justification_uz)
 values ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','ml_1_2','ML_VOCAB',true,7,5,'j','j'); -- expect check error
insert into public.sentence_corrections (assessment_id,user_id,sentence_index,original,corrected,kind,category,problem_en,explanation_uz)
 values ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',1,'I am agree','I agree','error','grammar','agree is a verb','agree fe''l'),
        ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',2,'a information','information','error','article','uncountable','sanalmaydigan'),
        ('cccccccc-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111',3,'very big','substantial','advanced_alternative','word_choice','alt','muqobil');
select 'weakness rollup' as t, category, occurrences from public.grammar_weaknesses order by 2;
select 'streak d1' as t, current_streak from public.touch_daily_streak('11111111-1111-1111-1111-111111111111','2026-12-20');
select 'streak d2' as t, current_streak from public.touch_daily_streak('11111111-1111-1111-1111-111111111111','2026-12-21');
select 'streak gap' as t, current_streak, longest_streak from public.touch_daily_streak('11111111-1111-1111-1111-111111111111','2026-12-25');
reset role;

-- ===== as learner B =====
set role authenticated; select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false), set_config('request.jwt.claim.role','authenticated',false);
select 'B sees A submissions (expect 0)' as t, count(*) from public.writing_submissions;
select 'B sees A assessments (expect 0)' as t, count(*) from public.assessment_results;
select 'B sees A corrections (expect 0)' as t, count(*) from public.sentence_corrections;
select 'B sees profiles (expect 1)' as t, count(*) from public.profiles;
select 'B touch streak (expect permission error)' as t, current_streak from public.touch_daily_streak('22222222-2222-2222-2222-222222222222','2026-12-21');
reset role;

-- ===== as A again: reads results, history view, export =====
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false), set_config('request.jwt.claim.role','authenticated',false);
select 'A reads assessment' as t, overall_score, rater_scores from public.assessment_results;
select 'A history view' as t, task, criterion, score from public.v_criterion_history;
select 'A export keys' as t, (select count(*) from jsonb_object_keys(public.export_my_data()));
select 'A export submissions' as t, jsonb_array_length(public.export_my_data()->'submissions');
select 'ML 12.5 ->' as t, * from public.ml_writing_scaled(12.5);
select 'ML 14 ->' as t, * from public.ml_writing_scaled(14);
select 'ML 5.5 ->' as t, * from public.ml_writing_scaled(5.5);
select 'IELTS round' as t, public.ielts_round(6.125) r1, public.ielts_round(6.25) r2, public.ielts_round(6.75) r3, public.ielts_round((6 + 2*6.5)/3.0) r4;
reset role;

-- ===== teacher class view =====
set role service_role; select set_config('request.jwt.claim.role','service_role',false);
insert into public.classes (id, teacher_id, name) values ('dddddddd-0000-0000-0000-000000000001','33333333-3333-3333-3333-333333333333','209');
insert into public.class_members values ('dddddddd-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111');
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false), set_config('request.jwt.claim.role','authenticated',false);
select 'teacher before opt-in (expect 0)' as t, count(*) from public.writing_submissions;
reset role;
update public.user_preferences set share_with_teacher = true where user_id='11111111-1111-1111-1111-111111111111';
set role authenticated; select set_config('request.jwt.claim.sub','33333333-3333-3333-3333-333333333333',false);
select 'teacher after opt-in (expect 1)' as t, count(*) from public.writing_submissions;
select 'teacher sees class members' as t, count(*) from public.class_members;
reset role;
set role authenticated; select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false);
select 'student sees own class' as t, count(*) from public.classes;
reset role;

-- ===== anon =====
set role anon; select set_config('request.jwt.claim.sub','',false), set_config('request.jwt.claim.role','anon',false);
select 'anon questions (expect permission error)' as t, count(*) from public.questions;
reset role;

-- ===== account deletion cascade =====
delete from auth.users where id='11111111-1111-1111-1111-111111111111';
select 'after delete: subs/assess/corr/weak/streak' as t,
  (select count(*) from public.writing_submissions),(select count(*) from public.assessment_results),
  (select count(*) from public.sentence_corrections),(select count(*) from public.grammar_weaknesses),
  (select count(*) from public.daily_streaks);
