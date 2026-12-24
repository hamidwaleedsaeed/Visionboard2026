# Vision board

A goal board for quick daily tracking and a weekly review. It is a plain static site: no build step and no dependencies.

- **Today:** one-tap habits, focus goals with their next step, and a four-week overview
- **Goals:** every goal by stage (every day, now, next, later)
- **Review:** a ten-minute weekly review
- **Why:** the research behind it

## Your data

The starting goals are in `public/goals.js`, so anyone who can open the site can read them. Everything you enter after that (progress, habits, reviews, pictures) stays in your browser's local storage.

- Each browser and device has its own copy. They do not sync.
- Clearing site data deletes your board, so use **Back up** now and then.
- **Restore** loads a backup file and replaces what is in that browser.
- Never commit a backup. `*backup*.json` is in `.gitignore`.

## Run it

Open `public/index.html` in a browser, or serve the `public` folder with any static server.

## Deploy on Netlify

Import this repository in Netlify. `netlify.toml` already sets the publish folder to `public`, so leave the build command empty.
