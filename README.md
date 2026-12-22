# IMRAI website

Six plain pages in `site/`. No build step: open `site/index.html` in a browser to preview.

- **Publish:** Actions tab, "Publish the site", Run workflow, type `PUBLISH`. Pushing changes nothing online.
- **Contact address:** one line in `site/assets/site.js`. It appears on every page.
- **Search engines:** each page has a `noindex` line. Remove all six at launch.
- **Colors:** orange is real, blue is virtual, green is only the goal, red is only a collision. They are set once, at the top of `site/assets/style.css`.
- **Drawings:** `scene.js` draws the room and the car. `world.js` is the "New world" button.
- **New file types:** `.gitignore` blocks everything it does not name. Add a line for each new type.

3D models and fonts are credited on `site/credits.html`.
