# Writing Academy — sozlash bo‘yicha qadamlar (3-bosqich)

Bu qadamlarni o‘zingiz bajarasiz: hisob ochish va maxfiy kalitlar faqat sizda qoladi.
Hech qanday maxfiy kalitni (service role key, parol) chatga yozmang.

## 1. Supabase loyihasi (bepul tarif)
1. supabase.com saytida hisob oching yoki kiring va "New project" ni bosing.
2. Mintaqa sifatida sizga eng yaqin hududni tanlang (masalan, Frankfurt).
3. Maʼlumotlar bazasi parolini o‘zingiz saqlab qo‘ying.

## 2. Bazani yaratish
SQL Editorʼda `supabase/migrations` papkasidagi 5 ta faylni tartib bilan ishga tushiring:
001 → 002 → 003 → 005. Har biri "Success" bilan tugashi kerak.
004-fayl (darslar) juda katta: uning o‘rniga admin sahifasidagi **Darslarni yuklash** tugmasini bir marta bosing.

## 3. Birinchi admin (siz)
SQL Editorʼda o‘z elektron pochtangiz bilan:
```sql
insert into public.invites (email, role) values (lower('sizning@pochtangiz.uz'), 'admin');
```
Keyin saytda shu pochta bilan ro‘yxatdan o‘tasiz va admin bo‘lasiz.

## 4. Auth sozlamalari
Authentication → URL Configuration:
- Site URL: hozircha `http://localhost:3000`, sayt joylashtirilgach — uning manzili.
- Redirect URLs: `http://localhost:3000/**` (keyin sayt manzili ham qo'shiladi).

Google orqali kirish (ixtiyoriy): Authentication → Providers → Google. Buning uchun
Google Cloudʼda OAuth mijozi kerak; uni 7-bosqichda birga sozlaymiz.

## 5. Kalitlar
Project Settings → API bo‘limidagi qiymatlar `.env.local` (keyin Vercel) ga yoziladi:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
Ularni o‘zingiz kiritasiz, menga yubormang.

## 6. GitHub
1. GitHubʼda yangi **private** repozitoriy oching (masalan, `writing-academy`).
2. GitHub'ni Claude'ga ulang: https://claude.ai/connect-github?org=efbce1d9-e144-441d-a03c-d5ac0d052d81
3. Repozitoriy nomini menga yozing, men kodni unga yuklayman.
