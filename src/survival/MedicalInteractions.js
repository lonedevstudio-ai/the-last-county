/** Opposite-hand bandage and fictional treatment interactions. */
export class MedicalInteractions {
  constructor(injuries, infection) {
    this.injuries = injuries;
    this.infection = infection;
  }

  treatArm(side) {
    return this.injuries.bandage(side);
  }

  treatInfection() {
    this.infection.treat(0.4);
    return this.infection.stage;
  }
}
