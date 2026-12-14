// Replacement for the flying title layer when rendering colour proofs.
export async function lettering() {
  const noInk = () => {};
  noInk.beforeScene = () => {};
  return noInk;
}
