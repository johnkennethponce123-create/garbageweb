# CleanTrack

A garbage collection monitoring and waste reporting system for one barangay. Student start-up project by Gorgonio, Ponce and Broca, St. Francis Xavier College.

Built with HTML, CSS and JavaScript. The database, accounts and photo storage run on Supabase. There is nothing to install or build, so it works on Vercel or GitHub Pages as it is.

## Two sites, one database

| Site | Address | Who | What they see |
| --- | --- | --- | --- |
| User site | `/` | Residents | Schedules, announcements and only their own reports |
| Admin site | `/admin.html` | Officials | Every user, every report, the schedule, announcements and roles |
| Admin site | `/admin.html` | Collectors | Their assigned routes |

The rules in `schema.sql` make the database itself enforce this.

## Set it up

1. In Supabase, open SQL Editor, paste all of `schema.sql` and press Run. If you used the first version, this also upgrades it and removes the sample records.
2. In Supabase, open Authentication > Sign In / Providers > Email and turn off **Confirm email**.
3. Fill in `config.js` with your Project URL, publishable key and barangay name. Never use the secret key.
4. Upload all files to the top level of a GitHub repository.
5. In Vercel, press Add New > Project, import the repository, set Framework Preset to **Other** and press Deploy.
6. Create your own account on the site, then run this in the SQL Editor with your email in lowercase:

```sql
update public.profiles set role = 'official'
where email = 'your-email@example.com';
```

7. Open `/admin.html`, add your areas, then add the collection days.

## Files

| File | What it is for |
| --- | --- |
| `config.js` | Your settings. The only file you must edit |
| `index.html`, `user.js` | The user site |
| `admin.html`, `admin.js` | The admin site |
| `common.js` | Shared by both: log in, forms, dialogs, account, notifications |
| `style.css` | Colors, type and layout |
| `guide.js` | Text of the segregation guide |
| `data-supabase.js` | Reads and saves data in Supabase |
| `schema.sql` | Tables, security rules and photo storage |
| `supabase.js` | Supabase's own library (MIT license). Do not edit |
| `app-user.json`, `app-admin.json` | Name and icon when added to a phone's home screen |
| `font.woff2` | Atkinson Hyperlegible Next, made for easy reading (SIL Open Font License) |
| `logo.png`, `icon-user.png`, `icon-admin.png` | Logo and icons |
