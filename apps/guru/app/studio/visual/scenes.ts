import { clot, deliberation, respiratory } from "./body";
import { earth } from "./earth";
import { cubeNet, geometry } from "./geometry";
import type { Step, Visual, View } from "./kit";
import { plant } from "./plant";
import { angklung, assembly, circuit } from "./things";
import { foodChain, indonesia, solar } from "./world";

/** The views of a model, starting with the one to show first. Photosynthesis has a model for each of its steps. */
export function viewsOf(visual: Visual, step?: Step): View[] {
  switch (visual.kind) {
    case "photosynthesis":
      return plant(step ?? visual.steps[0]!);
    case "earth":
      return earth(visual);
    case "geometry":
      return geometry(visual);
    case "cube_net":
      return cubeNet(visual);
    case "solar_system":
      return solar(visual);
    case "blood_clot":
      return clot();
    case "assembly":
      return assembly(visual);
    case "food_chain":
      return foodChain(visual);
    case "indonesia":
      return indonesia(visual);
    case "respiratory":
      return respiratory(visual);
    case "deliberation":
      return deliberation(visual);
    case "angklung":
      return angklung(visual);
    case "circuit":
      return circuit(visual);
  }
}
