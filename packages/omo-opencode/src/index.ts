import type { DualPluginModule } from "./plugin/v2/types"
import { opencodeV2Server } from "./opencode-v2/server-entry"
import { createPluginModule } from "./testing/create-plugin-module"

const pluginModule: DualPluginModule = createPluginModule()

export const omoPlugin = pluginModule.server

// Upstream's opencode-v2 entry only logs a notice; the fork's v2 adapter in
// plugin/v2 is the real setup() on this host (OpenCode 2 is the live runtime).
// Keep the export for API compatibility, but the default plugin uses our setup.
export { opencodeV2Server }

export default pluginModule

export type {
  AgentName,
  AgentOverrideConfig,
  AgentOverrides,
  BuiltinCommandName,
  HookName,
  McpName,
  OhMyOpenCodeConfig,
} from "./config"

export type { ConfigLoadError } from "./shared/config-errors"
