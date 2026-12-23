-- Listening Academy (WriteRight), part 4: categories, badges and the media bucket.

insert into public.listening_categories (slug, name, description, icon, sort) values
  ('everyday-english', 'Everyday English', 'Short situations from daily life: shops, cafés, phones and plans.', '☕', 1),
  ('conversations', 'Real-Life Conversations', 'Two or more people talking naturally about real things.', '💬', 2),
  ('short-stories', 'Short Stories', 'Stories with a beginning, a twist and an end.', '📖', 3),
  ('interesting-facts', 'Interesting Facts', 'Surprising facts explained in a few minutes.', '💡', 4),
  ('science-technology', 'Science and Technology', 'Discoveries, inventions and how things work.', '🔬', 5),
  ('psychology', 'Psychology', 'How we think, feel, decide and remember.', '🧠', 6),
  ('education', 'Education', 'Schools, universities and ways of learning.', '🎓', 7),
  ('history', 'History', 'People and events that shaped the world.', '🏛️', 8),
  ('geography', 'Geography', 'Places, maps, climates and landscapes.', '🗺️', 9),
  ('nature-environment', 'Nature and Environment', 'Wildlife, climate and looking after the planet.', '🌿', 10),
  ('culture-traditions', 'Culture and Traditions', 'Festivals, food, customs and identity.', '🎎', 11),
  ('travel', 'Travel', 'Journeys, tourism and getting around.', '✈️', 12),
  ('health-lifestyle', 'Health and Lifestyle', 'Sleep, food, sport and wellbeing.', '🍎', 13),
  ('business-english', 'Business English', 'Meetings, negotiations, emails and workplace talk.', '💼', 14),
  ('news', 'News and Current Affairs', 'News-style reports written for learners.', '📰', 15),
  ('interviews', 'Interviews', 'Questions and answers with interesting people.', '🎙️', 16),
  ('podcasts', 'Podcasts', 'Relaxed talk shows on one topic.', '🎧', 17),
  ('documentaries', 'Documentaries', 'Narrated, information-rich programmes.', '🎬', 18),
  ('academic-lectures', 'Academic Lectures', 'University-style talks for note-taking practice.', '🏫', 19),
  ('debates', 'Debates and Discussions', 'People arguing for and against an idea.', '⚖️', 20),
  ('ielts', 'IELTS Listening', 'IELTS-style practice. Not official IELTS material.', '📝', 21),
  ('cambridge', 'Cambridge Listening', 'Cambridge-style practice. Not official Cambridge papers.', '🎯', 22),
  ('american-english', 'American English', 'Speakers with American accents.', '🇺🇸', 23),
  ('british-english', 'British English', 'Speakers with British accents.', '🇬🇧', 24),
  ('international-accents', 'International English Accents', 'English as it is spoken around the world.', '🌍', 25)
on conflict (slug) do nothing;

insert into public.listening_badges (code, name, description, icon, sort) values
  ('first_listening', 'First Listening', 'Finish your first listening lesson.', '🎧', 1),
  ('ten_lessons', '10 Lessons Completed', 'Finish 10 different lessons.', '🔟', 2),
  ('listening_explorer', 'Listening Explorer', 'Finish lessons in 5 different categories.', '🧭', 3),
  ('vocabulary_master', 'Vocabulary Master', 'Move 25 saved words into box 3 or higher.', '📚', 4),
  ('dictation_expert', 'Dictation Expert', 'Score 80% or more on 3 dictation lessons.', '✍️', 5),
  ('accent_explorer', 'Accent Explorer', 'Finish lessons with 2 different accents.', '🌍', 6),
  ('academic_listener', 'Academic Listener', 'Score 70% or more on 3 lectures.', '🎓', 7),
  ('weekly_champion', 'Weekly Champion', 'Earn the most points among students in a week.', '🏆', 8),
  ('streak_30', '30-Day Streak', 'Listen on 30 days in a row.', '🔥', 9)
on conflict (code) do nothing;

-- Uploaded audio and video. Public files (lessons are original or licensed content);
-- only teachers and admins can upload, replace or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listening-media', 'listening-media', true, 52428800,
        array['audio/mpeg','audio/mp3','audio/wav','audio/x-wav','audio/wave','audio/mp4','audio/x-m4a','audio/m4a','video/mp4','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy listening_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'listening-media' and public.listening_is_staff());
create policy listening_media_update on storage.objects for update to authenticated
  using (bucket_id = 'listening-media' and public.listening_is_staff()) with check (bucket_id = 'listening-media' and public.listening_is_staff());
create policy listening_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'listening-media' and public.listening_is_staff());
