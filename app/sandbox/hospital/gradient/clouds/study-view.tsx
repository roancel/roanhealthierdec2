"use client";

import { useMemo } from "react";
import type { LoadingManager } from "three";
import type { CloudStudyId } from "../../../cloud-studies/catalog";
import HospitalScene from "../../hospital-scene";
import { tower, type TowerRenderer } from "../../tower-view";
import { studyDaylight, studySkyComposition } from "./daylight";
import { createBakedStudy } from "./baked";
import { createPhotoStudy } from "./photo";
import { createProceduralStudy } from "./procedural";
import { createVolumetricStudy } from "./volumetric";

const factories = {
  photo: createPhotoStudy,
  procedural: createProceduralStudy,
  volumetric: createVolumetricStudy,
};

export default function StudyView({ study, projected = false, sceneFinishes = false }: { study: CloudStudyId; projected?: boolean; sceneFinishes?: boolean }) {
  const renderer = useMemo<TowerRenderer>(() => {
    function createSky(manager: LoadingManager) {
      const sky = study === "baked" ? createBakedStudy(manager, sceneFinishes) : factories[study](manager);
      return {
        ...sky,
        shader: studyDaylight + sky.shader + studySkyComposition,
      };
    }
    return {
      ...tower,
      build(scene, invalidate, shadows, anisotropy, manager, gradient) {
        return tower.build(scene, invalidate, shadows, anisotropy, manager, gradient, createSky, projected);
      },
    };
  }, [study, projected, sceneFinishes]);
  return <HospitalScene perspective gradient cloudStudy tower={renderer} />;
}
