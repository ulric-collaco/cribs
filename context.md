# Vasai Crib Trail

Project handoff for the 2026 Christmas season. Updated 24 December 2026.

## Project and deployment

- **Purpose:** Help people explore Vasai's Christmas cribs, find nearby stops and mark the cribs they have visited. The phone experience comes first.
- **Project folder:** `D:\Coding\Projects\Cribs`. The Git branch is `main`; the initial commit is `40d155b` (`Initialize Vasai Crib Trail`). No Git remote was configured when this handoff was written.
- **Public site:** [vasaicrib.vercel.app](https://vasaicrib.vercel.app/). The Vercel project is `cribs` in **Ulric’s projects** (`ulrics-projects-789beded`). The local link is in the ignored `.vercel/` directory.
- **Shared links:** [cribs-psi.vercel.app](https://cribs-psi.vercel.app/) returns a permanent 308 redirect to the current domain. The redirect is configured on the old domain in Vercel and preserves query parameters. Vercel reported that `cribs.vercel.app` was already taken.
- **Build:** Static HTML, CSS and JavaScript. Run `node preview.cjs` and open [the local preview](http://127.0.0.1:4173/). Run `node build-site.cjs` to generate the production site in `dist/`. The map tiles and routing require an internet connection. Browser location access needs HTTPS or a localhost preview.
- **Production deploy:** From the linked project directory, use `vercel deploy --prod --yes --scope ulrics-projects-789beded`. On Windows, use `vercel.cmd` if PowerShell blocks the script shim. The deployment excludes the local preview script and this handoff.

## Code map

| File | Responsibility |
| --- | --- |
| [index.html](index.html) | Map, crib list, detail view and passport markup |
| [app.css](app.css) | Mobile-first layout, safe-area spacing and visual design |
| [app.js](app.js) | Search, nearby sorting, crib details, GPS and passport |
| [maps.js](maps.js) | MapLibre initialization, crib markers, church landmarks, and service boundary |
| [data.js](data.js) | Crib names, stable numeric IDs, coordinates, Google Maps URLs and pin evidence |
| [style.js](style.js) | Festive basemap adapted from OpenFreeMap Liberty, with an Overture building overlay |
| [build-site.cjs](build-site.cjs) | Renders the crib directory from the dataset into the initial HTML and assembles the Vercel build |
| [assets/](assets/) | Local Christmas lantern artwork and vendored MapLibre and PMTiles files and licenses |
| [preview.cjs](preview.cjs) | Local web server on port 4173. Set `CRIB_PREVIEW_PORT` to change it. |

## Visitor experience

- The site uses Christmas red and green, a light illustrated basemap, Archivo display type, and a gold star based on the supplied artwork. The WhatsApp share card pairs the supplied Nativity artwork with cream blackletter. Real roads, water and landmarks come from OpenStreetMap data through [OpenFreeMap](https://openfreemap.org/), rendered by [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/).
- The phone navigation has **Map** and **Passport**. The opening Map view has a draggable crib list below the map. The back control shares the drag handle row in stop details. Selecting a crib or lighting stop opens its expanded bottom sheet. Swipe the handle up or down to move between the expanded and compact sizes. Manual map pans and zooms collapse the sheet above the bottom navigation. Near me frames the location fix and up to four closest matching pins with the same sheet controls. On desktop the active panel scrolls independently beside the map. The list searches names and aliases.
- Crib and church markers load independently of tiles and stay anchored to their coordinates while people pan. Supercluster groups crib pins at zoom 12 and below, with at most four distinct pins per cluster. Crib icons are smaller in the overview. The map has decorative twinkling stars that hide when reduced motion is enabled. If several listings share coordinates, the details link to the other listings at that pin.
- Church icons stay centered on their place pins at every zoom. They shrink in the overview and show labels from zoom 13. They are passive and independent of the crib clusters.
- Building footprints stay visible at close zoom. From zoom 14 in the trail area, the map supplements OpenFreeMap with the [Overture Maps Buildings](https://docs.overturemaps.org/guides/buildings/) PMTiles release dated 16 December 2026. It reads small parts of the hosted tile archive as the user zooms and pans. These are published footprint shapes and coverage varies.
- Mapped inland lakes, ponds, and reservoirs use a distinct blue fill. The [Overture Maps water layer](https://docs.overturemaps.org/schema/reference/base/water/) supplements the basemap from zoom 12, with available names shown from zoom 13. Water coverage depends on the open datasets.
- The custom Vasai water layer includes Tamtalao Lake in Papdy and the pond beside Motha Cross. Tamtalao's approximate shore comes from 10 m Copernicus Sentinel-2 data acquired on 16 January 2026. The Motha Cross pond outline and the circular island at the mapped three-way junction are based on the supplied map reference. The island is drawn on the basemap and does not change routing. [Copernicus Sentinel-2](https://dataspace.copernicus.eu/data-collections/copernicus-sentinel-missions/sentinel-2)
- **Merces Church** is **Our Lady of Mercy Church (Merces)** in the crib list and search. Its existing crib pin stays in place.
- The passport uses the browser's local storage under `vasai-crib-trail.passport.2026`. **Mark as visited** adds a stamp and tapping the visited action again removes it. Stamps belong to the current browser and web address. Stable crib IDs preserve saved stamps when a listing name or pin changes.
- Supported Android browsers pulse on key taps, including crib selections, map controls and passport stamps. On iPhone, the passport stamp is a native switch so supported Safari devices can provide their own tactile feedback.

### Church landmarks

| Map label | Church | Longitude, latitude |
| --- | --- | --- |
| Sandor | St. Thomas Church | `72.8040982, 19.366743` |
| Giriz | St. Francis Xavier’s Church | `72.7912656, 19.3724625` |
| Mulgaon | St. Mary Magdalene Church | `72.8153242, 19.3446863` |
| Papdy | Our Lady of Grace Cathedral | `72.8119389, 19.3509742` |
| Merces | Our Lady of Mercy Church | `72.7916252, 19.3535001` |
| Kiravali | Kiravali Church (local source) | `72.8238382, 19.3529256` |
| Nandakhal | Holy Spirit Church | `72.7833149, 19.4391117` |
| Nirmal | Holy Cross Church | `72.7796418, 19.4022263` |
| Bhuigaon | Holy Family Church | `72.7771058, 19.3851753` |

## Locations and nearby stops

- The map opens over Vasai and can be panned outside the trail area at any zoom. The crib list, Google Maps links and passport are available to everyone. **Near me** requires a permitted fix inside the GPS service area and shows a blue location dot. The app rejects GPS readings with accuracy worse than 350 m and responds when the visitor crosses the boundary.
- Kokramwadi uses the supplied Casa de Joe pin at `[72.8054823, 19.3545531]` for the map and location link. [Google Maps pin](https://maps.app.goo.gl/JzW1SPPYKyVFeE6J8)
- Sagarshet Wadi uses the lane marked by the user at `[72.808600, 19.347882]`. Chittarbhat–Tarbhat–Porbodi uses the existing Chittarbhat pin `[72.8077483, 19.3492944]`. Both galleries show the same display, so the listing keeps its existing passport ID.
- `data.js` uses `[longitude, latitude]` coordinates. Keep a crib's ID when correcting its details. When a 2026 organizer or an on-site public entrance pin confirms a location, update the coordinate and Google Maps link together and clear any outdated pin status. 

### Pins still to confirm

The dataset has **31 listings with pins**. The December 26 additions include Rumao World School, Ghogale Wadi Crib, the restored Holbhatwadi and Papdy Cathedral cribs, Melroy Gonsalves' crib, Hope House, Sutarbhat Village Crib, and Ixora House. Asher House, Digha Kokram Wadi, Dolbhat, Olumwadi, and Kalbhat Wadi were removed. Punadi–Balodi–Zalodi uses the user-confirmed lane end off Augustine Colaco Road. Kokramwadi uses the supplied Casa de Joe pin. Published pins can represent a village, church grounds or a named meeting point.

Dhamami Wadi and Malewadi use the current community-map coordinates. Pimpalbhat Sangadbhat is searchable under R.V. Rose Gardens because both listings had the same pin. Passport stamps saved under Pimpalbhat are carried over. [Current community crib listings](https://vasaicribs.arkhai.in/api/cribs)

## 2026 guide cross-check

- At the time of comparison, Farmhouse listed 23 wadi entries. Its Kokramwadi and Digha Kokram Wadi entry combined two trail records. The guides' Tivali Wadi pins differ by about 670 m. [Farmhouse crib guide](https://farmhousevasai.com/vasai-christmas-cribs/#locations)
- Arkhai's live feed listed 39 stops at the time of comparison. Thirty-two matched by name or area, including likely aliases such as Paltodi Kondar Cross for Kondarwadi. The two guides' coordinates differed by about 3.8 km for Holy Spirit Church and 2.8 km for Merces. [Arkhai's live crib listings](https://vasaicribs.arkhai.in/api/cribs)
- The directory shows square-cornered, lazy-loaded WebP photos in a two-column grid with captions centered beneath them. Listings without photos use the standard row. Near me keeps distance order. Only Arkhai gallery photos appear on the site. The crib details show the available photos, including Sutarbhat's full image and both Naglai Wadi views. Source references are kept in the project data. [Arkhai crib gallery](https://vasaicribs.arkhai.in/)
- The collapsed Must-see Christmas lights button opens the links for Motha Cross, Bangli Gunnaka Road, and Digha Cross. The Digha Cross area follows the supplied outline along Sagarshet Petrol Pump Road and toward Kokram Wadi Digha Road. The translucent green shapes remain visible throughout the zoom range. The colored bulbs on a twisted cord are visible from zoom 14.4. The shapes are selectable on the map. Lights have no standalone pin or passport stamp.
- Share sits below the map controls. It opens a bottom sheet on phones with a locally generated QR code, a selectable URL, and a **Copy link** button. A shared URL opens the selected crib (`?crib=<id>`) or lights stop (`?lights=<id>`). The map overview shares the homepage. QR generation adds no outside request, and share links contain only the public stop identifier.

## Search visibility

- Vercel builds the crib list into the homepage HTML so it is available before the map scripts load. The canonical homepage has a descriptive title, meta description, site-name structured data, favicon and social preview metadata. The site name is Vasai Cribs, with Vasai Crib Trail as an alternate name. The stable gold-star PNG also has a root /favicon.ico fallback. The root [robots.txt](https://vasaicrib.vercel.app/robots.txt) points to [sitemap.xml](https://vasaicrib.vercel.app/sitemap.xml).
- Google Search Console has verified the production property, accepted the sitemap and indexed the homepage.
- Production builds load Vercel Web Analytics for page views and referrers. The app does not send GPS fixes, search terms or passport activity to analytics. [Vercel Analytics dashboard](https://vercel.com/ulrics-projects-789beded/cribs/analytics)

## Verification recorded during development

- Mobile layouts were checked at 320 px and 375 px; a desktop view was also checked. The passport persisted across a reload, and an emulated location outside the trail area could browse the map.
- An earlier published church layout showed all four icons separately at low zoom in a phone-sized browser. The current source places the icons directly at their coordinates. The old domain still returned 308 to the current address after the church update.
- Physical phone use and on-site confirmation of every crib entrance remain open.
