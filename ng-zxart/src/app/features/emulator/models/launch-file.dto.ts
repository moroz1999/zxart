/** A file of a release the emulator can be started from. */
export interface LaunchFileDto {
  /** Path inside the release file, or its bare name when the release is that one file. */
  path: string;
  /** What the emulator loads to start it: the file itself, or the release whole. */
  playUrl: string;
}
