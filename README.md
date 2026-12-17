# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/dfcbf9c5-6626-4601-ac92-8c53f491f827

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/dfcbf9c5-6626-4601-ac92-8c53f491f827) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## Wallpaper Engine

Build the Steam Wallpaper Engine version with:

```sh
npm run build:wallpaper
```

This writes `dist-wallpaper/` with a self-contained `index.html` and `project.json`
(from `wallpaper/`). In Wallpaper Engine, open the Wallpaper Editor, choose
**Create Wallpaper**, and pick `dist-wallpaper/index.html`. Inside Wallpaper Engine the
visualizer reacts to your system audio. Its settings (colour theme and
colour, audio sensitivity, automatic level, number of bars, mirroring, peak caps, bass focus, spin speed, glow strength,
pulse on the beat, breathe when silent, particles, camera height, quality, lower
resolution when slow) are
defined in `wallpaper/project.json`. The wallpaper keeps to Wallpaper Engine's FPS
limit and stops drawing whenever Wallpaper Engine pauses it (set when that happens
in Wallpaper Engine's Performance settings). With "Lower resolution when slow" on
(the default), it draws fewer pixels, down to half, while it can't keep up with
the frame rate, and goes back up when it can. "Show performance stats" (or
`showstats=1` in the address) puts a readout in the corner: frames per second,
the page's own work per frame, the resolution being drawn, the frame-rate limit
and the graphics chip in use. In a normal browser, click anywhere to
start the microphone.

### Demo mode

To tune the look without Wallpaper Engine or a microphone, add `?demo` to the
address, e.g. `http://localhost:8080/?demo` with `npm run dev`, or
`dist-wallpaper/index.html?demo`. It plays a made-up 36-second loop: an intro,
24 seconds of kick, bass, snare and hats, then 8 seconds of silence for the idle
breathing.

Any setting can be put in the address under its `project.json` name, in demo mode
or not:

```
?demo&theme=single&schemecolor=ff3366&barcount=96&mirror=0&spinspeed=0
```

Colours are hex without the `#` (or `r g b` from 0 to 1); switches take
`true`/`false` or `1`/`0`. The address only sets the starting values: Wallpaper
Engine's own settings still win inside the engine.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- three.js with React Three Fiber
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/dfcbf9c5-6626-4601-ac92-8c53f491f827) and click on Share -> Publish.

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
