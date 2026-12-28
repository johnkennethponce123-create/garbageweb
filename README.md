# CleanTrack

A garbage collection monitoring and waste reporting system for one barangay. Student start-up project by Gorgonio, Ponce and Broca, St. Francis Xavier College.

Built with HTML, CSS and JavaScript. The database, accounts and photo storage run on Supabase, and the site is hosted on GitHub Pages. There is nothing to install or build.

## What each person can do

| Person | Can do |
| --- | --- |
| Visitor | See schedules, announcements and report totals, use the segregation guide, check a report by its code |
| Resident | Send reports with a photo and location, follow their own reports, get notifications |
| Collector | See assigned routes, mark today's as On the way, Collected or Not collected |
| Official | Review reports and update their status, manage schedules, areas, announcements and roles |

## Try the demo

Open `index.html` in a browser. While `config.js` has no keys, the site uses sample data that stays in your browser. Use "View as" at the top to switch between people.

## Set it up

You need a laptop, a free Supabase account and a free GitHub account.

### Part 1: Supabase

1. Create a new project. Save the database password privately. Leave the Data API turned on.
2. Open SQL Editor, paste all of `schema.sql`, press Run. If Supabase warns about a destructive operation, confirm it: the file keeps your data.
3. In a new query, paste all of `seed.sql` and press Run. This adds sample puroks, schedules and reports.
4. Open Authentication > Sign In / Providers > Email, turn off **Confirm email** and save. The built-in email sender cannot reach residents.
5. Press Connect and copy the Project URL. Open Settings > API Keys and copy the **Publishable** key.
6. Put both in `config.js`, with your barangay's name. Never put the secret key there.

### Part 2: GitHub

1. Create a new **public** repository named `cleantrack`.
2. Choose "uploading an existing file" and drag in all the files from this folder, not the folder itself. Commit.
3. Open Settings > Pages. Source: Deploy from a branch. Branch: `main`, folder `/ (root)`. Save.
4. After up to 10 minutes the site is at `https://YOUR-USERNAME.github.io/cleantrack/`.

### Part 3: First official

1. Sign up on your live site.
2. Run this in the Supabase SQL Editor with your own email in lowercase, then refresh the site:

```sql
update public.profiles set role = 'official'
where email = 'your-email@example.com';
```

Officials can give everyone else their role under Officials > People.

## Files

| File | What it is for |
| --- | --- |
| `config.js` | Your settings. The only file you must edit |
| `index.html` | The page frame |
| `style.css` | Colors, type and layout |
| `app.js` | Every page and what the buttons do |
| `guide.js` | Text of the segregation guide |
| `data-supabase.js` | Reads and saves data in Supabase |
| `data-demo.js` | Sample data for the demo |
| `schema.sql` | Tables, security rules and photo storage |
| `seed.sql` | Sample data for Supabase |
| `supabase.js` | Supabase's own library, version 2.121.0 (MIT license). Do not edit |
| `font.woff2` | Atkinson Hyperlegible Next, a typeface made for easy reading (SIL Open Font License) |
| `logo.png`, `icon.png` | CleanTrack logo |

## Good to know

- Supabase may pause a free project after about a week of low activity. Open it before a presentation.
- Remove the sample reports before real use: `delete from public.reports where is_sample;`
- Reports are private to the sender and the officials. Anyone with a report code sees its type, area and progress only.
