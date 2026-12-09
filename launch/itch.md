# Sawari on itch.io

Everything needed to put Sawari on itch.io. Pictures are in `launch/itch/`. Make the upload
with `npm run build:itch`, which writes `sawari-itch.zip` to the project folder.

The itch.io version is the game alone, with every route and vehicle open and no sign-in or
shop. Accounts, badges, leaderboards and the packs stay on sawari.airacode.online, and the
game's website links open it in a new tab. A shop isn't needed on itch.io, and keeping it off
means itch.io's own payment rules don't apply.

## Create the project (itch.io → Dashboard → Create new project)

| Field | Value |
|---|---|
| Title | Sawari: Drive Hyderabad |
| Project URL | `sawari` (gives airacode.itch.io/sawari if the account is named airacode) |
| Short description | Drive the real roads of Hyderabad in your browser: Charminar, Tank Bund, HITEC City, left-hand traffic. |
| Classification | Games |
| Kind of project | HTML |
| Release status | Released |
| Pricing | No payments |

### Uploads
1. Upload `sawari-itch.zip` and tick **This file will be played in the browser**.
2. Embed options:
   - Viewport: **960 × 640**, with **Click to launch in fullscreen** off
   - **Mobile friendly** on, orientation **Landscape**
   - **Fullscreen button** on
   - **Enable scrollbars** on (the route menu scrolls)

### Details
- **Genre:** Simulation
- **Tags** (itch.io allows 10): driving, simulation, 3d, low-poly, india, cars, traffic, educational, singleplayer, motorbike
- **AI generation disclosure:** answer this truthfully for how the game was made. itch.io asks about it on every project.
- **App store links:** none yet. Add Google Play here once the app is out.
- **Custom noun:** leave empty.
- **Community:** Comments on. Comments are where itch.io players leave feedback.
- **Visibility:** save as **Draft** first, play it on the page on a computer and on a phone, then switch to **Public**.

### Cover image and screenshots
- **Banner** (Edit theme → Images → Banner): `launch/itch/banner.png` (960 × 240)
- **Cover image:** `launch/itch/cover.jpg` (1260 × 1000, itch.io's 630 × 500 at double size)
- **Screenshots**, in this order:
  1. `1-charminar-traffic.jpg`
  2. `2-night.jpg`
  3. `3-cockpit.jpg`
  4. `4-hitec-city.jpg`
  5. `5-tank-bund.jpg`
- **Gameplay video or trailer:** add the first reel's YouTube link here once it is up.

## Description (paste into the Description box)

**Drive the real roads of Hyderabad, right in your browser.**

Sawari is a 3D driving game built from real map data of Hyderabad, India. The roads, turns,
junctions and landmarks are where they really are. Drive on the left like everyone in India,
stop at the signals, use your indicators and follow the turn-by-turn guidance to the end of the route.

**Five real routes**
- **Tank Bund Road:** an easy run along Hussain Sagar, past the lake and its row of statues
- **Necklace Road:** a lakeside loop around the west and north shores of Hussain Sagar
- **Charminar and Pathergatti:** round the Charminar itself and through the busy Old City
- **Cyber Towers to Jubilee Hills:** HITEC City, the Durgam Cheruvu cable bridge and Road No. 36
- **Banjara Hills Road No. 1:** uphill from Masab Tank on one of the city's busiest roads

**What you can do**
- Drive a car, an SUV or a pickup, or ride a motorbike
- Drive in the morning, at noon, in the evening or at night, with as much traffic as you like, from none to dense
- Switch between the view behind the car and the driver's seat
- Get a score at the end of each drive, out of 100, with every fault explained: speeding, red lights,
  missed indicators, crashes, wrong-way driving and taking speed breakers too fast
- Send a friend a link that challenges them to beat your score on the same route

**Controls**
- Arrows or WASD: drive
- Q and E: indicators
- H: horn
- L: lights
- C: camera
- Esc: pause

On a phone or tablet, Sawari shows touch controls.

**Who it's for:** anyone learning to drive in India, anyone who has moved away from Hyderabad
and misses its roads, and anyone curious what driving there is like.

**More on the website:** [sawari.airacode.online](https://sawari.airacode.online) has free
accounts that save your drives, weekly leaderboards for every route, badges and driving guides.

Map data © OpenStreetMap contributors (ODbL). Terrain: Mapzen/AWS Terrain Tiles (SRTM).
Made in Hyderabad by AiraCode.

## After it's live
- Add the itch.io link to the website footer and the release notes ("Added in 1.17.x").
- Post it in the itch.io community's **Release Announcements** board, once.
- Each time the game changes, run `npm run build:itch` again and upload the new zip over the
  old one. itch.io keeps the same page and players get the new version.
