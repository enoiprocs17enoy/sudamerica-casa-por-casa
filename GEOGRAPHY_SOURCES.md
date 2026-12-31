# Geography and substrate — v9.2.0

Coastline: Natural Earth 1:50m land polygons (public domain), already bundled in world-land-*.js. Local land masks use a 100 km square at 1024 samples, with an urban dry apron. These are schematic, not surveyed shorelines.

Substrate: RESOLVE Ecoregions 2017, Dinerstein et al., An Ecoregion-Based Approach to Protecting Half the Terrestrial Realm, https://doi.org/10.1093/biosci/bix014. License CC-BY 4.0: https://creativecommons.org/licenses/by/4.0/ . Dataset: https://developers.google.com/earth-engine/datasets/catalog/RESOLVE_ECOREGIONS_2017 . Public distribution: https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/Resolve_Ecoregions/FeatureServer/0 .

This project extracts biome 13 (deserts and xeric shrublands) and biome 11 (tundra), simplifies polygons by 0.025 degrees, and omits very small fragments and Antarctica. Desert classification describes a regional arid substrate; it does not assert that every desert is dune sand. Urban lawns remain cultivated gardens. Irrigated valleys and non-arid regions remain distinct. This is regional approximation, not parcel-level land-cover data.

Intercity roads share the map graph and local east/north directions. Connections terminate at actual graph destinations; roads beyond the regional view are clipped inside atmospheric fog. No synthetic island loops are added. Mountain roads use contour search and follow the actual triangulated terrain surface.

Biome weights are spatially softened before shading; vegetation density uses the same continuous weights. Far woodland uses procedural instanced silhouettes and canopy patches up to 52 km, overlapping the near geometry from 4.7 to 6.6 km. Neighbor previews use east/north projection from the same coordinates as road endpoints. Scene handoff rebases camera coordinates without rotating the view. These are regional approximations, not surveyed terrain or real building reconstructions.


## v9.27.1 — correzione longitudini dei biomi
I poligoni vengono ora srotolati in modo continuo prima della proiezione locale: le regioni al lato opposto del globo non possono attraversare la città osservata. Corretto anche il trattamento delle cavità nei poligoni sovrapposti. Verifica automatica sulle coordinate di 236.953 città contro un calcolo geografico indipendente: zero discrepanze. São Paulo non è più classificata come deserto; deserti reali e tundra conservati. La fonte resta una classificazione regionale RESOLVE 2017 semplificata, non una mappa del suolo a livello di singolo edificio.


## v9.28.0 — complete environmental classification
The previous renderer equated all RESOLVE biome 13 with bare sandy desert. It now uses all 14 biomes, 847 source features and 91,484 polygons, downloaded 2026-11-18 with maxAllowableOffset 0.005 degrees. RESOLVE 2017, CC BY 4.0: https://services.arcgis.com/P3ePLMYs2RVChkJx/arcgis/rest/services/Resolve_Ecoregions/FeatureServer/0 .
Climate: Beck et al. (2023), Scientific Data 10,724, https://doi.org/10.1038/s41597-023-02549-6 , CC BY 4.0. Historical 1991–2020 classes remain at the original 1/120 degree grid. COG distribution: https://data.naturalcapitalalliance.stanford.edu/dataset/sts-b04939b0df93eb3f4305a065933c66122a0edc6fa425b157b99aa7b4b4446d20 . Two-degree latitude bands are loaded for the current city; at most four decoded bands are retained.
Bare arid ground requires xeric biome AND BWh/BWk climate. Dry forests, xeric scrub, savannas, Mediterranean vegetation and tundra have distinct tints and tree densities. Boundaries are blended. Coastline masks remain 1024-square; environmental textures use 256-square smoothly filtered fields, consistent with kilometre-scale source data.
Coastal gaps use the closest ecoregion within 2.5 km. Climate ocean-cell gaps use the closest pixel within two pixels. Seventeen quarter-degree cells covering nineteen catalogue locations absent from both sources use a derived, coarser NASA POWER MERRA-2 monthly climate estimate: https://power.larc.nasa.gov/docs/services/api/temporal/climatology/ . Requests and periods are preserved in climate-supplement.json. The Maldives moist-forest biome is supported by https://www.cbd.int/pa/doc/dossiers/maldives-abt11-country-dossier2021.pdf . Visitors never call a remote climate API.
All 236,953 catalogue coordinates in 246 country/territory files were checked: 233,567 inside source polygons; 3,060 bounded coastal assignments; 326 regional climate estimates; zero unclassified entries. The latter groups are approximations. All 235,132 available source climate pixels match the original 1-km GeoTIFF. 7,191 locations no longer receive the previous desert appearance. This simulates regional ecology; it is not current satellite land cover or parcel-level soil mapping.


### Neighbor previews and flight clearance (v9.28.0)
Preview roof/body footprints reserve free space outside developed city blocks and regional roads, and cannot overlap other preview buildings. Geographic city centers and directory entries are unchanged. Centers inside the current urban fabric are entered explicitly from their label/menu; automatic handoff inside active blocks is suppressed. Flight collision grids cover complete city bird/balloon orbits plus 120m, rather than indexing entire 100km mountain bounding boxes. Nearby terrain triangles remain collision obstacles. Regression: 441 actual terrain raycasts, 500 equal local queries, 20,000-instance reference checks, crowded 31-city preview fixture with no building/block/road overlaps.


## v9.29.0 — growth-aware urban areas
Regional urban components use complete permanent lot-template bounds for each known city population and shop count, including unlocked civic parcels and milestones above 6,000 homes. Population growth recomputes components; intersecting footprints share one regional representation. The active component never spawns independent miniature cities or city labels over the open city. Other components use one representative preview and label; every original center remains in the nearby-places menu and retains its own houses/points. Real geographic coordinates, roads and building lots are unchanged. This is a visual agglomeration rule for the procedural game, not a change to administrative borders.

District metadata: GeoNames cities500 snapshot already bundled in the project, CC BY 4.0. 10,779 PPLX identifiers are recognized as sections of a populated place: https://www.geonames.org/export/codes.html . São Paulo official district references: https://prefeitura.sp.gov.br/licenciamento/w/servicos/312207 . No city-name special cases are used. Menu descriptions are provided in all ten supported languages.

Tests compare predicted bounds against actual allocated lots at 1–200,000 homes. Growth grouping was exercised on real São Paulo-region coordinates at 100, 500, 5,000, 20,000 and 100,000 homes, and on a growing neighboring city whose center remains outside the active city. These are layout/placement tests, not rendering-performance claims at 200,000 homes.


## v9.30.0 — adaptive 3D geographic scale
Replaces visual urban agglomeration. Every center retains its independent name and preview. A single isotropic horizontal geographic scale is calculated from all pairs of complete city footprints (permanent homes, shops and civic parcels, plus safety margins). The scale expands center distances enough to reserve nonintersecting city discs; building dimensions stay unchanged. Roads, coastlines, biome sampling and neighboring centers share this same projection. The 2D geographical map and source coordinates remain unchanged. All places remain in the directory with real geographic distances. Scale changes occur behind the city loading transition; camera handoff rebases relative to the destination. Coincident source coordinates use deterministic offsets only where bearing is undefined. This is a game cartographic representation: 3D center distances are intentionally expanded, not a claim of real-world metric accuracy.
Tests: complete lot bounds through 200,000 homes; all 9,316 city pairs in the São Paulo region per growth step; growing neighboring city; coincident coordinates; every independent preview retained; bearings preserved; coastline and biome sampling use matching scale. These are geometric correctness tests, not FPS claims at high populations.

Regional usability checks: zoom supports a broader 3D regional view (up to 24 km camera distance), with distance-aware fog. Offscreen city travel opens the destination behind the loading screen rather than flying outside the rendered terrain. Labels avoid the player interface and each other, preserving a leader line when displaced. Neighbor LOD buildings sample the same permanent house-lot template as the full city: near centers use more samples and far centers fewer, with no change to permanent data.


## v9.31.0 — worldwide hub search and country outlines
The hub searches all 236,953 GeoNames places independently of the loaded country. The offline name index is split into 128 compressed query buckets; only the requested bucket is fetched, with a bounded runtime cache. Selecting a city loads its country and synchronizes the country selector before navigation. Resident lookup includes registered demonstration comments (lazza, dassell) and homes from the current/recently opened cities; unknown usernames are never invented or looked up on Instagram. All registered comments remain searchable across cities. Stale asynchronous results are discarded.
Country aliases include all ten supported Intl.DisplayNames languages plus the source names. Every one of the 246 catalogue countries/territories has a Natural Earth polygon: 50m admin-0 countries, supplemented with 10m map units for the 11 territories missing at 50m. Country search frames the main geographical area, outlines and highlights it, and stays in map mode. Remote overseas polygons remain part of the highlight but do not force the principal region to become tiny.
Sources (public domain): https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson and https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_0_map_units.geojson . Place data: existing GeoNames cities500 snapshot, CC BY 4.0. These map outlines describe the Natural Earth dataset, not a legal delimitation of disputed borders.
Tests: 2,460 country-name language lookups, all 246 country polygons and finite view bounds, city searches across unloaded countries with accents/case, username navigation across cities and query cache reuse. Existing urban-space, identity and language-catalogue checks are preserved.


## v9.32.0 — varied simulated preferences
Each simulated house has an independent, deterministic choice among the existing eight paint palettes, four variants of each garden decoration, four lawn tones, and standard/Premium design. Approximately 35% of simulated homes use Premium. Existing point thresholds still gate decorations; named comment examples keep their existing point scores. Lawn surfaces remain inside permanent parcels, retain grass texture and receive shadows.
Each activity without a manual override receives independent simulated points across all eight evolution tiers (weighted toward early stages), a paint from the existing eight palettes, a forecourt finish and standard/Premium design (approximately 30% Premium). Business-specific structure, branding and 3D signs are unchanged. Manual values, including zero points, the first color/decoration and explicitly standard design, always override generated defaults. Defaults are derived from stable city ID, property ID and independent choice channels; they are not rerolled by reopening or growing a city. Nothing is purchased and no subscription state is written to the server. Colors continue to use existing per-instance tinting.
Tests cover 10,000 simulated homes, 2,400 businesses, every choice category, city differences, reload stability and manual zero/false overrides. House parcel checks: 3,072 configurations and over 2.18 million components without overflow. Business parcel checks: 1,536 configurations, plus all 27 existing civic structures, without overflow. Worldwide search/data remain in their previously verified release31 directory; biome data remain in release28.

### Search results for places with the same name
Regional labels in releases/9.36.1/regions/ are derived from GeoNames admin1CodesASCII, via cities.json 1.1.67 (https://www.npmjs.com/package/cities.json/v/1.1.67), joined to the bundled GeoNames cities500 snapshot using country and administrative codes. Only names for same-country collisions are retained, grouped by search bucket modulo 16. Population figures used as a tie-breaker are GeoNames estimates, separate from the virtual population. Source https://www.geonames.org/ · CC BY 4.0 https://creativecommons.org/licenses/by/4.0/.

### Multilingual place search

The city-names-v1 index is derived from the bundled GeoNames cities500 catalogue and alternate names distributed with [geonamescache 3.0.2](https://pypi.org/project/geonamescache/3.0.2/). Place data and regions © [GeoNames](https://www.geonames.org/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Alternate names are joined by GeoNames ID and country. The site keeps the original catalogue's IDs, names, population and coordinates. Regional labels use the admin1 source above. Additional spellings include local search hints and simplified/traditional Chinese lookup variants generated offline using the TSCharacters and STCharacters tables from [OpenCC](https://github.com/BYVoid/OpenCC) via [opencc-python-reimplemented 0.1.7](https://pypi.org/project/opencc-python-reimplemented/0.1.7/) (Apache-2.0). Generated spelling variants are search aids, not official names.

The index normalizes case, punctuation and accents and retains distinct writing systems. It covers all catalogue entries. Alternate names vary by locality and language and may include historical names or transliterations. A spelling match is ranked using population, the primary name and the extent of alternate-name coverage. Adding a country or administrative region can distinguish homonyms. Matching uses the same lookup for the global search and country picker, independently of the interface language.

Each of the 512 gzip JSON files is keyed by up to three normalized Unicode characters. Rows contain GeoNames ID, country, primary name, population, region, a flag for at least 30 normalized spellings, and the relevant alternate spellings. Common prefixes also have an index keyed by the next letter. Only the requested file is fetched and a bounded cache is kept in memory. The old search data remain available for earlier releases, country borders and fallback.

## Localized city and region labels

The ten language files in `releases/9.36.1/locales/places-v1/` use [GeoNames](https://www.geonames.org/) place data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), including language-specific names via [i18n-cities 1.3.0](https://www.npmjs.com/package/i18n-cities/v/1.3.0) and administrative names via [cities.json 1.1.67](https://www.npmjs.com/package/cities.json/v/1.1.67). Additional labels come from the public-domain Natural Earth 1:10m [populated places](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_10m_populated_places.geojson) and [admin-1 regions](https://github.com/nvkelso/natural-earth-vector/tree/ca96624a56bd078437bca8184e78163e5039ad19/10m_cultural) datasets.

MundoCity matches city names by GeoNames ID, checks Natural Earth matches against country and coordinates, and uses nearby name matches where needed. Regional names use the country and first-level administrative code. Changes include curated common spellings, filtering ambiguous matches and retaining just city labels that differ from the catalogue. When a translation is missing, the catalogue name remains available. The 64 prefix buckets in `terms/` supplement the search index with localized spellings across languages. Only the selected locale and requested search buckets are downloaded.

## Local time and daylight

The clock in the 3D city uses IANA time zone identifiers from [GeoNames](https://www.geonames.org/) via [geonamescache 3.0.2](https://pypi.org/project/geonamescache/3.0.2/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The derived city-zones-v1.json groups those identifiers by country and administrative area with exceptions by place ID. The browser applies its time zone and daylight saving rules. For 2,091 out of 236,953 catalogue entries without a matching zone in this snapshot, the zone is inferred from places in the same administrative area or country, using the closest coordinates when multiple zones apply. Legacy city IDs are matched by country and proximity. Local times near zone boundaries may be approximate.

The automatic lighting preset uses a separate solar elevation estimate from UTC, latitude and longitude, with morning or evening light around the horizon. Rendering does not require the clock file. Opening the automatic clock fetches the shared file from this site without sending the selected city's coordinates.

## Regional scenery in 3D · landscape-v1

The city catalogue continues to use GeoNames. The 2D world map and the gameplay
graph have their original scale and sources. The enhanced 3D scene reads one
local tile for the chosen location. Nearby cities can share that tile. A network
failure, invalid tile or slow download falls back to the original regional map.
No coordinates are sent to third-party terrain or transport services.

### Sources and simplification

- [Natural Earth vector 1:10m](https://github.com/nvkelso/natural-earth-vector/tree/ca96624a56bd078437bca8184e78163e5039ad19),
  public domain. The physical layers are land, minor islands, lakes and rivers
  with lake centerlines. Cultural layers provide roads and railroads. Ferry lines,
  tracks, intermittent streams and lake centerlines are excluded. Roads and
  railways are generalized cartographic features, with uneven coverage and dates.
  They do not indicate whether a particular line operates today.
- NOAA National Geophysical Data Center, ETOPO5 Earth Surface Topography, public
  domain, [NetCDF copy used in this build](https://github.com/gustavo-marques/3D_global_visualization/blob/62afb38fd6c745a5000301b237c906cfd1822f93/etopo5.nc).
  Grid spacing is five arc minutes, about 9 km north to south. Positive heights
  are stored using square-root quantization and interpolated across the scene.
  Elevations are relative to the playable centre, with exaggerated ridges and
  procedural fine relief. The central lots are flat. The water shader represents
  distance from shore, without actual bathymetry.
- Vegetation uses the RESOLVE and Beck classifications credited above. Field
  patterns, access roads, traffic, trees, train movements, night lighting
  and bridge structures are illustrative. No satellite imagery is required.

The regional projection preserves geographic directions. As in earlier releases,
a common scale between 1 and 2 accommodates playable parcels. Banks and river
widths are simplified. Short reaches may bend around the active dry apron.
The Bosphorus has three schematic highway crossings, including two interpolated
approaches missing in the source and an adjustment to the middle crossing.
None of the linework is intended for navigation. The historic Rome scene keeps
its separate treatment.

### Rebuild and verification

Put the .shp and .dbf pairs for ne_10m_land, ne_10m_minor_islands,
ne_10m_lakes, ne_10m_rivers_lake_centerlines, ne_10m_roads and
ne_10m_railroads in one directory alongside etopo5.nc. With NumPy, SciPy,
Shapely 2 and pyshp installed, run the following from the repository root.

    python tools/build-landscape.py /path/to/inputs releases/9.36.1/landscape-v1
    node --test paesaggio.test.mjs traffico.test.mjs scuola.test.mjs

Each 5° cell includes a latitude-adjusted margin for the 100 km scene.
Rows start at the south pole and columns at longitude −180°. Linear features
and polygon rings use millidegree offsets stored as signed 16-bit integers.
The tile cache holds three entries. Nearby towns use interactive geographic labels
without placeholder buildings or emissive patches. Distant roofs
merge into blocks and street-level meshes are excluded from the regional
camera layer. The mobile renderer still adjusts resolution under sustained load.

## Territorio mondiale C6 per la versione 9.36.1

La mappa 2D conserva le coordinate GeoNames. Per la scena regionale, ogni località pubblica ha una cella distinta, indipendente dal numero di case e dall'ordine di visita. La griglia di riferimento usa 1.550 colonne per grado di longitudine e 2.224 righe per grado di latitudine, con origine a 9,08° E e 45,825° N. La longitudine si richiude all'antimeridiano. I lati sono circa 50 metri all'altezza del Ticino, con larghezza variabile in funzione della latitudine.

Il catalogo risolto comprende 236.965 identificativi utilizzabili dopo aver associato le voci storiche alle località GeoNames. Il file `territory-v1.json` contiene solo le correzioni di 1.890 centri. Le 503 località del piano C6.1 mantengono le celle di partenza. Per gli altri centri il controllo usa Natural Earth 1:10m, strati land, minor islands e lakes. Per 2.343 posizioni prive di una cella asciutta libera entro il raggio di ricerca, il piano privilegia il riferimento del catalogo e la piattaforma urbana del terreno originale. I confini amministrativi e i corsi d'acqua minori non hanno una verifica catastale globale.

La navigazione usa un solo canvas WebGL per il globo, il paesaggio regionale, gli isolati e il dettaglio stradale. Il rilievo globale deriva da NOAA ETOPO5. Avvicinandosi, si usano le tessere locali del paesaggio e gli edifici dei profili originali. I livelli più lontani aggregano i volumi e amplificano le sagome per leggibilità. Dati e modelli vengono richiesti in background. La prima visita dipende dalla rete. In assenza di WebGL resta la mappa di compatibilità.

La C6 mondiale mantiene i lotti iniziali e riserva una griglia virtuale di 83 per 83 settori per località. Sono utilizzabili i primi 6.800, ciascuno con 5.000 indirizzi, fino a 34 milioni per città. L'indice del settore è la parte intera di (numero casa − 1) / 5.000. Il settore iniziale conserva la pianta storica. I successivi crescono dal lato di ingresso, adiacente a un settore precedente. La posizione di ogni lotto dipende dall'indirizzo e dal piano congelato. Cambiare popolazione o ordine di visita lascia invariati i lotti. I conteggi della demo restano quelli iniziali. Il registro pubblico conserva il vincolo di unicità per città e numero di casa.

Le ampiezze in `c6-clearance.json` tengono conto delle città vicine anche oltre il meridiano di cambio data. Per riprodurre le ampiezze e la griglia delle quote usare `node tools/build-c6-spans.cjs` e `python3 tools/build-c6-relief.py /dati/etopo5.nc` con SciPy e NumPy. Conservare il catalogo, le correzioni e le ampiezze insieme. Controllare ogni eventuale variazione prima di aggiornare gli indirizzi in uso.

Per ricostruire il file delle correzioni con le medesime fonti, dalla radice del progetto usare Node.js, Python, NumPy, PyShp e Shapely 2. Confrontare il risultato con il piano precedente prima di sostituirlo in occasione di aggiornamenti del catalogo.

```sh
python3 tools/build-territory.py /dati/natural-earth-10m /dati/c6/piano.json /tmp/territory-v1.json
cmp /tmp/territory-v1.json releases/9.36.1/territory-v1.json
node --test territorio.test.mjs paesaggio.test.mjs traffico.test.mjs
```

## C7 e crescita dei quartieri

La C7 conserva la cella di ciascuna città e la disposizione delle prime 5.000 case della C6. Dalla casa 5.001 il piano di espansione usa tre forme orientabili. La forma compatta ha un margine irregolare. Quella allungata segue l'asse di un fiume o di una valle. Quella costiera privilegia l'entroterra. Il piano apre ogni settore sul lato di uno già abitato e unisce i due ingressi con la rete stradale. Il numero di case determina solo quanti indirizzi del piano sono attivi.

Le direzioni derivano dai segmenti di costa, laghi e fiumi di Natural Earth e dalle differenze di quota di ETOPO5 già incluse in `landscape-v1`. Sono preferenze di crescita. La risoluzione di queste fonti e la compressione geografica delle città impediscono di garantire che tutti i singoli lotti coincidano con terreno edificabile reale.

`node tools/build-c7-growth.cjs` prepara il file `world-growth-v1.js` fuori dal browser. Il generatore conserva gli orientamenti pubblicati e controlla che gli ordini e gli indirizzi siano riproducibili. Modificare un piano pubblicato cambierebbe la posizione delle case. I dati dei piani sono indipendenti dalla lingua, dal dispositivo e dalla disponibilità della rete durante la navigazione.

La vista 3D condivide il contesto WebGL tra globo e strada. Le case sono raggruppate per il disegno in gruppi di 4 per 4 isolati, al massimo 192 case ciascuno. La scheda e il registro mantengono il proprio settore di 5.000 indirizzi. I profili compressi hanno un limite di 10 MiB sui dispositivi che segnalano fino a 4 GiB di memoria e di 20 MiB sugli altri. Questo limite riguarda solo la cache dei profili. La geometria attiva, il catalogo e le texture occupano memoria aggiuntiva.

Con `node --test territorio.test.mjs` si controllano la separazione dei centri mondiali, le rotazioni dei piani, i collegamenti stradali e la capienza logica di un miliardo di case in 4.000 località simulate. La prova verifica intervalli interi di indirizzi, assegnando 34 milioni a entrambe le località adiacenti più grandi. Nessun dato di prova viene scritto sul registro.

## C8 e livelli di dettaglio del mondo 3D

**Regola per gli sviluppi futuri di MundoCity.** Ogni oggetto del mondo 3D deve prevedere livelli di dettaglio (LOD) coerenti con il suo originale, anche durante il caricamento. Questa regola vale per case, negozi, opere, veicoli, persone, vegetazione e nuovi profili. Conservare sagoma, proporzioni, orientamento, colore e particolari riconoscibili. Eliminare prima i dettagli che coprono meno di un pixel. Lasciare visibile il lotto quando la rete deve ancora fornire il modello. Usare l'impronta degli isolati occupati quando alla scala della mappa le singole case diventano indistinguibili. Verificare sempre con zoom in entrambe le direzioni, prima su schermi piccoli e CPU limitata.

Le case e i negozi condividono la scelta del modello, la variante, il lotto e le finiture con la scena stradale. Le sagome vengono preparate fuori dal telefono con cinque proiezioni di ciascun modello. I due livelli più leggeri riusano lo stesso insieme di vertici. I riferimenti civici derivano dalle forme e dalle coordinate delle piazze già incluse nel progetto, con le attribuzioni OpenStreetMap riportate nelle fonti originali. Le aree verdi delle piazze generate usano lo stesso piano della strada. I modelli speciali e gli arredi minuti possono completarsi all'arrivo della scena stradale.

Per aggiornare i modelli, eseguire dalla radice del progetto con la versione Node usata per il rilascio.

- `node tools/build-c8-lod.cjs` rigenera le risorse dei profili e l'indice con le impronte delle sorgenti e dei file prodotti.
- `node tools/build-c8-squares.cjs` rigenera le geometrie dei monumenti e il loro indice quando cambiano le piazze o i modelli civici.
- `node --test lod.test.mjs territorio.test.mjs paesaggio.test.mjs scuola.test.mjs traffico.test.mjs` verifica corrispondenza geometrica, colori di origine, indirizzi, crescita e regressioni.
- Confrontare anche le viste su un dispositivo fisico, con rete lenta, dopo una visita precedente e durante un cambio di città. Distinguere le misure di fluidità reali da quelle ottenute con il rendering software.

Il browser può conservare in Cache Storage le sole risorse architettoniche statiche versionate. La cache C8 mantiene al massimo due profili completi e otto risorse leggere, dimezzati sui dispositivi con poca memoria o pochi core. I record di case, abitanti e preferenze personali restano esclusi. La navigazione può continuare anche quando il browser rifiuta la cache. La prima visita richiede la rete.

## C9 e caricamento progressivo

Alla scala del territorio si usano le impronte del piano di crescita. Ogni settore conserva il proprio orientamento e l'ultimo conserva solo gli isolati occupati. Quando un intero isolato si riduce a pochi pixel, una texture filtrata riutilizzabile da 512 × 512 riassume lo stesso piano. La mappa 2D di riserva viene preparata su richiesta se il 3D è indisponibile.

Per ogni edificio il primo pacchetto contiene una selezione delle parti originali. I due livelli successivi aggiungono geometria dalla stessa revisione in funzione dei pixel proiettati e del carico durante il gesto. La scena stradale fornisce il livello completo. Nel cambio di livello mantenere sempre l'identità di lotto, variante, orientamento, vernice e tetto. Le soglie in entrata e in uscita sono diverse per evitare oscillazioni durante lo zoom. Conservare il pacchetto C8 corrispondente per recuperare una prima richiesta C9 fallita.

- Rigenerare prima gli asset C8 quando cambia la sorgente di un profilo. Eseguire poi `node tools/build-c9-stream.cjs` dalla radice. Pubblicare insieme `lod-index.js`, `lod-stream.js` e i relativi file binari. La prima parte compressa di ogni profilo deve restare entro 100.000 byte.
- Per aggiornare le coste eseguire `node tools/build-c9-coast.cjs` e riportare in `index.html` il percorso generato. I sette file Natural Earth restano le sorgenti. Il generatore confronta tutte le coordinate prima di salvare. Le correzioni delle isole si applicano dopo la decodifica, come nella C8.
- Eseguire `node --test lod-stream.test.mjs lod.test.mjs territorio.test.mjs paesaggio.test.mjs scuola.test.mjs traffico.test.mjs`. Verificare anche la prima visita, i cambi rapidi di destinazione, il recupero a rete interrotta e una panoramica con 34 milioni di indirizzi. Controllare i tempi dei fotogrammi durante i gesti, separandoli dal consumo a schermo fermo.

## C10 · Primo globo, quartieri e facciate

Il primo globo usa lo stesso litorale Natural Earth della C9, incluse le correzioni delle isole. Ogni campione del rilievo iniziale riassume 8 × 8 celle di `world-height.bin`. La griglia completa arriva senza perdita di precisione. La navigazione può cominciare mentre si caricano le coste. Le strade aspettano le coste complete e le correzioni prima di costruire il grafo.

Per ogni profilo, il pacchetto `core` conserva la geometria iniziale delle abitazioni e delle opere. Il pacchetto `extra` aggiunge le parti specifiche dei negozi avanzati quando servono. Il pacchetto `polish` conserva tutti i vertici e gli indici del dettaglio C9 e aggiunge finestre ricavate dal modello di strada solo quando una parete del modello leggero le sostiene. I livelli condividono la posizione del lotto, l'orientamento e la tavolozza del proprietario. Mantenere questa corrispondenza anche per i prossimi profili. Conservare i pacchetti C8 e C9 per il recupero in caso di rete instabile o aggiornamento incompleto.

1. Dopo l'aggiornamento delle coste C9, verificare il riferimento `data-coast` in `index.html`. Rigenerare anche il globo dopo le modifiche a isole o rilievi con `node tools/build-c10-globe.cjs`.
2. Dopo la generazione dei pacchetti C8 e C9 eseguire `node tools/build-c10-lod.cjs` dalla radice. Ricostruire anche dopo le modifiche ai criteri di riconoscimento delle finestre in `city-models.js`. Pubblicare insieme gli indici aggiornati e i file con le rispettive impronte.
3. Eseguire `node --test --test-concurrency=2 *.test.mjs`. Confrontare anche il primo globo, il passaggio a due dita e la vista di strada su uno schermo piccolo. I tempi del browser con rendering software vanno distinti dalle misure sul telefono.

## C14 · Coordinate di coste, fiumi e campi

La camera esprime la distanza in raggi terrestri. Per proiettare il terreno dalla regione alla strada usare il centro riservato da `WorldStream.ref`, l’origine del settore e i due passi angolari C6. `WorldCamera.landFrame` converte questi dati in una posizione geografica e in unità di gioco per metro. La dimensione delle case è compressa per lasciare spazio alla crescita degli altri centri. Non usare le distanze della griglia stradale come metri dell’atlante.

Il globo lontano usa il contorno semplificato C9/C10. Nella regione caricata i vettori di `landscape-v1` alimentano la porzione locale del globo, il terreno e le maschere stradali. Il tracciato dei fiumi è smussato in coordinate angolari. I lotti conservano il margine asciutto di gioco. Le larghezze dei fiumi sono indicative e i campi sono decorativi. La vegetazione minuta si filtra con le mipmap su griglie geografiche fisse. I browser con OffscreenCanvas possono riutilizzare i vettori nel worker per un dettaglio di riva di 256 × 256 pixel senza altre richieste di rete.

Verificare con `node --test paesaggio.test.mjs world-camera.test.mjs`. Su Londra e Mindelo controllare anche un punto lontano dal centro dello schermo, nell’andata e nel ritorno dello zoom. Un terreno può essere continuo fotogramma per fotogramma anche se la scala geografica è sbagliata.

## C17 · Coste e valli

Le rive e i tracciati idrografici delle aree dettagliate provengono da
[OpenFreeMap](https://openfreemap.org/) e OpenMapTiles, dati
[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
I dati geografici derivati mantengono la licenza
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
Sono disponibili in `releases/9.36.1/c15/` e `releases/9.36.1/c16/`.

Le aree di Milano–Bellinzona, Napoli, Mindelo e Monaco usano i contorni
di livello 11. Le otto aree costiere di livello 14 usano le tessere
OpenFreeMap della versione 20261220_080001_pt. La griglia di 64 metri del
Ticino integra corsi d'acqua, boschi e rilievi da 49 tessere di livello 13.
Le località e le quote puntuali provengono da
[GeoNames](https://www.geonames.org/) con licenza
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Il globo semplifica le stesse coste di Natural Earth 1:10.000.000
(pubblico dominio) del terreno regionale. Le altezze fra i punti rilevati,
la posizione degli isolati, la larghezza della spiaggia e gli arredi
sono adattamenti grafici per il gioco. Fiumi minori, porti e isole possono
apparire semplificati.

## C18 · Colore del pianeta, rilievi e acqua

La tavolozza del globo deriva dai biomi RESOLVE 2017 e dalle classi
climatiche storiche di Beck et al. (2023), con attribuzioni e licenze
CC BY 4.0 riportate sopra. MundoCity ricampiona le due fonti a 512 × 256
celle e le trasforma in indici di colore. Il rilievo di dettaglio usa
le stesse quote ETOPO5 già incluse nelle tessere del paesaggio.

Le tinte dei fondali, il riflesso del cielo, le onde, le nubi e la neve
sulle creste sono effetti illustrativi. La linea di costa, le quote e
le posizioni degli edifici restano indipendenti da questi effetti.

## C19 · Luce e paesaggio

Per distinguere le creste dalla foschia, il calcolo usa il dislivello
rispetto alla quota locale e la distanza sul terreno. La trama delle
rocce resta orientata rispetto alle coordinate geografiche. Il colore
delle acque basse, delle nubi e delle luci serali è illustrativo.
Le fonti per coste, quote, biomi e insediamenti restano quelle della C18.

## C20 · Continuità del litorale

La battigia segue la curva dei quartieri costieri. Alle estremità dei
promontori, la sabbia e il fondale si raccordano alla costa geografica.
Sono elementi illustrativi, come gli ombrelloni e le passerelle.
Le coordinate degli edifici e le fonti della C19 restano invariate.
