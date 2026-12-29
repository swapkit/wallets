import { removeAbandonedFolders } from "./temp-folders";

// A killed test cannot delete its browser profile, which holds an imported seed. Playwright runs the returned function
// at the end of the run
export default function globalSetup() {
  removeAbandonedFolders();
  return removeAbandonedFolders;
}
