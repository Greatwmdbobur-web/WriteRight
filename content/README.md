# Writing Academy — curriculum content

Phase 2 content. Source of truth is the YAML in this folder; everything else is generated.

## Layout
- `curriculum-map.yaml` — all 37 lessons across the five tasks, each marked `written` or `planned`.
- `lessons/*.yaml` — one file per lesson (37: 14 Multilevel, 23 IELTS).
- `questions/multilevel-sets.yaml` — original Multilevel Part 1 sets (input email + 1.1 and 1.2 tasks) and Part 2 prompts.
- `questions/ielts-questions.yaml` — original IELTS questions. **All Task 1 datasets are fictional** and labelled `fictional: true`.
- `build/curriculum.json` — normalised copy produced by the build (do not edit).

## Lesson format
Top level: `slug, exam, task, unit_code, sort_order, title_en, title_uz, question_type, tier, cefr_target,
estimated_minutes, spec_version, last_verified_at, sources[{title,url}], objectives[{en,uz}], body[], exercises[]`.

`body` blocks: `explanation` (heading_en/uz, en, uz), `example` (level, label_en/uz, text, note_en/uz),
`table` (heading_en/uz, columns_en/uz, rows[{en:[], uz:[]}]), `phrase_bank` (groups[{name_en, name_uz, rows[{en, uz, note_uz}]}]),
`common_mistake` (wrong, right, why_en, why_uz), `examiner_note` (en, uz), `checklist` (items), `tip`.

`exercises`: `type` (one of the 12 `exercise_type` values), `tier`, `cefr_target`, `skill_tags`, `error_categories`
(values of the `error_category` enum only), titles, instructions, learning objectives, optional `time_limit_seconds`,
and `items[{prompt, answer, grading, explanation_en, explanation_uz}]`.
- `grading`: `exact`, `any_of`, `ordered` or `ai_rubric`.
- multiple choice: `prompt.options` + `answer.accept` (indices; `prompt.multi: true` for several answers).
- drag and drop: `prompt.buckets`, `prompt.cards`, `answer.buckets` (lists of card indices).
- ordering: `prompt.parts`, `answer.order`.
- matching: `prompt.pairs_left` + `prompt.options`, `answer.pairs` ([left index, option index]).
- writing: `prompt.question_set` (+ `task`), `answer.model`, `answer.rubric`.

## Writing rules
- Uzbek fields use a plain `'`; the build converts o'/g' to o‘/g‘ and other apostrophes to ʼ.
  English quoted inside Uzbek text goes in «…» so its apostrophes are left alone.
- Levels on example texts are **estimates** against the public descriptors, never official scores.
- No invented statistics, research or official tables. Multilevel never uses IELTS word limits or bands.

## Commands
```
python3 -I scripts/validate_content.py content
python3 -I scripts/build_content.py content db/004_seed_curriculum.sql content/build/curriculum.json
python3 -I scripts/build_review_book.py content content/build/curriculum.json review/Writing_Academy_oquv_dasturi_2-bosqich.docx
```
The seed loads everything with status `in_review`, upserts on re-run, and keeps exercise keys in the private
`exercise_item_keys` table. A teacher publishes lessons in the CMS.
