# Decisions log: plot massing tool (Bangkok, Bhubaneswar, Mumbai, Shanghai, San Francisco)

Living record of what the rules are, where each number comes from, and every call made where the law or data was unclear. Newest decisions at the bottom of each section.

## 1. Which law applies

| Layer | Instrument | Status (checked 2026-11-20) | Used for |
|---|---|---|---|
| Zoning | Ministerial Regulation enforcing the Bangkok Comprehensive Plan B.E. 2556 (2013), Royal Gazette vol. 130 part 41 Kor, 16 May 2013 | **Still binding.** The 4th revision ("Draft Bangkok Comprehensive Plan 2026") finished its 90-day public petition window on 9 Nov 2026 and is expected to be enacted late 2027 (LAD, Bangkok Post, Wikipedia). | Land use permission, FAR, OSR, FAR bonus |
| Building control (Bangkok) | Bangkok Metropolitan Administration Building Control Ordinance B.E. 2544 (ข้อบัญญัติกรุงเทพมหานคร เรื่อง ควบคุมอาคาร พ.ศ. 2544) | In force | Road setbacks (cl. 50), height vs road (cl. 49), side openings (cl. 54), open space around building (cl. 55), front fire space (cl. 52-53) |
| Building control (national) | Ministerial Regulation No. 55 B.E. 2543 (2000) | In force; mirrors the Bangkok ordinance on the clauses we use | Open space ≥30% of largest floor for residential (cl. 33), road setback (cl. 41), height vs road (cl. 44-46), openings (cl. 50) |
| High-rise / extra-large | Ministerial Regulation No. 33 B.E. 2535 (1992) | In force | ≥23 m or ≥10,000 m²: 6 m from all boundaries and public road (cl. 4), frontage ≥12 m on a ≥10 m road (≥18 m road if >30,000 m²) (cl. 2), 6 m fire access around (cl. 3), open space ≥30% of plot for residential (cl. 6), FAR ≤10 (cl. 5) |

**Call:** build against the 2013 plan because it is the one a permit would be judged against today. The draft is shown only as a note, because its FAR figures are still contestable.

## 2. The zone: ย.8 (brown, "very high density residential")

**Call:** the one zone done properly is **ย.8**. Pilot site: Thong Lo (Sukhumvit Soi 55, Watthana), block ย.8-23, which a Pruksa land listing places at 13.726314, 100.581890.

Why ย.8:
- It is where Bangkok condos are actually built (inner-city brown zone), so the developer question in the brief is real here.
- Clause 15 of the 2013 regulation does **not** restrict residential condominiums by size or road width in ย.8, so the binding constraints become geometric and building-control ones (setbacks, the road height plane, the 23 m high-rise line), which is exactly what a 3D tool can show. Hotels >50 rooms and offices >1,000 m² *are* road-width restricted in ย.8, which makes the building-type switch meaningful.
- It is eligible for the public-open-space FAR bonus (cl. 53 covers ย.8-ย.10, พ.2-พ.5).

FAR / OSR table (read clause by clause from the regulation text, lawplayer.com mirror of the Krisdika text, cross-checked with the Royal Gazette PDF for ย.1-ย.3):

| Zone | Clause | FAR max | OSR min (% of total floor area) |
|---|---|---|---|
| ย.1 | 8 | 1 | 40 |
| ย.2 | 9 | 1.5 | 20 |
| ย.3 | 10 | 2.5 | 12.5 |
| ย.4 | 11 | 3 | 10 |
| ย.5 | 12 | 4 | 7.5 |
| ย.6 | 13 | 4.5 | 6.5 |
| ย.7 | 14 | 5 | 6 |
| **ย.8** | **15** | **6** | **5** |
| ย.9 | 16 | 7 | 4.5 |
| ย.10 | 17 | 8 | 4 |
| พ.1 | 18 | 5 | 6 |
| พ.2 | 19 | 6 | 5 |
| พ.3 | 20 | 7 | 4.5 |
| พ.4 | 21 | 8 | 4 |
| พ.5 | 22 | 10 | 3 |

Every zone also requires: OSR not below the building-control minimum open space, and **at least 50% of the open space permeable and planted**.

Note an easy trap: **Bangkok OSR is open space as a percentage of total floor area, not of plot area.** At FAR 6 and OSR 5%, open space must be ≥ 0.05 × 6 = 30% of the plot, so coverage is capped at 70% before any building-control rule applies.

## 3. Building-control rules modelled (and how they shape geometry)

| # | Rule | Source | Geometry effect |
|---|---|---|---|
| R1 | Road setback: road <10 m → 6 m from road centreline; 10-20 m → 1/10 of road width from the road boundary; >20 m → 2 m | BKK Ord. 2544 cl. 50; MR55 cl. 41 | Inset of each road-facing edge |
| R2 | Height at any point ≤ 2 × horizontal distance to the far side of the nearest public road | BKK Ord. cl. 49; MR55 cl. 44 | Inclined "sky plane" rising from the road; envelope top is sloped |
| R3 | Plot on two unequal roads (corner, or two roads ≤60 m apart): measure to the wider road; length along narrower road ≤60 m | MR55 cl. 45-46 | Use wider road's plane; flag length |
| R4 | Openings toward a neighbour: ≤9 m high (floors 1-2) → 2 m; >9 m (floor 3+) → 3 m | BKK Ord. cl. 54; MR55 cl. 50 | Stepped side setback by height |
| R5 | High-rise (≥23 m) or extra-large (≥10,000 m²): every part ≥6 m from neighbour boundaries and from the public road | MR33 cl. 4 | 6 m inset all round, including podium |
| R6 | High-rise / extra-large: a side ≥12 m long on a public road with right-of-way ≥10 m (≥18 m if >30,000 m²) | MR33 cl. 2 | Pass/fail on frontage |
| R7 | Residential open space ≥30% of the largest floor plate | MR55 cl. 33 | Caps footprint |
| R8 | High-rise / extra-large residential: open space ≥30% of plot | MR33 cl. 6 | Caps footprint |
| R9 | FAR ≤ zone FAR (+ bonus ≤20%) | 2013 plan cl. 15, 51-57 | Caps total floor area |
| R10 | OSR ≥ zone OSR | 2013 plan cl. 15 | Caps footprint as a function of floor area |
| R12 | Parking. Condo: 1 per unit only for units ≥60 m², but any building >2,000 m² (or ≥15 m high and >1,000 m²) needs ≥1 space per 120 m². Hotel: 10 for the first 30 rooms, +1 per 5 rooms up to 100, +1 per 10 above, and the same 1 per 120 m² floor for large buildings. Office: 1 per 60 m². Stall 2.4 × 5.0 m, 90° aisle 6 m | BKK Ord. 2544 cl. 83-88; MR 7 (B.E. 2517) as amended by MR 41 | Concepts convert lower floors to parking until the count is met; about 30 m² gross per space |
| R13 | EIA: residential buildings with ≥80 units, or hotels with ≥80 rooms or ≥4,000 m², need an EIA report before permit | MoNRE notification of 19 Nov 2018, rows 30-31 | Information line only (time and cost, not geometry) |
| R11 | Buildings >3 floors not on the road need 12 m fire space; exempt if building face toward the road is ≥1/8 of perimeter and within 20 m of the road | BKK Ord. cl. 52(6), 53 | Pass/fail per concept |

## 4. Calls where the law or data is unclear

1. **Two envelopes, not one.** The setbacks depend on the building's class, and the class depends on the design (23 m height line and 10,000 m² floor-area line). So the tool shows the low-rise envelope (<23 m, 2/3 m side setbacks) and the high-rise envelope (6 m all round, sloped road plane), and each concept is checked against its own class. This mirrors the real Bangkok trade-off: the "8-storey low-rise condo" exists precisely to stay under 23 m and avoid MR33.
2. **Distance rules use true distance.** "≥3 m from the boundary" is modelled as distance from every boundary segment (polygon minus buffered edges), so any plot shape works, including concave ones.
3. **Height measured to roof slab**, per MR33 cl. 1 and MR55 cl. 44. Parapets and lift overruns are ignored.
4. **Plot edge to road.** The user marks which plot edges face a public road and gives the right-of-way width. The plot boundary is taken as the road boundary (no future road-widening line). Road widths default to OpenStreetMap-informed estimates and must be confirmed by the user.
5. **Floor area for FAR includes parking** (conservative; MR33 excludes only roof deck, external stairs and plant).
6. **Public-open-space bonus (cl. 53)** applies to "public buildings" under the building control act; a pure condo arguably isn't one. The tool offers the rainwater and green-building bonuses (cl. 55-56) for all types and flags cl. 53 as hotel/office only.
7. **Low-rise uses one side setback for all floors.** R4 allows 2 m up to 9 m and 3 m above. The low-rise envelope shows both steps, but the low-rise concept uses 3 m on every floor so the floor plates stack straight. This loses a little floor area and keeps the design buildable.
8. **Unit and room counts are estimates**: net saleable area = floor area × efficiency (condo 72%, hotel 62%, office 75%), divided by an average unit (condo 35 m², hotel room 32 m²). These drive the parking and EIA lines only.
9. **Large plots.** On a 12 m road, a building over 30,000 m² is not allowed (MR33 cl. 2 needs an 18 m road), so the tool caps floor area at 30,000 m² there. The low-rise concept tries two footprints, a uniform inset and a band along the road, and keeps the one that passes more checks. On big plots the band wins because a centred block would be more than 20 m from the road and fail the fire-truck rule.
10. **Shadows are computed, not rendered.** The sun position comes from the NOAA low-precision formulae (good to about 0.5°) for the plot's latitude and longitude, in Bangkok time (UTC+7). Each floor of the design, and each surrounding building at its OpenStreetMap height, is swept along the sun direction to give its exact ground shadow, which is drawn on the map. Shadows fall on flat ground only (they do not climb neighbouring walls). Presets are the 21st of March, June, September and December, 07:00-18:00.
11. **Structure changes geometry, not the rules.** The use (condo, hotel, office) decides zoning and parking. The structural system decides storey heights, tower plate depth and length, the bay the plate snaps to, and the sellable share. Presets are typical Thai pre-design figures: cast-in-place concrete (free grid), precast concrete (wall panels and hollow-core slabs on a 7.2 m bay, 9.6 m double-tees for offices), post-tensioned flat slab (8.4 m), steel frame (9 m). A custom building lets the user set every one of these numbers within sane limits, and is saved in their browser. Condo units of 60 m² or more switch parking to one space per unit (BKK Ord. cl. 84(3)).
12. **Your design is checked, not corrected.** The third concept is whatever the user shapes: box, round, oval, L, hexagon, octagon, triangle or an outline traced from a picture. They set size, rotation, position relative to the road, tower and podium floors, taper and twist. It runs through the same independent checklist, so an oversized design shows its failures. Trimming to the envelope is a separate opt-in switch. Storey heights come from the chosen structure, using the low-rise heights when the whole building then stays under 23 m.
13. **Picture to draft runs in the browser.** The site is static, so there is no server and no AI key to protect. The picture is shrunk to 320 px and the building is separated from its background by colour distance. Photos are compared with the edge colour of each row, because the sky changes with height. A plan or sketch is traced and simplified, and recognised as a circle, ellipse or rectangle when it fits one. A side photo gives proportions, a floor count from the rhythm of window rows, a taper, and a wider podium at the base. A side view cannot show the plan shape, so the user picks it. Everything is a draft that the user fine-tunes. An AI reading would need a backend or the user's own API key, so it was left out. Reading arbitrary real photos was unreliable, so the tool now shows how it works on five bundled sample pictures drawn for it: three development buildings (round office plan, tapered condo photo, L-shaped condo plan) and two homes (two-storey house photo, townhouse row plan). Each sample also carries what its picture cannot show, such as floors for a plan.
14. **AI photo reading (Vercel only).** The in-browser reader was not good enough for real photos, so the Vercel deploy adds one serverless function, `app/api/read-building.ts`. It sends the picture to Google Gemini (gemini-3.8-flash on the free tier, key `GEMINI_API_KEY`), or through OpenRouter (Claude Sonnet 5.5, `OPENROUTER_API_KEY`) when only that key is set, with structured JSON output and gets back the same fields the design editor uses: footprint shape and size, tower and podium floors, taper and twist. The result is a parametric draft, not a 3D mesh, so every rule check still runs on it and the user can fine-tune it. The `OPENROUTER_API_KEY` lives only in Vercel's environment. The page asks the function whether a key is set and only then offers upload; on GitHub Pages, or with no key, it shows the samples. Requests from other websites are refused, and pictures are shrunk to 896 px and not stored.
15. **Buildings are drawn with facade detail.** Every concept is drawn floor by floor from the plates the rules engine checked, with slab edges, window bands and mullions, a glazed lobby, open parking decks, recessed balconies on home and hotel floors, parapets and a roof plant box. Balconies are drawn inside the plate edge so they never break a setback. Parapets (1 m) and roof plant (3 m) sit above the roof slab, which is where height is measured. For your own design, the photo reading also returns colours, window share, a glass podium, balconies and stepped roof floors; all can be changed in the editor. Stepped roof floors are real plate changes and are checked like any other floor.
16. **Title deed check, share links and PDF.** The user can enter the chanote area (rai-ngan-square wah or m²). The tool shows the drawn area against it as a percentage, warns when the drawing is more than 1% larger (floor area would be overstated) and gives the floor area the deed allows. A share link packs the whole setup into the URL after `#`, so no server or account is needed. The PDF report is made in the browser: it frames the plot, takes a 3D snapshot of each concept and adds the rules, deed check, road table, every checklist and the area schedules. The PDF uses built-in fonts, so Thai script is left out.
17. **Photos become tiers, not one extruded shape.** The photo reading describes the tower as stacked tiers (each with its own floors, shape, size and offset), plus roof form (flat, gable, hip) and window pattern (bands, single windows, all glass). Tiers change the floor plates, so they are checked by every rule. Pitched roofs sit above the top slab, where height is measured, and are drawn for the look.
18. **Round, polygonal and courtyard plans.** The plan of the whole tower or of each tier can be round, oval, a regular polygon with any number of sides (3 to 12), a traced outline, and any of these can wrap around an open courtyard. The photo prompt tells the model to prefer these over a box (a cylinder is a circle, the Pentagon is a 5-sided polygon with a courtyard). A courtyard is a hole in the floor plate, so floor area and every rule use the real ring shape.
19. **Panel in four steps.** The side panel is split into Plot and roads, Building, Rules and Designs, with a summary strip (plot area, max floor area, the selected design's result) that is always visible. Detail such as the title deed check, all rule checks, the area schedule and the design editor's groups fold away until needed.
20. **Zone lookup.** The BMA's zoning GIS (cityplangis / 3d-cpd ArcGIS) could not be reached from our build environment, so the zone is a user input defaulting to ย.8, with a link to the BMA map to confirm. The tool does not claim to know a plot's zone.
21. **Build from scratch.** A three-step builder (outer shape, inner shape, floors and tiers) writes the same `Design` the sliders and photo reading use, so the rule check is the same code path. Drawn outlines are stored as unit-box outlines around their bounding box; a drawn inner shape is cut with a polygon difference and only the part inside the outline counts, so a hole that spills over the edge cannot add area. Changes go to the map as they are made; Cancel restores the design from before the builder opened.
22. **Dark mode.** The panel switches through CSS variables. The basemap is recoloured layer by layer (one dark colour per layer kind, originals kept to switch back) rather than swapping the style, which would drop the 3D layers. The PDF stays light because it is meant to be printed.

## 5. Sources

- 2013 plan full text: https://lawplayer.com/th/act/pythainlp_65c00507d91ad439 (mirror of Krisdika); Royal Gazette PDF https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf
- Draft 2026 plan status: https://www.lad.co.th/en/post/what-changes-in-the-draft-bangkok-comprehensive-plan-2026-10-key-issues-to-review-before-the-90-day ; https://en.wikipedia.org/wiki/Bangkok_Comprehensive_Plan
- MR55 full text: http://law.longdo.com/law/179/sub13869
- MR33 full text: https://lawplayer.com/th/act/pythainlp_7e669ae6954267e6
- BKK Building Control Ordinance 2544: https://www.bsa.or.th/ (mirror) and https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf
- L/6 and L/8 explainer: https://realplusgroup.com/ (Real Plus, "ระยะร่นอาคารที่สร้างใน กทม L/6 และ L/8")
- Pilot block ย.8-23 Thong Lo: Pruksa land listing PDF (static.pruksa.com)

## 6. Bhubaneswar (added December 2026)

The tool now has a city switch. Bangkok works exactly as before. Every other city is a rule set behind one interface (`app/src/rules/cityRules.ts`): FAR, per-edge setbacks by building height, coverage, an optional road height line, an optional mapped height limit, parking and extra checklist rows. The engine (`app/src/rules/engine.ts`, look for `cityRules`) builds the envelopes, the low-rise and tower concepts and the checklist from it the same way for every city. Bhubaneswar's tables are in `app/src/rules/bbsr.ts` and its rule set in `bbsrRules.ts`.

### 6.1 Which law applies

| Layer | Instrument | Status (checked 2026-12-04) | Used for |
|---|---|---|---|
| Planning and building | Odisha Development Authorities (Planning and Building Standards) Rules, 2020 ("ODA Rules"), under the ODA Act 1982 | In force in every development authority area, including the Bhubaneswar Development Authority (BDA). They replaced the BDA (P&BS) Regulations 2018. | FAR, setbacks, coverage, access, parking, plantation |
| Amendments | ODA (P&BS) Amendment Rules 2023 (Gazette No. 2886, 26 Dec 2023); Amendment Rules 2025 (No. 468, 21 Feb 2025); Second Amendment Rules 2025 (No. 1603, 10 Jun 2025); Third Amendment Rules 2025 (No. 4917) and Amendment Rules 2026 (No. 2862, 30 Jun 2026) | All notified. The 2023, Third 2025 and 2026 amendments change documents, layouts and the land-use zoning tables (rules 27, 27A, Table 3B), not the numbers below. | Commercial base FAR 5 and +40% TOZ/MUZ (Feb 2025); no coverage cap for commercial, parking table (Jun 2025) |
| Environment | MoEFCC EIA Notification 2006, Schedule item 8 | In force | Environmental clearance from 20,000 m² built-up |
| Fire | Odisha Fire Prevention and Fire Safety Rules 2017 | In force | High-rise (15 m or more) needs a fire NOC (information row only) |
| Airport | AAI colour-coded zoning map (CCZM) / NOCAS | In force | Height clearance near Biju Patnaik airport (information row only; not looked up) |

### 6.2 Numbers modelled

- **High-rise** means 15 m or more (rule 2(1)(lxxiii)). The low-rise concept stays under 15 m; the tower is 15 m or more.
- **FAR follows the road, not the zone** (rule 35, Table 7). Read against the widest abutting road: under 6 m 1.5; 6 to under 9 m 2.0; 9 to 12 m up to 3.0; 12 to 18 m up to 4.0; 18 to 30 m up to 5.0; 30 to 60 m up to 6.0; 60 m and above up to 7.0. Base FAR is 2.0 (1.5 and 2.0 for the narrowest roads); the rest up to the maximum is bought as purchasable FAR or TDR (rule 35(3)). Commercial buildings (which include hotels, rule 2(1)(xxvii)) on roads of 18 m or more have a base FAR of 5 (rule 35(8), Feb 2025).
- **TOZ / MUZ bonus** (rule 35(5)): +25% on the maximum FAR, +40% for commercial buildings (Feb 2025 proviso), only for plots over 2,000 m² on roads of 18 m or more. The "In a Transit Oriented Zone or Mixed Use Zone" switch on the Building step turns it on; the other conditions are checked automatically.
- **Setbacks and coverage by height** (rule 33, Table 6), the same on every side, road side included: up to 12 m 2 m; over 12 and under 15 m 3 m; 15 to 18 m 4.5 m and coverage 50%; over 18 to 40 m 6 m and 40%; over 40 m 9 m and 40%. Since June 2025, commercial buildings (offices, hotels) have no coverage cap (rule 33(5)(i)).
- **Access** (rule 31): every plot needs a 6 m road; hotels, office complexes and high-rise buildings need 12 m. A plot on a road under 6 m is reported as unbuildable.
- **Parking** (rule 37, Table 9 as substituted in June 2025): parking area of 30% of the built-up area counted in FAR for apartments, hotels and offices. The engine converts it to cars at 30 m² each (aisles included) so it compares with the same supply count as Bangkok, and the checklist shows both cars and m².
- **Open space and trees** (rule 30): half of the open space pervious; one tree per 80 m² of plot.
- **Environmental clearance**: 20,000 m² to under 150,000 m² built-up is item 8(a); 150,000 m² or more is item 8(b).

### 6.3 Calls where the law or data is unclear

1. **Envelope as a union.** Table 6 sets one setback for the whole building from its total height, so a single building is a straight prism. The drawn high-rise envelope is the union of every legal building: 4.5 m in to 18 m, 6 m in to 40 m, 9 m in above. The checklist always tests the design against the one setback for its own height. The top of the envelope is drawn 6 m above the tallest concept (at least 48 m), because the ODA Rules set no height limit.
2. **Tower setback row.** The tower concept is generated three times (4.5 m up to 18 m, 6 m up to 40 m, 9 m above) and the best passing one is shown.
3. **FAR counts every floor.** Rule 35(7) leaves basements and stilt parking out of FAR. The concepts put parking in podium floors above ground, which do count, so the FAR shown is on the safe side.
4. **Maximum FAR assumes buying.** The floor-area cap is the maximum permissible FAR; the checklist says how much floor area is above the free base FAR and has to be bought as purchasable FAR or TDR.
5. **Not modelled:** low-risk buildings (plots up to 500 m², up to 10 m, no basement, in an approved layout: Table 5 setbacks and no FAR limit), the 2025 exemption of one road-side setback for commercial plots up to 4,000 m², the FAR incentive of +1.0 in approved layouts (rule 35(2A)), heritage and airport zones, and land-use permission from the BDA Comprehensive Development Plan. The panel links to BDA to check land use.
6. **Demo plot.** 50 m × 44 m (about 2,200 m²) in Jayadev Vihar, on the east side of a local road (OSM tertiary), among houses. The road is taken as 12 m wide (FAR up to 4, and wide enough for a high-rise); confirm the right of way before relying on it. A first version sat on Nandankanan Road near NALCO Chhak, but OpenStreetMap has almost no buildings mapped there (3 in a 70 m strip, against 23 to 29 in a 150 m square in Jayadev Vihar or Saheed Nagar), so the 3D context looked empty. Buildings already on the plot are hidden on the map, as in Bangkok.
7. **Surrounding buildings** come from the same OpenFreeMap / OpenStreetMap 3D layer as Bangkok. Coverage in Bhubaneswar is patchy: some areas have every house mapped, others (newer corridors such as Nandankanan Road) have very few. Bhubaneswar buildings in OSM have no height or level tags, so the map shows them at the default low height.
10. **Tower generator.** The tower slab is kept under the Table 6 coverage cap, and if coverage leaves the podium too small for the 30% parking, top floors are dropped until parking is met.
8. **Deed check** uses the Record of Rights area in acres (1 acre = 100 decimals = 4,046.86 m²), or m².
9. **Sun study** uses India time (UTC+5:30).

### 6.4 Sources

- ODA (P&BS) Rules 2020, full text: https://urban.odisha.gov.in/sites/default/files/2021-05/ODA%20(PLANNING%20&%20BUILDING%20STANDARDS)%20RULES%202020_0.pdf (mirror on BDA: https://cms.bhubaneswarone.in/uploadDocuments/Notice/Notice20200902_184256.pdf)
- Amendment Rules 2023: https://cms.bhubaneswarone.in/uploadDocuments/Notice/Notice20240821_184917.pdf
- Amendment Rules 2025 (Feb): https://cms.bhubaneswarone.in/uploadDocuments/Notice/Notice20250306_122804.pdf
- Second Amendment Rules 2025 (Jun): https://cms.bhubaneswarone.in/uploadDocuments/Notice/Notice20250616_145355.pdf
- Third Amendment Rules 2025 (draft text): https://urban.odisha.gov.in/sites/default/files/2025-10/4363-H%26UD%20Dept..pdf
- Amendment Rules 2026: https://urban.odisha.gov.in/sites/default/files/2026-07/2862-H%26UD%20DEPTT..pdf
- BDA list of rules in force: https://www.bda.gov.in/notifications/act-rules
- Low-risk building definition: ODA (Common Application Form) Rules 2016, https://sujog.odisha.gov.in/Deshboard/images/ODA%20CAF%20Rules,%202016.pdf

## 7. Mumbai (added December 2026)

Rule set: `app/src/rules/mumbai.ts`. Demo plot: the municipal market block in Dadar West, about 2,180 m², fronting Ranade Road Extension (taken as 12 m wide). Island City.

### 7.1 Which law applies

| Layer | Instrument | Used for |
|---|---|---|
| Planning and building | Development Control and Promotion Regulations for Greater Mumbai 2034 (DCPR 2034), in force from 13 November 2018, Maharashtra Urban Development Department | FSI, open spaces, height, parking |
| Environment | MoEFCC EIA Notification 2006, item 8 | Clearance from 20,000 m² (information row) |
| Fire | Maharashtra Fire Prevention and Life Safety Measures Act 2006; CFO NOC | High-rise information row |
| Airport | AAI colour-coded zoning map | Information row, not looked up |

### 7.2 Numbers modelled

- **FSI by road width** (reg. 30, Table 12): zonal (basic) FSI plus premium FSI plus TDR. Island City: under 9 m 1.33; 9 to 12 m 2.0; 12 to 18 m 2.4; 18 to 27 m 2.7; 27 m and above 3.0. Suburbs: 1.0; 2.0; 2.2; 2.4; 2.5. The switch "In the Island City" picks the column. Zonal FSI is shown as the base.
- **Front open space** (Table 18A): Island City 3 m for residential, 4.5 m for commercial; elsewhere 4.5 m.
- **Side and rear open space** (reg. 41(2), Table A): H/5 of building height, H/4 on plots over 1,000 m², at least 3.6 m (4.5 m commercial); capped at 12 m for buildings to 70 m, H/4 capped at 16 m to 120 m, 20 m above.
- **Height** (reg. 43): at most 3 × (road width + distance back from the road), modelled as a height line from the far side of the widest road. It is lifted once the building is set back 9 m (12 m on roads over 9 m).
- **High-rise**: above 32 m.
- **Parking** (reg. 44, Table 21): homes by carpet area (1 per 4 flats up to 45 m², 1 per 2 to 60 m², 1 per flat to 90 m², 2 above) plus 25% for visitors; starred hotels 1 per 100 m² of floor area; offices 1 per 37.5 m² up to 1,500 m² and 1 per 75 m² above; non-residential plus 10% for other vehicles (reg. 44(3)). The concept's flat size (35 m² by default) is read as carpet area.

### 7.3 Calls

1. Fungible compensatory area (up to 35% more, reg. 31(3)) is not drawn; concepts stay within FSI. The checklist notes it.
2. The 9 m / 12 m lift of the height line: the text names roads up to 9 m and over 12 m; roads of 9 to 12 m are given the 12 m figure (the stricter reading).
3. Hotels: the 2018 text reads 1 space per 100 m² for starred hotels; a later government copy reads 75 m². The 2018 figure is used; check before relying on it.
4. Narrow deep plots: the tower generator also tries a slab running away from the road, because Mumbai plots are often narrow.
5. Not modelled: recreational open space on larger layouts (reg. 27), redevelopment schemes under reg. 33, road widening, heritage, CRZ and the airport map.
6. OpenStreetMap has the Dadar buildings mapped (about 24 in a 190 × 165 m box) but few heights.

### 7.4 Sources

- DCPR 2034 (MCGM, updated to 7 Dec 2018): https://dtp.maharashtra.gov.in/wp-content/uploads/2025/01/MUMBAI-DCPR.pdf
- Table 21 as reproduced in a later government notification: https://mchi.net/wp-content/uploads/2022/07/18842fd15ab31b3aff2ff12f34b41dda.pdf

## 8. Shanghai (added December 2026)

Rule set: `app/src/rules/shanghai.ts`. Demo plot: a lilong block on the south side of Taikang Road, Dapuqiao, Huangpu, about 2,140 m², inside the Inner Ring. Taikang Road taken as 12 m.

### 8.1 Which law applies

| Layer | Instrument | Used for |
|---|---|---|
| Planning | 上海市城市规划管理技术规定（土地使用 建筑管理）, Shanghai Government Order No. 12 of 2003, amended by Order No. 52 of 2010 ("Technical Regulations") | Density, FAR, setbacks, height line, facade width, smallest plot, green space |
| Parking | DG/TJ 08-7-2021 建筑工程交通设计及停车库（场）设置标准 (and the 2006/2014 editions for figures not read in 2021) | Parking |
| Detailed plans | 控制性详细规划 (regulatory detailed plans) | Override Table 2 where approved; not available here |

### 8.2 Numbers modelled

- **Classes**: low-rise up to 10 m, multi-storey to 24 m, high-rise over 24 m.
- **Density and FAR** (art. 14, Table 2, inside the Inner Ring): residential multi-storey 33% / 1.8, high-rise 25% / 2.5; commercial, office and hotel multi-storey 50% / 2.0, high-rise 50% / 4.0. Low-rise uses the multi-storey row.
- **FAR cut** (art. 14, Table 3): without an approved detailed plan the Table 2 FAR is cut 20% (plots up to 1,000 m²), 15% (to 3,000), 10% (to 7,000), 5% (above). The switch "An approved detailed plan sets this plot's FAR" turns the cut off and uses Table 2 as it stands.
- **From the road** (art. 34), by height h and road width D: h up to 24 m 3 m (D over 24 m: 5 m); to 60 m 8 m (10 m); to 100 m 10 m (15 m); above 15 m (20 m).
- **From boundaries** (art. 33), Puxi inner-ring factors: residential north and south boundaries 0.5 × height (at least 6 m low-rise, 9 m multi-storey), high-rise 0.25 × height at least 12 m; east and west 0.25 × height (at least 2 m / 4 m), high-rise 0.2 × height at least 12 m. Non-residential: north and south 3 m / 5 m / 0.2 × height at least 12 m; east and west 6.5 m for a high-rise, otherwise 3 m (half the 6 m fire spacing).
- **Height line** (art. 49): H ≤ 1.5 × (road red-line width + setback).
- **Facade width** (art. 50): at most 80 m up to 24 m, 70 m to 60 m, 60 m above; measured along the road.
- **Smallest plot** (art. 18): 2,000 m² for a high-rise home, 3,000 m² for a high-rise public building, 1,000 m² multi-storey, 500 m² low-rise home.
- **Green space** (art. 54): a concentrated green area of at least 10% of a residential plot, 5% otherwise.
- **Parking**: one space a home (2021 standard, "一户一位"); offices 0.6 per 100 m² (0.7 cap) in zone 1; hotels 0.5 per room (2006 table, three-star and above).

### 8.3 Calls

1. "Main orientation" boundaries are read as the north- and south-facing ones, because Shanghai homes face south; the edge's outward direction decides.
2. Mid-rise residential boundary factor: the table gives minimums of 9 m (north/south) and 4 m (east/west); the 0.5 and 0.25 factors of the low-rise row are applied to it.
3. Only inside the Inner Ring is modelled. The rows for between the rings (high-rise residential 25% / 2.0, high-rise commercial 45% / 3.5) are not wired in.
4. Spacing to neighbouring homes (art. 23 to 31, winter-solstice sunlight) needs the neighbours' heights and windows and is shown as an information row.
5. Open-space bonus (art. 20, up to 20% more floor area) and the sky-exposure area rule for tall frontages (art. 49(2)) are not modelled.
6. OpenStreetMap coverage in central Shanghai is uneven: Lujiazui had 3 buildings in a 190 × 165 m box, the Taikang Road area 13.

### 8.4 Sources

- Technical Regulations (2010 text): https://ghzyj.sh.gov.cn/nw2522/20231011/cae7434a8d4f4323a0dadfe0dd881421.html
- DG/TJ 08-7-2021 commentary §5.2: http://m.jianbiaoku.com/webarbs/book/162658/4742492.shtml
- DG/TJ 08-7-2014 §5.2: http://m.jianbiaoku.com/webarbs/book/10837/1176634.shtml
- DGJ 08-7-2006 tables: https://www.chinautc.com/upload/fckeditor/上海市建筑工程交通设计及停车库设置标准.pdf

## 9. San Francisco (added December 2026)

Rule set: `app/src/rules/sf.ts`. Demo plot: 901 Van Ness Avenue at Ellis Street (the old Packard showroom lot), about 2,790 m², 76 m deep from Van Ness. RC-4, Van Ness Special Use District, 130-V height and bulk district. Van Ness taken as 125 ft (38.1 m), Ellis Street as 21 m.

### 9.1 Which law applies

| Layer | Instrument | Used for |
|---|---|---|
| Zoning | San Francisco Planning Code: sec. 209.3 (RC districts), 124 (FAR), 134 (rear yard), 135 (open space), 151 (parking), 243 (Van Ness SUD), 253.2, 260, 270 | FAR, rear yard, open space, height, use |
| Height map | Zoning Map HT02, as amended by the Family Zoning Plan (signed 12 Dec 2025, in effect 12 Jan 2026) | 130 ft |
| Building code | California Building Code sec. 403 | High-rise above 75 ft |

### 9.2 Numbers modelled

- **FAR 7.0:1** in the 130-ft district of the Van Ness SUD, homes included (sec. 243(c)(1)); no density limit (sec. 243(c)(2)).
- **Height 130 ft (39.6 m)**: the lot's mapped district. Over 50 ft needs conditional use on Van Ness, and the Commission may ask for up to 20 ft setback above 50 ft (sec. 243(c)(7), 253.2): information row.
- **Rear yard** (sec. 134): 25% of lot depth, at least 15 ft, from the lowest floor with homes. In the Van Ness SUD the Zoning Administrator can modify it (sec. 243(c)(6)): the switch "Rear yard modified" removes it and adds an information row. No front or side setbacks in RC-4.
- **High-rise**: occupied floor over 75 ft (CBC 403).
- **Usable open space** (Table 135A, RC-4): 36 sq ft private or 48 sq ft common a home; ground open space is compared with the common figure and anything short is left as an information row, because roof decks and balconies also count.
- **Parking**: no minimum (sec. 151 as amended in 2018).

### 9.3 Calls

1. Lot depth is measured from the widest road (Van Ness); the rear is the edge parallel to it. On a corner lot the Zoning Administrator may read it differently.
2. The rear yard is applied to every floor, the strict reading; in practice homes often start above a ground floor of shops.
3. The Family Zoning Plan's local-program heights are not read lot by lot; the panel says to check the adopted map.
4. Bulk limits (sec. 270, V district) are an information row, not drawn.
5. Use: homes are permitted; hotels need conditional use in RC-4; offices are left as "check the use table".
6. The time zone is UTC−8 all year (no daylight saving), so summer shadows are an hour off.
7. OpenStreetMap has every building around the lot, most with heights (28 in a 175 × 165 m box).

### 9.4 Sources

- Planning Code sec. 243: https://codelibrary.amlegal.com/codes/san_francisco/8603be9c-75e74ea5-be6f-d64d913f45ba/sf_planning/0-0-0-20577
- Sec. 253.2 and 260: https://codelibrary.amlegal.com/codes/san_francisco/8603be9c-75e74ea5-be6f-d64d913f45ba/sf_planning/0-0-0-21453
- Rear yard and Van Ness practice: Planning Commission case reports 2015-012729CUA (600 Van Ness), 2015-012577CUA (1200 Van Ness), 2018-013413CUA (1001 Van Ness), https://commissions.sfplanning.org/cpcpackets/
- Family Zoning Plan: https://sfplanning.org/sf-family-zoning-plan
