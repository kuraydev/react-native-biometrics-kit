import { createBiometricsKit } from "./BiometricsKit";
import NativeBiometricsKit from "./NativeBiometricsKit";

export const defaultKit = createBiometricsKit(NativeBiometricsKit);
