// These batches are rewritten from slot zero each frame. Replace any pending
// range from a hidden frame and leave the unused capacity on the GPU alone.
export function uploadInstances(mesh) {
  mesh.visible = mesh.count > 0;
  if (!mesh.visible) return;
  for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
    if (!attribute) continue;
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, mesh.count * attribute.itemSize);
    attribute.needsUpdate = true;
  }
}
