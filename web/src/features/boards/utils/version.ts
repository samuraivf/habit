export function latestVersion(loaded: bigint, saved: bigint): bigint {
  return loaded > saved ? loaded : saved;
}
