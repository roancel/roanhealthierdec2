# Hospital tower assets

All textures and models are served locally. The near waterfront, hospital, furniture placement, luminaires, emissive fixtures and Sphero traffic are assembled in Three.js.

## Photography, scans and materials

The following assets come from Poly Haven under [CC0](https://polyhaven.com/license).

| Local files | Source | Artists |
| --- | --- | --- |
| dusk-sky.webp, dusk-1k.hdr | [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) | Dimitrios Savva, Greg Zaal, Jarod Guest |
| river-skyline.webp | [Shanghai Bund](https://polyhaven.com/a/shanghai_bund) | Greg Zaal |
| stone-* | [Marble 01](https://polyhaven.com/a/marble_01) | Rob Tuytel |
| paving-* | [Granite Tile 03](https://polyhaven.com/a/granite_tile_03) | Charlotte Baglioni |
| plaster-* | [Clay Plaster](https://polyhaven.com/a/clay_plaster) | Amal Kumar |
| terrazzo-* | [Terrazzo Tiles](https://polyhaven.com/a/terrazzo_tiles) | Amal Kumar |
| chair.glb | [Mid Century Lounge Chair](https://polyhaven.com/a/mid_century_lounge_chair) | Kuutti Siitonen |
| wheelchair.glb | [Wheelchair 01](https://polyhaven.com/a/wheelchair_01) | Garreth Dean |
| succulent.glb | [Potted Plant 04](https://polyhaven.com/a/potted_plant_04) | James Ray Cock |
| fig.glb | [Potted Plant 01](https://polyhaven.com/a/potted_plant_01) | Rico Cilliers |
| fern.glb | [Fern 02](https://polyhaven.com/a/fern_02) | Rob Tuytel, Rico Cilliers |
| grass.glb | [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) | Rob Tuytel, Rico Cilliers |
| tree-0.webp through tree-3.webp | [Tree Small 02](https://polyhaven.com/a/tree_small_02) | Rico Cilliers |

The photographic sky uses the upper 2,176 rows of the 8,192 × 4,096 panorama. The river skyline is a masked 3,703-pixel crop placed on the far bank. The four tree views were baked from the scan. The GLBs use simplified meshes and embedded WebP textures. Surface maps use sRGB albedo, tangent-space normals and packed occlusion, roughness and metalness channels. The linen color texture derives from the existing [ToyCar fabric](../tex/CREDITS.txt). The wood and linen normal textures retain their existing credits there.

The gradient tower uses cloud details isolated from the supplied architectural reference, `89f2f982-03d1-4128-95c5-702d25ab20b3.webp`. Its white mineral finish uses a procedurally generated seamless grain tile.

## Generated architectural textures

The built-in OpenAI image generation tool produced the following four atlases. Each quadrant was cropped and encoded as a separate WebP for the corresponding surface.

### library.webp, bedhead.webp, imaging.webp, travertine.webp

Architectural interior material atlas for use on four rear walls of a live 3D hospital. Landscape 3:2 image, strictly a 2 by 2 grid of four equal rectangular frameless views, zero margins, no borders. Each quadrant is an absolutely straight-on orthographic photograph of a DIFFERENT full-height built-in wall, four and a half meters wide by three meters high. Camera square to the back wall, tight composition: no side walls, floor, ceiling, foreground objects, people, windows, lettering or furniture in front. Top left: luxury hospital research library rear wall, richly grained dark walnut bookcases with shelves of real journals, a few ivory ceramic sculptures and recessed amber shelf lighting, muted olive plaster niche to the right. Top right: premium patient suite headwall, quarter-sawn oak veneer, flush discreet medical gas outlet plate and nurse call, horizontal bronze rail, textured cream linen wall panel and one framed botanical lithograph. Bottom left: imaging laboratory built-in wall, meticulous ivory high-pressure laminate cupboards, a recessed console with two small diagnostic displays and instrument drawers with stainless pulls, smoked glass overhead cabinet; no scanner. Bottom right: reception back wall in warm vein-cut limestone, dark bronze reveals, slatted walnut joinery, inset gallery niche with two ceramic vases and a tiny bronze picture light. These are beautifully detailed photographs of physical surfaces, clear grained texture, real shadows and restrained variations in illumination. Lit softly and naturally indoors, restrained sophisticated architectural CGI, nothing blown out. Each quadrant is cropped flush to the joinery. Sharp, high-resolution, no typography or labels.

### city-glass.webp, city-masonry.webp, city-residential.webp, city-ribbon.webp

Create a calibrated PBR building facade diffuse texture atlas for distant background 3D buildings in a premium architectural visualization of a hospital campus at early twilight. It is an orthographic photograph set, dead flat head-on. Wide landscape 3:2 canvas split into four rectangular equal quadrants with zero space, padding, borders or text. Each quadrant is a straight-on section of building elevation from edge to edge, perfectly aligned and tileable in both directions, shows exactly 8 window columns and 8 storeys of a different actual building. All perpendicular/front elevation, no angled side faces, no sky, no horizon, no trees or street. Top left: subtly blue-gray glass office tower mullions, realistic reflections and a few interiors with people and warm lit blinds. Top right: aged buff limestone European midrise apartments with reddish bronze windows, balconies, mixed drawn curtains; one in five windows gently lit amber. Bottom left: richer dark neutral gray grid of recessed residential windows, rain streaks, some windows softly lit at dusk. Bottom right: contemporary gray-blue glass hospital office with alternating spandrels in steel, varied warm small window interiors. Balanced exposure, natural materials, tiny imperfections, softly directional evening light from right. Flat PBR diffuse photographic realism, high definition real material grain and fine slim detail, avoid digital smooth stylization and oversaturation. No labels, text or watermarks.

### roof-membrane.webp, roof-gravel.webp, roof-zinc.webp, city-streets.webp

Create a seamless 2 by 2 material atlas for real-time architectural rendering. Perfectly vertical nadir orthographic photography, absolutely flat PBR diffuse texture sheets aligned to axis. Aspect 3:2. Four separate quadrants each fill to edges, no lines around atlas, no typography. Top left: entire weathered medium-gray bituminous commercial office rooftop photographed straight down, long felt seams, patches, rectangular skylights, external silver sheet metal HVAC boxes and dark grilles joined by piping, low parapet inside edges; top right: tan gravel apartment rooftop with two small plant rooms, diagonal tar repairs and ventilation shafts; bottom left: a dark zinc standing-seam rooftop with industrial copper vents and clerestory windows; bottom right: an aerial orthographic city block of quiet downtown asphalt with two narrow intersecting streets and pedestrian crossings, parked tiny cars, tree crowns on sidewalks, service yards within the four street corners. Keep colors and illumination cool muted blue-hour, believable small scale wear, details realistic in all quadrants. A technical texture atlas, not a perspective image. High resolution all detail in focus.

### patient-ash.webp, consultation.webp, therapy.webp, diagnostic.webp

Make a photorealistic diffuse material atlas, 3:2 landscape image divided edge-to-edge into four equal perfectly rectangular quadrants with no borders. Each quadrant is the straight-on orthographic elevation of a different wall-length built-in fitting in a distinguished new hospital, frontal only, no perspective floor or ceiling, no furniture in front, no people. Upper left: a private patient headwall in light honey ash, discreet medical gas ports, deep olive padded central wall panel, a small off-center framed abstract landscape, a narrow vertical niche with warm recessed lamp. Upper right: a calm executive consultation room backwall of premium dark smoked oak cabinets below, upper half neutral pale gray linen wall with two small framed black-and-white art prints of coastal architecture, a concealed shelf light softly grazing the wood grain; different from the first. Lower left: authentic physiotherapy clinic storage in warm plain ash, vertical wood Swedish wall exercise bars on one side, cubbies holding folded sage towels and three small leather exercise balls on other side. Lower right: a clean diagnostic suite built-in, eggshell upper cabinets with brushed metal recessed pulls, middle work alcove contains two small radiology monitors with grayscale scans, private clinical instruments and a single amber task light; lower drawers cream laminate. Physically convincing wood, controlled believable warm subdued soft lighting, authoritative architectural photography. Absolute plane front elevation, full bleed, all four wall sections native sharp focus. No text or typography.


## Cloud studies

- Photographed panorama adapted from [Citrus Orchard Road (Pure Sky)](https://polyhaven.com/a/citrus_orchard_road_puresky) by Dimitrios Savva and Jarod Guest, CC0.
- Baked cumulus generated with the project's offline volume renderer in `scripts/cloud-studies/bake-cumulus.cpp`.
- Procedural daylight adapted from [Three.js r186 Sky](https://github.com/mrdoob/three.js/blob/r186/examples/jsm/objects/Sky.js). The MIT notice accompanies the shader.
- Live volumetric clouds use noise volumes from [Takram's three-geospatial cloud renderer](https://github.com/takram-design-engineering/three-geospatial/tree/b012ad06d858fc035d88aacfd73f092f93c994e4/packages/clouds). Upstream notices accompany the assets in `cloud-studies/volumetric-LICENSE.txt`.
