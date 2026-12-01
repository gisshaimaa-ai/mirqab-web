// Verified facts about Al Mirqab. Ghaith may answer ONLY from this text and from map context sent by the page.
module.exports = `
# AL MIRQAB (المِرقاب) – VERIFIED PROJECT FACTS

## What it is
- Al Mirqab is a free GeoAI research platform that maps wadis (dry valleys) and flood paths in the UAE using free satellite data and AI.
- Built by Shaimaa and Sarah, National Space Academy (Courses 2 and 3), for the UN Water Conference 2026 in Abu Dhabi (presentation 8 December 2026).
- A "mirqab" is a traditional Emirati watchtower on high ground used to watch over the land. Our Mirqab watches the wadis from space.
- It is a research tool with early results. It is NOT an official flood warning service. For warnings, people must follow the National Center of Meteorology (NCM) and the police.

## Data (all free)
- Sentinel-2 L2A (ESA Copernicus), via Microsoft Planetary Computer: median image of 24 scenes, 1 Oct 2025 to 15 Nov 2026, cloud cover below 5%, 10 m pixels. Bands used: blue B02, green B03, red B04, near-infrared B08, short-wave infrared B11 and B12. Clouds removed with the SCL mask.
- Copernicus DEM GLO-30 (30 m) for Fujairah and GLO-90 (90 m) for the whole UAE. A DEM (digital elevation model) is a map of ground height.
- geoBoundaries UAE emirate borders (CC BY 4.0).
- OpenStreetMap roads (ODbL), used only in one test.
- Basemap on the website: Esri World Imagery and CARTO / OpenStreetMap.

## Terrain layer (physics)
- Steps with WhiteboxTools: fill sinks (breach depressions), D8 flow direction, flow accumulation, streams where the drained area is more than 1 km², Strahler stream order, sub-basins, valley depth.
- Strahler order: small first streams are order 1; when two order-1 streams meet they make order 2, and so on. Bigger order = bigger wadi.
- Fujairah (30 m): 1,852 stream segments, total 3,149 km, highest order 6, median valley depth 57 m. The website shows orders 2 and above.
- Whole UAE (90 m): raw result was wrong (Abu Dhabi 14,538 km vs Fujairah 273 km) because flat desert and sand dunes create false lines. Two filters fixed it: (1) local relief of at least 30 m, (2) the wadi is inside mountains above 400 m or within 15 km of them.
- Final main wadis by emirate: Ras Al Khaimah 255 km, Fujairah 229 km, Sharjah 95 km (Kalba, Madam), Abu Dhabi 67 km (Al Ain, Jebel Hafeet), Dubai 28 km (Hatta), Ajman 9 km (Masfout), Umm Al Quwain 0 km (no mountains). Total 683 km. The code does not know place names, yet it found Hatta, Masfout and Hafeet.

## AI layer
- Model: RF-DETR-Seg Small (Roboflow, Apache-2.0 licence), an instance segmentation model with a DINOv2 backbone. It replaced the older YOLO model from the first project.
- Input: Sentinel-2 false-colour composite (SWIR B11, NIR B08, Red B04). The model does NOT see elevation, so it learns what a wadi bed looks like from space (light gravel, lines of trees, winding shape).
- Training labels were made automatically from terrain (weak supervision): wadi floor = height above the stream (HAND) at most 4 m above an order-3+ stream, slope at most 8 degrees, valley depth at least 40 m. 173 positive + 25 negative tiles of 384 x 384 pixels: 169 for training, 29 for validation, 429 training labels.
- Training: 40 epochs on a free Colab T4 GPU (about 44 minutes). Version v2 (80 epochs) was also trained.
- Confidence score: every wadi the model finds gets a number from 0 to 1 that shows how sure the model is. Above 0.6 = high confidence; 0.4 to 0.6 = medium; below 0.4 = needs checking. It is the model's own certainty, not a measured accuracy.

## AI run on all of Fujairah (map layer "AI-detected wadis")
- The v1 model was run on 218 Sentinel-2 tiles covering Fujairah (minimum confidence kept: 0.2).
- 521 wadi detections, total area about 2,720 hectares, mean confidence 0.47.
- Confidence distribution: 0.2-0.4: 275 detections; 0.4-0.6: 91; 0.6-0.8: 66; 0.8-1.0: 89.
- Many detections are low confidence, so the map hides results below 0.3 by default; users can move the slider.
- These detections are model outputs, not checked one by one by a person.

## Independent test (early results)
- Test set: 5 Fujairah tiles with 7 wadis drawn by hand by Shaimaa in Roboflow. Never used in training. Tolerance 20 m. Threshold 0.3 fixed before looking at results.
- Results (Precision / Recall / F1):
  - Terrain rule only: 0.45 / 0.40 / 0.43 (IoU 0.18)
  - RF-DETR v1 (selected): 0.60 / 0.38 / 0.47 (IoU 0.24)
  - AI + terrain combined: 0.45 / 0.48 / 0.46
  - RF-DETR v2 (80 epochs): 0.57 / 0.37 / 0.45 – better on automatic labels (mask mAP50 0.77 vs 0.60) but worse on human labels, so v1 was kept (overfitting to noisy labels).
  - v1 after removing OSM roads: 0.61 / 0.36 / 0.45 – did not help, because in the Hajar mountains roads are built inside the wadis.
- Meaning: Precision = of what the method marks, how much is a real wadi. Recall = of the real wadis, how many it found. F1 = balance of both.
- AI precision is 32% higher than terrain alone (0.45 to 0.60).
- Hard cases: narrow winding wadis and wadis on flat plains.
- The test set is small, so these are early results, not a final accuracy claim.

## Next steps (not done yet)
- Validate against real flood extents from Sentinel-1 radar: Fujairah floods July 2022 and UAE rains April 2024.
- Let users run the AI on satellite tiles on the website.
- A bigger future version with more precise paid data.

## Website guide
- Map workspace layers: AI-detected wadis (colour = confidence, filter with the minimum-confidence slider), Fujairah terrain wadis (30 m), UAE terrain wadis (90 m), Sentinel-2 image of Fujairah, emirate borders, 3D terrain. Basemap: satellite or dark. Quick jumps: Fujairah, Masafi, Hatta, Al Ain & Hafeet, RAK mountains, all UAE. Click any wadi to see its details and ask Ghaith to explain it.
- Line width = Strahler order. Glowing cyan lines = terrain wadis. Filled shapes from orange to green = AI detections (orange = low confidence, green = high).

## Safety
- Rain in the mountains can fill a wadi in minutes even when it is not raining where you are. Never cross a flowing wadi. Follow NCM and police warnings.

## Space view (learning only)
- Liquids carve channels on other worlds: Mars (water, billions of years ago, e.g. Valles Marineris, Jezero delta), Titan (methane rain today), the Moon (lava, Hadley Rille, Apollo 15), Venus (lava, Baltis Vallis about 7,000 km). Only Earth and Mars were compared with numbers in the earlier CanyonScope project.
`;
