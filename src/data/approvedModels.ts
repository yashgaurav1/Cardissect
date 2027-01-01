/**
 * Cars that have a 3D model, derived from their manifests in public/models.
 * A car not listed here has no 3D view: it appears as a data-only record.
 * The lab-only CarConcept sample is listed separately and never ships as a car.
 */
import porsche911Manifest from '../../public/models/porsche-911-gt3-rs-992/manifest.json';

export interface ApprovedModel {
  slug: string;
  /** True when the geometry is not the named car. The UI must say so wherever the model appears. */
  standIn: boolean;
  /** True when the shape is our own drawing from published dimensions. The UI must say so too. */
  illustrative: boolean;
  geometryTitle: string;
  author: string;
  licence: string;
  attribution: string;
  sourceUrl: string;
}

interface ManifestLike {
  slug: string;
  standIn?: boolean;
  illustrative?: boolean;
  source: { title: string; author: string; licence: string; attribution: string; url: string };
}

function fromManifest(m: ManifestLike): ApprovedModel {
  return {
    slug: m.slug,
    standIn: m.standIn === true,
    illustrative: m.illustrative === true,
    geometryTitle: m.source.title,
    author: m.source.author,
    licence: m.source.licence,
    attribution: m.source.attribution,
    sourceUrl: m.source.url,
  };
}

export const APPROVED_MODELS: readonly ApprovedModel[] = [fromManifest(porsche911Manifest)];

export const APPROVED_MODEL_SLUGS: readonly string[] = APPROVED_MODELS.map((m) => m.slug);

/** Models that load only in /lab/model for pipeline work. */
export const LAB_MODEL_SLUGS: readonly string[] = ['car-concept'];

export function getApprovedModel(slug: string | null | undefined): ApprovedModel | null {
  if (!slug) return null;
  return APPROVED_MODELS.find((m) => m.slug === slug) ?? null;
}

export function hasApprovedModel(slug: string | null | undefined): boolean {
  return getApprovedModel(slug) !== null;
}
