import { core } from "./core"
import { files } from "./files"
import { uploads } from "./uploads"
import { providerGuides } from "./provider-guides"
import { keys } from "./keys"
export const objectEnglish: Record<string, string> = {
  ...core,
  ...files,
  ...providerGuides,
  ...uploads,
  ...keys,
}
