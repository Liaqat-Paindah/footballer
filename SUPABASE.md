# mgtwell workspace storage

For a new project, run supabase/migrations/202612190001_nexus.sql once in the Supabase SQL editor. Existing projects using nexus_snapshots need no schema changes.

Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local and in your deployment environment. Restart development or rebuild after changing them. Only use a publishable key in the browser.

Authenticated users read their latest workspace on sign-in. Edits to records, columns, locations and the current sample trigger a save after 1.2 seconds of inactivity. Use the cloud status button to save immediately. Wait for Saved to database before closing. If a save fails, retry or download an offline backup under Account.

Each save inserts one complete JSON workspace under the signed-in user. Older saves remain in the database, subject to the administrator's retention policy. Removing a column removes its values from the active table. Previously exported files, existing samples and older database snapshots may still contain those values. Avoid editing one account in multiple tabs because the latest save wins.

For acceptance testing, create a custom field, enter a value, wait for Saved to database, sign out, then sign in and check the value. Remove the field, sync, and check again. Verify account isolation with a second user.
