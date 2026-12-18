# Supabase Setup Guide — Innovexa Technologies

Follow these 4 quick steps to connect your website and Admin Panel to Supabase:

## 1. Run the SQL Schema
1. Open your Supabase project dashboard → **SQL Editor** → **New query**.
2. Copy and paste the full contents of `admin/schema.sql` and click **Run**.
   This creates:
   - Tables: `admin_users`, `portfolio_projects`, `blog_posts`, `reviews`
   - Row Level Security (RLS) policies + private `reviewer_email` protection
   - Public Storage bucket: `innovexa-media`
   - Initial seed data matching your current website

## 2. Configure the Official Admin Account (`innovexa.technologies01@gmail.com`)
1. In Supabase Dashboard → **Authentication** → **Users**:
   - Delete or remove any old admin user if you are replacing credentials.
   - Click **Add user** → **Create new user** with email `innovexa.technologies01@gmail.com` and your admin password (check **Auto Confirm User**).
2. Run this SQL in **SQL Editor** to automatically link that user and remove older emails from `public.admin_users`:
   ```sql
   delete from public.admin_users
   where lower(email) <> 'innovexa.technologies01@gmail.com';

   insert into public.admin_users (user_id, email, full_name)
   select id, email, 'Innovexa Admin'
   from auth.users
   where lower(email) = 'innovexa.technologies01@gmail.com'
   on conflict (user_id) do update
     set email = excluded.email,
         full_name = excluded.full_name;
   ```

## 3. Enable Two-Step Gmail Confirmation in Supabase Auth
Every Admin sign-in checks email + password first, then sends a confirmation message to `innovexa.technologies01@gmail.com` before granting access:
1. In Supabase Dashboard → **Authentication** → **URL Configuration**:
   - Set **Site URL** to your live domain (e.g. `https://your-site.vercel.app`).
   - Under **Redirect URLs**, add:
     - `https://your-site.vercel.app/admin`
     - `https://your-site.vercel.app/admin/index.html`
     - `http://localhost:8080/admin/index.html` (for local testing)
2. In **Authentication** → **Email Templates** → **Magic Link**:
   - Keep `{{ .ConfirmationURL }}` for one-click **Sign in** confirmation directly from Gmail.
3. **Remove the 2 Emails/Hour Limit (Custom Gmail SMTP + Rate Limits)**:
   Supabase's built-in default mailer only allows ~2 confirmation emails per hour. To log in as many times per day as you need:
   - Enable 2-Step Verification on `innovexa.technologies01@gmail.com` → create a Google **App Password** (https://myaccount.google.com/apppasswords).
   - In Supabase Dashboard → **Project Settings** → **Auth** → **SMTP Settings**, toggle **Enable Custom SMTP** ON:
     - **Sender email**: `innovexa.technologies01@gmail.com`
     - **Sender name**: `Innovexa Admin Studio`
     - **Host**: `smtp.gmail.com`
     - **Port number**: `465` (or `587`)
     - **Username**: `innovexa.technologies01@gmail.com`
     - **Password**: *(your 16-character Google App Password)*
   - Then in **Authentication** → **Rate Limits**, increase **Emails sent** (e.g. `30` or `60` per hour).

## 4. Add Your Supabase Keys to the Website
Open `js/supabase-config.js` and paste your **Project URL** and **Anon (public) Key** (from Supabase Dashboard → **Project Settings** → **API**):
```js
window.INNOVEXA_SUPABASE_CONFIG = {
  url: 'https://YOUR_PROJECT_REF.supabase.co',
  anonKey: 'YOUR_SUPABASE_ANON_KEY',
  mediaBucket: 'innovexa-media'
};
```

## 5. Open Your Website & Admin Panel
- Public Products: `products.html`
- Public Blog: `blog.html`
- Public Reviews (Submit + Approved Reviews): `reviews.html`
- Public Team: `team.html`
- **Admin Panel:** `admin/index.html` (or `/admin`)
