# Research and methods

## Archive

Origen de los datos: Ayuntamiento de Madrid. Accessed 12 December 2026 through the [municipal Geoportal](https://geoportal.madrid.es/). Its [reuse conditions](https://datos.madrid.es/pages/condiciones-generales-ayuntamiento-de-madrid) allow commercial and non-commercial reuse subject to attribution, preservation of applicable metadata and dates, integrity and avoiding any suggestion of endorsement. The [1622 catalogue record](https://servpub.madrid.es/IDEAM_WBGEOPORTAL/dataset.iam?id=SPA_28079_SERVICIO_CARTOTECA_GOMEZ_DE_MORA) links those terms. The two WMS catalogues provide the original layer names, bounds and descriptions. [maps.json](site/maps.json) preserves the layer identifiers and footprints. WMS exports were cropped, resampled, compressed and colour graded for this independent interpretation.

| Stop | Source and limits |
| --- | --- |
| 1622 | Gómez de Mora, as catalogued by the city. Original sheet covers roughly 3.45 by 2.34 km including marginal material. Perspective drawing, aligned around Sol and Plaza Mayor. |
| 1656 | [Pedro Texeira](https://servpub.madrid.es/IDEAM_WBGEOPORTAL/dataset.iam?id=SPA_28079_SERIE_CARTOTECA_TEXEIRA). Pictorial representation. Perspective and registration errors remain visible. |
| 1769 | Espinosa, municipal colour edition. |
| 1859 | Ensanche plan. The grid depicts intentions. |
| 1877 | Ibáñez de Ibero mosaic with utilities. The [Cartoteca](https://servpub.madrid.es/georaster/CARTOTECA/ows?service=WMS&version=1.3.0&request=GetCapabilities) also lists many 1:1,000 parcel editions from 1940 to 1995 with gaps. No annual completeness or building lineage is assumed. |
| 1911 | Núñez Granés. Read planned alignments with caution. |
| 1927 | [Julio Ruiz de Alda / CEFTA](https://geoportal.madrid.es/IDEAM_WBGEOPORTAL/dataset.iam?id=SPA_28079_SERVICIO_ORTOFOTO_1927_08_VC). About 12 by 13.6 km bounding rectangle, with incomplete edges. |
| 1957 | Army Map Service, Serie B, acquired in 1956–57. The stop uses the municipal layer date. |
| 1978 and 1999 | Municipal orthophotos, respectively monochrome and colour. |
| Today | 2025 Comunidad de Madrid flight, mosaicked by Ayuntamiento de Madrid. Cadastral snapshot dated 21 August 2026. No 2026 flight is implied. |

The [flight service](https://servpub.madrid.es/georaster/ORTOFOTOS_COMPLETAS/ows?service=WMS&version=1.3.0&request=GetCapabilities) and the historical plans share ETRS89 / UTM zone 30N. The local coordinate origin is E 440000, N 4474000. An orthographic camera keeps projected coordinates aligned across dates. Alignment of paper maps is approximate. Transparent edges, marginal lettering, local gaps, seams, relief displacement and varying source resolution preclude survey use. Visible extent warnings use rectangular source bounds. They cannot detect every missing patch.

Overview imagery covers a 36 km square. The main 10 km square has up to 1.25 m per exported pixel, with about 0.42 m per pixel in a 3 km core for 1656, 1927 and 2025. Additional 4 km tiles at approximately 2.67 m per pixel cover address-bearing cells for 1978, 1999 and 2025. These are display scales. Zooming further cannot recover lost detail.

### Registration and level of detail

The [registration pass](scripts/register.py) prepares 1622 and 1927 in the same display grid as 2025. All zoom levels, postcards, tour and film crops use this grid. Original WebP tiles remain separate in the private build inputs. Future municipal revisions need new checks against the native imagery.

**1622.** Puerta del Sol and Plaza Mayor provide identifiable open spaces despite four centuries of change. Their approximate centres on the source sheet are (225, 170) and (−93, 37) metres relative to the project origin. The exhibit uses (291, 257) and (−16, 104). One rounded affine adjustment, x′ = 0.96x + 73 and y′ = 1.14y + 63, brings both into the corresponding squares. This keeps straight lines straight. The perspective, marginal artwork and changing street widths limit comparison elsewhere. The two anchors serve to place the drawing and provide no independent accuracy estimate.

**1927.** A constant shift failed because the offset changes across the flight. The [central measurements](scripts/registration-1927.csv) compare locally contrast-normalized patches of the native 1927 mosaic to the 2025 flight at 1.25 m per pixel. The main search used 155 m patches on a 125 m grid, supplemented with 215 m patches on a 250 m grid. Matches needed a correlation of at least 0.28, agreement with the regional trend within 32 m and a consistent neighbour. The [additional measurements](scripts/registration-outer.csv) use 162.5 m patches on a 200 m grid, with 1957, 1978 and 2025 as reference flights. Outside the central sample the procedure kept matches supported by another flight or nearby points. The 1957 reference includes the translation described below. Coordinates and east/north displacements are in metres.

The inverse fit uses 338 matches, a linear trend and local residuals weighted by distance and correlation. It fades back to the supplied registration from 950 to 2,450 m beyond the closest support. Near Sol the shift is about 2 m east and 52 m north. Neighbouring tiles supply pixels across each edge. Local WebP previews and fixed scenes are generated after resampling.

| Points withheld from the fit | Median before | Median after | 90th percentile after |
| --- | ---: | ---: | ---: |
| 45 central points | 36.6 m | 3.1 m | 8.2 m |
| 38 additional points | 95.9 m | 8.1 m | 18.8 m |

These are residuals at selected matches. Some windows overlap and the reference flights have their own errors. A second check against the exported central tiles found a median displacement of 2.8 m, with individual matches as high as 31.5 m. No citywide or parcel-level accuracy is implied.

**1957.** The 1957 municipal raster has a large systematic displacement. The display applies a single translation of 109 m west and 207 m south to this layer, including the portal and all tile sizes. This is consistent with the local difference between ED50 and ETRS89. The original source CRS history has not been independently established. The 1957 map tiles retain the source grid. Do not apply a second shift when rebuilding.

The check against six 2 km tiles of the 1978 flight used partially whitened image cross-correlation. Peak offsets before correction ranged from 107.5 to 115 m east and 206.25 to 210 m north. After correction the tile-level residuals ranged from about 0.6 to 6.1 m in magnitude. These are aggregate measurements for the six samples, not bounds on individual streets or on other dates. See [check-registration.py](scripts/check-registration.py), which requires NumPy and Pillow. Recheck the offset when refreshing the source.

The supplementary pyramid in [extra.json](site/extra.json) includes 1957 imagery at about 0.59 m per exported pixel around central Madrid and the Santiago Bernabéu, broader coverage for both early flights and selected landmark tiles at about 0.88 m per pixel. The renderer retains coarser imagery underneath as required and replaces it locally when more detail is available. The archive cannot resolve fine details consistently across dates.

[Street-level exports](scripts/streets.py) use current cadastral addresses as a proxy for populated areas. A square with an address today may show fields in an earlier flight. Each 1 km square uses the best available local detail layer. The 1,896 additional tiles comprise 180 for 1927, 418 for 1957, 437 each for 1978 and 1999, and 424 for 2025. The new exports sample 2025 at 0.625 m per pixel and older flights at about 0.83 m per pixel. Source sharpness and coverage vary. Existing finer central images take priority. Two 2025 cells near Carretera de la Zarzuela and Presa El Pardo returned fully transparent imagery. The renderer retains the overview where detail is missing.

The map requests the additional cells when the view spans less than 1,300 m across and less than 2,200 m along the ground vertically. A camera flight waits until arrival. On narrow screens [intermediate images](scripts/phone.py) reduce transfers. The mobile journey uses seven fixed 1,200 px crops and can load the next stop while the current stop is visible.

## Buildings and addresses

Author and owner © Dirección General del Catastro, Ministerio de Hacienda. The [building](https://www.catastro.hacienda.gob.es/INSPIRE/Buildings/28/ES.SDGC.BU.atom_28.xml) and [address](https://www.catastro.hacienda.gob.es/INSPIRE/Addresses/28/ES.SDGC.AD.atom_28.xml) ATOM rights statements require that credit. Both archive files and both ATOM feeds matched repeat downloads using TLS verification with the certifi CA bundle. See [SHA-256 checksums](CATASTRO.sha256).

The pipeline joins building parts to the parent construction date by cadastral identifier. It retains polygons with an available year and 1–99 floors above ground, preserves holes and rounds coordinates to a decimetre. There are 803,739 rendered parts, not that many distinct buildings. Some recorded years are very early. Treat them as administrative attributes that may refer to predecessors or renovations. A single date is inherited by parts that may have changed separately. No historical demolition dates are inferred. Height assumes 3.35 metres per floor, on a level ground plane. Lighting, windows and flat roof treatments are artistic estimates. Picking uses the visible geometry and is most reliable after a transition completes.

The 167,998 current address points are grouped by street. A street-only result chooses a representative entrance. Numbered results require a matching designator. Three address points beyond the 2025 northern limit are flagged in both search boxes. This does not resolve vanished street names or previous numbering.

## Place stories and narrative context

- [INE municipal census](https://www.ine.es/intercensal/intercensal.do?btnBuscarDenom=Consultar&cmbTipoBusq=0&search=1&textoMunicipio=Madrid). The 1927 flight chapter cites the 1920 municipal población de derecho of 728,937. Annexations make early and late boundaries different. No neighbourhood population is inferred.
- [Comunidad de Madrid, Line 1](https://www.comunidad.madrid/infraestructuras/linea-1-metro-madrid). The Cuatro Caminos story describes the original eight stops in 1919. No tunnel geometry or complete historical network is claimed.
- The Ensanche, Retiro and Madrid Río chapters use the evidence directly. A current protected-garden inventory cannot establish the date of every green-space boundary. A missing footprint in a later survey alone cannot establish demolition. Neither is represented as a citywide event database.

The 57 place stories use approximate map anchors in the same local coordinate system. The year beside a place identifies the comparison image, not its founding date. The short captions draw on the paired images and on the city’s [tourism publications directory](https://www.madridcitytourism.com/mapas-folletos-y-publicaciones), [Chamberí guide](https://www.madridcitytourism.com/puntos-de-interes/estacion-chamberi) and [monuments guide](https://www.esmadrid.com/pdf_old/Monumental.pdf). The 3D view is restricted to the present. The archival timeline and tour omit the surviving-building overlay entirely.

District coverage was checked against the municipal Barrios TopoJSON from the Madrid administrative boundary dataset, using the existing madrid_map project snapshot. The district is assigned by the marker point. A park, square or complex can span several districts. Additional references include [Silo de Hortaleza](https://www.madridcitytourism.com/puntos-de-interes/silo-hortaleza), [Barajas T4](https://www.aena.es/es/adolfo-suarez-madrid-barajas/conocenos/historia.html) and the [Vicálvaro walk](https://www.esmadrid.com/sites/default/files/programacion_pasea_madrid_junio-septiembre_2025_con_separacion_de_mayores.pdf).

The hour slider uses a stylised lighting path with shadow mapping and procedural window lights. It does not predict actual solar exposure. The year palette uses cadastral construction years of surviving buildings. Height bins use the continuous storey-based estimate before rounding. Neither palette reconstructs buildings that have disappeared.

## Feasibility and renderer choice

The [municipal LoD2 catalogue](https://geoportal.madrid.es/IDEAM_WBGEOPORTAL/dataset.iam?id=ece2d15a-d16f-46e8-aaec-9576771b9997) offers current models in OBJ, multipatch and scene formats. These could improve current roof shapes. Transferring their geometry to historic dates would require validated parcel and building matches, including split and merged properties. The [IGN Cartoteca](https://www.ign.es/web/catalogo-cartoteca/) and [PNOA historical programmes](https://pnoa.ign.es/pnoa-imagen/fotogramas-y-ortofotos-historicas) offer complementary terrain context and original aerial frames. [PNOA LiDAR](https://pnoa.ign.es/pnoa-lidar/visualizadores-y-servicios-web) could validate heights by subtracting ground from surface returns for a matched survey date. These products were investigated but are not redistributed. Confirm individual flight attribution and derivative rights before adding them.

A defensible photogrammetry pilot would use overlapping original frames from one flight, camera calibration or fiducials, stable ground control, bundle adjustment and independent check points. Compare recovered roof elevations with contemporary surveys where possible. Record uncertainty, occlusions and ambiguous matches per building. Orthomosaics alone lack the stereo parallax needed to recover an independent metric height. Computer vision could flag changes between registered parcel plans and flights for human review. Artistic perspective, annotations, shadows and changing parcel IDs will produce false positives. No computer-generated historic geometry is presented as recovered evidence.

Three.js and WebGL2 support the local projected camera, present-day cadastral geometry, procedural materials, shadow depth pass and screen-space comparison in one renderer. Earcut triangulation runs in a worker. The scene uses bounded tile caches, a capped output resolution, previews during long jumps and demand-driven rendering. A Canvas fallback retains navigation and comparison without buildings. MapLibre and Cesium would bring useful basemap or globe capabilities, but the exhibit works within one projected city using its own art direction. A WebGPU-only path would narrow reach without a demonstrated performance benefit here.
