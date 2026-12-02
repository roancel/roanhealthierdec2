# Institution SVG sources

Retrieved November 15, 2026. These marks identify institutions; their presence in the prototype does not establish a collaboration.

- `memorial-sloan-kettering.svg`: extracted the `logo--msk` symbol from [MSK's official homepage](https://www.mskcc.org/). Wrapped its unchanged vector paths and viewBox in a standalone SVG; no geometry was redrawn. The original symbol inherits its fill, so the standalone file uses SVG's default black.
- `stanford-medicine-wide.svg`: [official horizontal web SVG](https://med.stanford.edu/content/dam/sm/identity/images/stanford-medicine/looks/logos/SM_Web_horiz_LG.svg).
- `stanford-medicine-tall.svg`: [official vertical web SVG](https://med.stanford.edu/content/dam/sm/identity/images/stanford-medicine/looks/logos/SM_Web_vert_LG.svg). Both Stanford files come from the [Stanford Medicine identity guide](https://med.stanford.edu/identity/stanford-medicine-collective/how-stanford-medicine-looks.html) and are unchanged.
- `mass-general.svg`: [archived Massachusetts General Hospital mark](https://commons.wikimedia.org/wiki/File:Massachusetts_General_Hospital_logo.svg), attributed to Massachusetts General Hospital and extracted from its website. [Original SVG](https://upload.wikimedia.org/wikipedia/commons/1/1f/Massachusetts_General_Hospital_logo.svg), unchanged. The hospital's current domain redirects to Mass General Brigham; this is the historical hospital mark, not a newly drawn replacement or the current parent-system logo.

- `mayo-clinic.svg`: [Mayo Clinic SVG on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mayo_Clinic_logo.svg), sourced there from [Mayo Clinic’s own PDF](https://www.mayoclinic.org/documents/mc2045-pdf/doc-20078949). [Original SVG](https://upload.wikimedia.org/wikipedia/commons/c/c3/Mayo_Clinic_logo.svg), unchanged.
- `cleveland-clinic.svg`: [official homepage SVG](https://my.clevelandclinic.org/_next/static/media/logo-ccf.1e52a22b.svg), unchanged. See also [Cleveland Clinic’s logo guidelines](https://my.clevelandclinic.org/onbrand/guidelines/design/using-our-logo).

All files contain vector artwork, with no scripts, embedded raster images, or external resource dependencies. The component preserves artwork aspect ratios and wraps the logo with equal padding. Original asset colors remain in the SVG files; the component displays them in grayscale with softened contrast by default. Set `monochrome={false}` to show the original colors. White details in hospital emblems remain intact.

## Patient portal / EHR marks (`emr/`)

Retrieved November 16, 2026, for the Join section's "existing patient portals" card. These marks identify the portals a patient might connect; their presence does not establish an integration or partnership.

- `emr/mychart.svg`: [MyChart's official site logo](https://media.epic.com/mychartdotorg/site/en-us/images/logo/site-logo.svg), served by Epic for [mychart.org](https://www.mychart.org/), unchanged.
- `emr/mychart-wordmark.svg`: the MyChart wordmark only, derived from `emr/mychart.svg` by removing the "created by" text and Epic mark paths and cropping the viewBox to the wordmark. The remaining paths are unchanged. This is the version shown in the prototype.
- `emr/oracle-cerner.svg`: [Oracle Cerner logo on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Oracle_Cerner_logo.svg) (public-domain text logo; trademarked). [Original SVG](https://upload.wikimedia.org/wikipedia/commons/8/8e/Oracle_Cerner_logo.svg), unchanged. Cerner is now Oracle Health; this is the stacked Oracle Cerner mark.
- `emr/athenahealth.svg`: [athenahealth logo on English Wikipedia](https://en.wikipedia.org/wiki/File:Athenahealth.svg) (2015 upload; may predate the current brand). [Original SVG](https://upload.wikimedia.org/wikipedia/en/7/7b/Athenahealth.svg), unchanged. athenahealth.com blocks automated requests, so the official site file was not used.

All three are vector-only, with no scripts or external references.
