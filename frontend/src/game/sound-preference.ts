// The guest's choice of sound in the game (GAME-48): off until the speaker button turns it on, kept on the device.
export const SOUND_KEY = "zappaloo.game.sound";

/** Whether the guest turned the sound on, on this device; without storage it is off. */
export function soundRemembered(storage: Pick<Storage, "getItem"> | undefined): boolean {
  try {
    return storage?.getItem(SOUND_KEY) === "on";
  } catch {
    return false;
  }
}

/** Keeps the guest's choice on the device. Failures are ignored: the sound is off at the next visit. */
export function rememberSound(on: boolean, storage: Pick<Storage, "setItem"> | undefined): void {
  try {
    storage?.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // Without storage the choice lasts for this visit.
  }
}

/** The device's storage, if the browser allows it. */
export function deviceStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
